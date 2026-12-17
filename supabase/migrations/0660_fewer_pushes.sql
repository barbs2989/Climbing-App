-- 0660: fewer pushes (owner, 2026-12-10: "we need to be careful ... we can't be giving notifications on everything
-- which could blow people's phones up"). The four decisions:
--   1. A direct message pushes ONCE per conversation until it is read (it pushed every message).
--   2. A ceiling of 10 pushes an hour and 30 a day per climber across everything (it was 60 an hour); fire alerts exempt.
--   3. A climb on your objectives being logged pushes at most once a day per climb (it pushed every log).
--   4. A proposed crew day pushes at most once a day per crew (it pushed every date).
-- What is not pushed still reaches the in-app bell; only the buzz is held back.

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
  -- THE CEILING (owner, 2026-12-10: "we can't be blowing people's phones up"): at most 10 pushes in any hour and 30 in
  -- a day, whatever they are about. Past it nothing buzzes; the bell in the app still shows everything. A fire alert
  -- (fire-, 0592) is exempt: a safety warning, already sent once per event, is the last push to swallow.
  -- The two numbers are app_settings push_cap_hour / push_cap_day when set to a whole number (a dial that needs no
  -- migration), 10 and 30 otherwise.
  if coalesce(p_tag, '') not like 'fire-%' and (
       (select count(*) from push_outbox where user_id = p_user and created_at > now() - interval '1 hour')
         >= coalesce((select value::int from app_settings where key = 'push_cap_hour' and value ~ '^\d{1,6}$'), 10)
    or (select count(*) from push_outbox where user_id = p_user and created_at > now() - interval '1 day')
         >= coalesce((select value::int from app_settings where key = 'push_cap_day' and value ~ '^\d{1,6}$'), 30)) then
    return false;
  end if;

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

create or replace function public.push_on_message() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.moderation <> 'visible' or push_muted(new.recipient_id, 'dm', new.sender_id) then return null; end if;
  -- ONCE UNTIL READ (owner, 2026-12-10), crew chat's rule (0600/0610) for a direct conversation: quiet while an EARLIER
  -- message from this sender is still unread and a push about the conversation went out since it arrived (shown, or
  -- under 5 minutes old and maybe on its way). Opening the chat marks the messages read (markDmThreadRead), and the
  -- next message pushes again.
  if exists (select 1 from push_outbox po
              where po.user_id = new.recipient_id and po.tag = 'dm-' || new.sender_id
                and (po.shown_at is not null or po.created_at > now() - interval '5 minutes')
                and po.created_at >= (select min(m.created_at) from messages m
                                       where m.sender_id = new.sender_id and m.recipient_id = new.recipient_id
                                         and m.id <> new.id and m.read is not true)) then
    return null;
  end if;
  perform push_enqueue(new.recipient_id, 'crew', new.sender_id, push_name(new.sender_id),
                       push_preview(new.body, new.image_url, new.video_path), '?push=dm&id=' || new.sender_id, 'dm-' || new.sender_id);
  return null;
exception when others then
  raise notice 'push_on_message skipped: %', sqlerrm;
  return null;
end;
$$;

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
  for r in select o.user_id as uid from objectives o where o.route_id = new.route_id and o.user_id <> new.user_id and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at)) limit 200
  loop
    begin
      -- once a day per climb (owner, 2026-12-10): a popular climb on your list does not buzz with every log
      if push_sent_lately(r.uid, 'objlog-' || new.route_id) then continue; end if;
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

create or replace function public.push_on_crew_day() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  d       text;
  v_actor uuid;
  v_place text;
  v_label text;
  r       record;
begin
  if new.dismissed or new.agreed_date is not null or jsonb_typeof(new.dates) <> 'array' then return null; end if;
  for d in
    select x from jsonb_array_elements_text(new.dates) x
    except
    select y from jsonb_array_elements_text(case when jsonb_typeof(old.dates) = 'array' then old.dates else '[]'::jsonb end) y
  loop
    if d !~ '^\d{4}-\d{2}-\d{2}$' then continue; end if;
    -- WHO PROPOSED IT is whoever is writing (auth.uid()); date_proposers is only a convention the organiser could
    -- fill with anyone's id (0635). Without a signed-in writer (the service role), the recorded proposer, if it is a uuid.
    v_actor := coalesce(auth.uid(),
                        case when (new.date_proposers ->> d) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                             then (new.date_proposers ->> d)::uuid end,
                        new.created_by);
    v_place := coalesce(v_place, push_crew_place(new.id));
    v_label := to_char(d::date, 'Dy, Mon FMDD');
    for r in
      select cm.user_id as uid from crew_members cm where cm.crew_id = new.id and cm.status = 'confirmed'
      union
      select new.created_by where new.created_by is not null
    loop
      begin
        -- once a day per crew (owner, 2026-12-10): several dates put forward in a day buzz once
        if push_sent_lately(r.uid, 'cday-' || new.id) then continue; end if;
        perform push_enqueue(r.uid, 'crew', v_actor, push_name(v_actor),
                             'Proposed ' || v_label || ' for the ' || v_place || ' crew. Can you make it?',
                             '?push=crew&id=' || new.id, 'cday-' || new.id);
      exception when others then
        raise notice 'push_on_crew_day skipped one member: %', sqlerrm;
      end;
    end loop;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_crew_day skipped: %', sqlerrm;
  return null;
end;
$$;
