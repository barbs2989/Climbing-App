-- 0598 — PHONE NOTIFICATIONS: what the 2026-12-09 review and live test found (owner: "go"; docs/features/notifications-push.md).
--
-- 1. A RESTRICTED climber still reached your lock screen. 0270 promises their messages arrive "without a badge or a
--    notification" and their friend requests "stop pinging you"; push_enqueue never read restricted_users. Now a push
--    whose actor the recipient has restricted is not sent, whatever its kind.
-- 2. A MUTED conversation still pushed. 0422 promises "no badge or alert from this thread until then"
--    (conversation_state.muted_until, 'infinity' = until turned back on). The DM and crew-chat triggers now skip a
--    recipient whose own row for that conversation is muted.
-- 3. ONE BAD SWITCH VALUE SILENCED OTHER PEOPLE. `(prefs ->> cat)::boolean` throws on a value that is not a boolean, and
--    prefs is written by the client (its only CHECK is "an object, under 2 kB"). The exception aborted the whole
--    trigger loop — a crew chat, a proposed day, an objective log — so every OTHER recipient got nothing too; in
--    push_fire_targets it failed the query, and with it the hourly fire scan for everyone. Now the switch is off only
--    when it is the JSON value false (what the app writes), and anything else reads as the default, on.
-- 4. "ONCE PER CHAT UNTIL OPENED" COUNTED MESSAGES IT NEVER PUSHED. It asked "is there an unread message from someone
--    else?" — so a message from a climber you blocked, or one sent while your Crew switch was off or before you had a
--    device, silenced every later message until you opened the chat. Now it asks the question it means: "was this chat
--    already PUSHED to you since you last read it?" (a push_outbox row with this chat's tag; the queue keeps two days).
-- 5. A climb logged with a date in the FUTURE pushed as news. Now only up to tomorrow (a time-zone's slack).
--
-- Each recipient in the crew-chat and objective-log loops is now its own block, so one recipient's failure cannot cost
-- the rest theirs. Every function keeps its 0562/0592 signature and grants.

begin;

-- 1 + 3: the one gate.
create or replace function public.push_enqueue(p_user uuid, p_cat text, p_actor uuid, p_title text, p_body text, p_url text, p_tag text)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id      uuid;
  v_url     text;
  v_secret  text;
  v_ts      text;
  v_headers jsonb := '{"Content-Type": "application/json"}'::jsonb;
begin
  if p_user is null or p_user = p_actor then return false; end if;
  if not push_allowed(p_user) then return false; end if;
  if not exists (select 1 from push_subscriptions where user_id = p_user) then return false; end if;
  if p_actor is not null and exists (select 1 from blocked_users b
                                      where (b.blocker = p_user and b.blocked = p_actor)
                                         or (b.blocker = p_actor and b.blocked = p_user)) then
    return false;
  end if;
  -- 0270: someone the recipient RESTRICTED reaches them quietly — no ping, whatever they did.
  if p_actor is not null and exists (select 1 from restricted_users r where r.restrictor = p_user and r.restricted = p_actor) then
    return false;
  end if;
  -- The bell's own switch for this category (0469). Off only when it is JSON false; unset or anything else is on.
  if p_cat is not null and exists (select 1 from notification_state ns where ns.user_id = p_user and ns.prefs -> p_cat = 'false'::jsonb) then
    return false;
  end if;
  if (select count(*) from push_outbox where user_id = p_user and created_at > now() - interval '1 hour') >= 60 then
    return false;
  end if;

  delete from push_outbox where created_at < now() - interval '2 days';
  insert into push_outbox (user_id, title, body, url, tag)
  values (p_user, left(coalesce(p_title, 'ClimbMatch'), 80), left(coalesce(p_body, ''), 140), p_url, left(p_tag, 100))
  returning id into v_id;

  select value into v_url from app_settings where key = 'push_hook_url';
  if v_url is not null then
    begin
      select value into v_secret from app_secrets where key = 'push_hook_secret';
      if v_secret is not null then
        v_ts := floor(extract(epoch from clock_timestamp()))::bigint::text;
        v_headers := v_headers || jsonb_build_object(
          'x-screen-timestamp', v_ts,
          'x-screen-signature', encode(extensions.hmac(v_ts || '.push.' || v_id::text, v_secret, 'sha256'), 'hex'));
      end if;
      perform net.http_post(url := v_url, body := jsonb_build_object('kind', 'push', 'id', v_id), headers := v_headers);
    exception when others then
      raise notice 'push hook skipped: %', sqlerrm;
    end;
  end if;
  return true;
end;
$$;
revoke all on function public.push_enqueue(uuid, text, uuid, text, text, text, text) from public, anon, authenticated;

-- Is this conversation muted by this climber right now? (0422: kind 'dm' targets the other climber, 'crew' the crew.)
create or replace function public.push_muted(p_user uuid, p_kind text, p_target uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from conversation_state cs
                  where cs.user_id = p_user and cs.kind = p_kind and cs.target_id = p_target
                    and cs.muted_until is not null and cs.muted_until > now());
$$;
revoke all on function public.push_muted(uuid, text, uuid) from public, anon, authenticated;

-- 2: a direct message, unless the recipient muted that chat.
create or replace function public.push_on_message() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.moderation = 'visible' and not push_muted(new.recipient_id, 'dm', new.sender_id) then
    perform push_enqueue(new.recipient_id, 'crew', new.sender_id, push_name(new.sender_id),
                         push_preview(new.body, new.image_url, new.video_path), '?push=dm&id=' || new.sender_id, 'dm-' || new.sender_id);
  end if;
  return null;
exception when others then
  raise notice 'push_on_message skipped: %', sqlerrm;
  return null;
end;
$$;

-- 2 + 4: a crew chat message — once per chat until opened (counted by what was actually PUSHED), an @mention always,
-- never to a member who muted the chat.
create or replace function public.push_on_crew_message() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  m       record;
  v_who   text;
  v_place text;
  v_prev  text;
  v_tag   text := 'crewchat-' || new.crew_id;
begin
  if new.moderation <> 'visible' then return null; end if;
  v_who := push_name(new.user_id);
  v_place := push_crew_place(new.crew_id);
  v_prev := push_preview(new.body, new.image_url, new.video_path);
  for m in
    select cm.user_id, p.username,
           coalesce(cr.last_read_at, cm.confirmed_at, cm.joined_at, '-infinity'::timestamptz) as seen_to
      from crew_members cm
      join profiles p on p.id = cm.user_id
      left join crew_reads cr on cr.crew_id = cm.crew_id and cr.user_id = cm.user_id
     where cm.crew_id = new.crew_id and cm.status = 'confirmed' and cm.user_id <> new.user_id
  loop
    begin
      if push_muted(m.user_id, 'crew', new.crew_id) then continue; end if;
      if (coalesce(m.username, '') <> ''
            and coalesce(new.body, '') ~* ('(^|[^a-z0-9_])@' || regexp_replace(m.username, '([^a-zA-Z0-9_])', '\\\1', 'g') || '($|[^a-z0-9_])'))
         or not exists (select 1 from push_outbox po
                         where po.user_id = m.user_id and po.tag = v_tag and po.created_at > m.seen_to) then
        perform push_enqueue(m.user_id, 'crew', new.user_id, v_who || ' in ' || v_place, v_prev,
                             '?push=crewchat&id=' || new.crew_id, v_tag);
      end if;
    exception when others then
      raise notice 'push_on_crew_message skipped one member: %', sqlerrm;
    end;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_crew_message skipped: %', sqlerrm;
  return null;
end;
$$;

-- 5: a climb on your objectives — not a date in the future.
create or replace function public.push_on_climb_log() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_route text;
  r       record;
  v_named boolean;
begin
  if new.moderation <> 'visible' or new.date_climbed < current_date - 14 or new.date_climbed > current_date + 1 then return null; end if;
  select name into v_route from routes where id = new.route_id;
  if v_route is null then return null; end if;
  for r in select o.user_id as uid from objectives o where o.route_id = new.route_id and o.user_id <> new.user_id limit 200
  loop
    begin
      v_named := new.trip_report_visibility = 'public'
              or (new.trip_report_visibility = 'friends' and exists (
                    select 1 from connections c where c.status = 'accepted'
                       and ((c.requester = new.user_id and c.addressee = r.uid) or (c.requester = r.uid and c.addressee = new.user_id))))
              or (new.trip_report_visibility = 'crew' and new.crew_id is not null and exists (
                    select 1 from crew_members cm where cm.crew_id = new.crew_id and cm.user_id = r.uid and cm.status = 'confirmed'));
      perform push_enqueue(r.uid, 'objectives', new.user_id, v_route,
                           case when v_named then push_name(new.user_id) else 'A climber' end || ' logged it. It’s on your objectives.',
                           '?route=' || new.route_id, 'objlog-' || new.route_id);
    exception when others then
      raise notice 'push_on_climb_log skipped one climber: %', sqlerrm;
    end;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_climb_log skipped: %', sqlerrm;
  return null;
end;
$$;

-- 3: the fire scan's recipients (0592), the same switch rule — one bad value no longer fails the whole query.
create or replace function public.push_fire_targets()
returns table (user_id uuid, route_id text, route_name text, lat double precision, lng double precision)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if to_regclass('public.push_subscriptions') is null then return; end if;
  return query
    select o.user_id, r.id, r.name, a.lat::double precision, a.lng::double precision
      from objectives o
      join routes r on r.id = o.route_id
      join areas a on a.id = r.area_id
     where a.lat is not null and a.lng is not null
       and push_allowed(o.user_id)
       and exists (select 1 from push_subscriptions s where s.user_id = o.user_id)
       and not exists (select 1 from notification_state ns where ns.user_id = o.user_id and ns.prefs -> 'objectives' = 'false'::jsonb)
     order by o.user_id, o.created_at nulls last, r.id;
end;
$$;
revoke all on function public.push_fire_targets() from public, anon, authenticated;
grant execute on function public.push_fire_targets() to service_role;

commit;
