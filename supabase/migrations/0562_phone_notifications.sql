-- 0562 — PHONE NOTIFICATIONS (owner, 2026-12-02, decided one question at a time; docs/features/notifications-push.md).
--
-- The in-app Alerts list was finished (0346, 0469, 0543), but nothing reached a climber whose app was CLOSED: a crew
-- invite or "the day is agreed, confirm" waited until they happened to open ClimbMatch. This sends a Web Push to the
-- phone for the events where somebody is WAITING ON YOU, and nothing else:
--   a. a direct message                        -> crew switch       -> opens the chat
--   b. a message in a crew chat you are in     -> crew switch       -> opens the crew chat. ONE push per chat until you
--                                                                      open it; a message that @names you always pushes
--   c. a friend request                        -> requests switch   -> opens Requests
--   d. a crew invite / a request to join yours -> crew switch       -> Requests / the crew
--   e. a day proposed in a crew you are in     -> crew switch       -> the crew
--   f. a group invite / a join request to a group you run -> requests switch -> Requests
--   g. someone logs a climb on your objectives -> objectives switch -> the climb (named only if you could read the log,
--                                                                      as 0368 does in the bell)
--
-- STILL NO NOTIFICATIONS TABLE (2026-08-06 decision: the alert list is derived, a stored feed would drift). The push is
-- decided here, from the rows that already exist, at the moment one is written. `push_outbox` is a DELIVERY QUEUE --
-- one row per push, read once by the send-push function and deleted after two days -- not a feed anybody reads.
--
-- Rules every push passes (push_enqueue): the recipient is on the allow-list (below), has turned phone notifications
-- on on at least one device, has not muted that category (notification_state.prefs, the same category switches the bell
-- obeys), is not the actor, and NEITHER has blocked the other. Then at most 60 an hour per climber.
--
-- ALLOW-LIST FIRST (owner's rollout decision): only the admin account and the four example accounts
-- (@climbmatch-manual.invalid) can turn it on or receive one, until app_settings.push_open = 'true'. One row opens it:
--   insert into app_settings (key, value) values ('push_open', 'true') on conflict (key) do update set value = 'true';
--
-- DELIVERY: like the screen-content hook (0265/0429), a SIGNED pg_net call to an edge function -- here send-push, with
-- { kind: 'push', id: <outbox id> }. The secret is made here, inside the database, and the function reads it with the
-- service key, so it is never typed, pasted or committed. The URL is the screen hook's with the function name swapped;
-- until either exists the trigger queues and sends nothing. Every trigger swallows its own failure: a push must never
-- cost a climber the message, request or log that caused it.

begin;

-- ── Subscriptions: one row per device that turned phone notifications on ──────────────────────────────────────────
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  -- 'web' = a browser's PushSubscription. 'apns' is reserved for the iOS app (Capacitor), which will store its device
  -- token in `endpoint` and needs no keys.
  channel     text not null default 'web' check (channel in ('web', 'apns')),
  endpoint    text not null unique check (char_length(endpoint) <= 1000),
  p256dh      text check (p256dh is null or char_length(p256dh) <= 200),
  auth        text check (auth is null or char_length(auth) <= 100),
  user_agent  text check (user_agent is null or char_length(user_agent) <= 300),
  created_at  timestamptz not null default now(),
  last_ok_at  timestamptz,
  constraint push_subscriptions_web_has_keys check (channel <> 'web' or (p256dh is not null and auth is not null))
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
-- Read your own devices; every write goes through the functions below.
grant select on public.push_subscriptions to authenticated;
drop policy if exists "read own push subscriptions" on public.push_subscriptions;
create policy "read own push subscriptions" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());

-- ── The delivery queue ────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.push_outbox (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  body        text not null,
  url         text not null,
  tag         text not null,
  created_at  timestamptz not null default now(),
  sent_at     timestamptz
);
create index if not exists push_outbox_user_time_idx on public.push_outbox (user_id, created_at);
create index if not exists push_outbox_time_idx on public.push_outbox (created_at);
alter table public.push_outbox enable row level security;
revoke all on public.push_outbox from anon, authenticated;   -- no policies: service role and definer functions only

-- The secret that signs each call to send-push. Made here, never typed anywhere.
insert into public.app_secrets (key, value)
values ('push_hook_secret', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;
-- The function's address: the screen hook's, with the function name swapped (both live in the same project).
insert into public.app_settings (key, value)
select 'push_hook_url', regexp_replace(value, '/screen-content/?$', '/send-push')
  from public.app_settings where key = 'screen_hook_url' and value ~ '/screen-content/?$'
on conflict (key) do nothing;

-- ── Helpers ───────────────────────────────────────────────────────────────────────────────────────────────────────
-- The allow-list. Until push_open, the admin account and the four example accounts only.
create or replace function public.push_allowed(p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select value = 'true' from app_settings where key = 'push_open'), false)
      or exists (select 1 from profiles where id = p_user and is_admin)
      or exists (select 1 from auth.users where id = p_user and email like '%@climbmatch-manual.invalid');
$$;
revoke all on function public.push_allowed(uuid) from public, anon, authenticated;

-- How a climber is named on someone else's lock screen: the same rule the app uses everywhere (0429's report row).
create or replace function public.push_name(p_user uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select case when pr.show_name and coalesce(btrim(pr.name), '') <> '' then btrim(pr.name)
                               when coalesce(pr.username, '') <> '' then '@' || pr.username end
                     from profiles pr where pr.id = p_user), 'A climber');
$$;
revoke all on function public.push_name(uuid) from public, anon, authenticated;

-- A crew is named by its place: its climb, or its area.
create or replace function public.push_crew_place(p_crew uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select coalesce(r.name, a.name) from crews c
                     left join routes r on r.id = c.route_id
                     left join areas a on a.id = c.area_id
                    where c.id = p_crew), 'your crew');
$$;
revoke all on function public.push_crew_place(uuid) from public, anon, authenticated;

-- The one gate. Returns true when a push was queued.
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
  -- The bell's own switch for this category (0469). Unset means on.
  if p_cat is not null and coalesce((select (ns.prefs ->> p_cat)::boolean from notification_state ns where ns.user_id = p_user), true) = false then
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

-- What a message shows when it has no words.
create or replace function public.push_preview(p_body text, p_image text, p_video text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case when coalesce(btrim(p_body), '') <> '' then
                case when char_length(btrim(p_body)) > 80 then left(regexp_replace(btrim(p_body), '\s+', ' ', 'g'), 79) || '…'
                     else regexp_replace(btrim(p_body), '\s+', ' ', 'g') end
              when coalesce(p_video, '') <> '' then 'Sent a video'
              when coalesce(p_image, '') <> '' then 'Sent a photo'
              else 'Sent a message' end;
$$;

-- ── Client calls ──────────────────────────────────────────────────────────────────────────────────────────────────
-- What the app needs to offer the switch: may this account have it, and the key to subscribe with. The key is made by
-- send-push on its first run; until then `key` is null and the app does not offer the switch.
create or replace function public.push_config() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'allowed', auth.uid() is not null and push_allowed(auth.uid()),
    'key', (select value from app_settings where key = 'push_vapid_public'));
$$;
revoke all on function public.push_config() from public, anon;
grant execute on function public.push_config() to authenticated;

-- Turn phone notifications on for THIS device. A device that was signed in as someone else is handed over: the
-- endpoint belongs to the browser, and the browser now belongs to whoever is signed in.
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not push_allowed(auth.uid()) then raise exception 'phone notifications are not open yet' using errcode = '42501'; end if;
  -- The push services browsers use, and nothing else (the same list as _shared/webpush.ts allowedPushEndpoint):
  -- send-push POSTs to this address, so it must never be one a climber chose.
  if p_endpoint is null or p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' then
    raise exception 'not a push service address' using errcode = '22023';
  end if;
  if coalesce(p_p256dh, '') !~ '^[A-Za-z0-9_-]{80,100}$' or coalesce(p_auth, '') !~ '^[A-Za-z0-9_-]{16,32}$' then
    raise exception 'not a push subscription key' using errcode = '22023';
  end if;
  if (select count(*) from push_subscriptions where user_id = auth.uid() and endpoint <> p_endpoint) >= 10 then
    delete from push_subscriptions where id = (select id from push_subscriptions where user_id = auth.uid() order by coalesce(last_ok_at, created_at) limit 1);
  end if;
  insert into push_subscriptions (user_id, channel, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), 'web', p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
                                       user_agent = excluded.user_agent, created_at = now(), last_ok_at = null;
end;
$$;
revoke all on function public.push_subscribe(text, text, text, text) from public, anon;
grant execute on function public.push_subscribe(text, text, text, text) to authenticated;

-- Turn it off for this device (the Settings switch, and signing out).
create or replace function public.push_unsubscribe(p_endpoint text) returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;
revoke all on function public.push_unsubscribe(text) from public, anon;
grant execute on function public.push_unsubscribe(text) to authenticated;

-- ── The triggers ──────────────────────────────────────────────────────────────────────────────────────────────────
-- a. A direct message.
create or replace function public.push_on_message() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.moderation = 'visible' then
    perform push_enqueue(new.recipient_id, 'crew', new.sender_id, push_name(new.sender_id),
                         push_preview(new.body, new.image_url, new.video_path), '?push=dm&id=' || new.sender_id, 'dm-' || new.sender_id);
  end if;
  return null;
exception when others then
  raise notice 'push_on_message skipped: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists push_on_message on public.messages;
create trigger push_on_message after insert on public.messages for each row execute function public.push_on_message();

-- b. A crew chat message: to each confirmed member but the sender, ONCE until they open the chat. "Opened" is
-- crew_reads.last_read_at, which the chat already writes; a member who has an earlier unread message from someone else
-- was pushed for that one and is not pushed again. A message that @names them pushes regardless.
create or replace function public.push_on_crew_message() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  m       record;
  v_who   text;
  v_place text;
  v_prev  text;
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
    if (coalesce(m.username, '') <> ''
          and coalesce(new.body, '') ~* ('(^|[^a-z0-9_])@' || regexp_replace(m.username, '([^a-zA-Z0-9_])', '\\\1', 'g') || '($|[^a-z0-9_])'))
       or not exists (select 1 from crews_messages x
                       where x.crew_id = new.crew_id and x.id <> new.id and x.user_id <> m.user_id
                         and x.moderation = 'visible' and x.created_at > m.seen_to and x.created_at <= new.created_at) then
      perform push_enqueue(m.user_id, 'crew', new.user_id, v_who || ' in ' || v_place, v_prev,
                           '?push=crewchat&id=' || new.crew_id, 'crewchat-' || new.crew_id);
    end if;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_crew_message skipped: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists push_on_crew_message on public.crews_messages;
create trigger push_on_crew_message after insert on public.crews_messages for each row execute function public.push_on_crew_message();

-- c. A friend request.
create or replace function public.push_on_connection() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending') then
    perform push_enqueue(new.addressee, 'requests', new.requester, push_name(new.requester), 'Sent you a friend request',
                         '?push=requests', 'freq-' || new.requester);
  end if;
  return null;
exception when others then
  raise notice 'push_on_connection skipped: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists push_on_connection on public.connections;
create trigger push_on_connection after insert or update of status on public.connections for each row execute function public.push_on_connection();

-- d. A crew invite (to the climber invited), or a request to join (to the organiser).
create or replace function public.push_on_crew_member() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return null; end if;
  if new.status = 'invited' then
    perform push_enqueue(new.user_id, 'crew', new.invited_by, push_name(new.invited_by),
                         'Invited you to the ' || push_crew_place(new.crew_id) || ' crew', '?push=requests', 'cinv-' || new.crew_id);
  elsif new.status = 'pending' then
    select created_by into v_org from crews where id = new.crew_id;
    perform push_enqueue(v_org, 'crew', new.user_id, push_name(new.user_id),
                         'Asked to join your ' || push_crew_place(new.crew_id) || ' crew', '?push=crew&id=' || new.crew_id,
                         'cjoin-' || new.crew_id || '-' || new.user_id);
  end if;
  return null;
exception when others then
  raise notice 'push_on_crew_member skipped: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists push_on_crew_member on public.crew_members;
create trigger push_on_crew_member after insert or update of status on public.crew_members for each row execute function public.push_on_crew_member();

-- e. A day put forward: to every confirmed member and the organiser, except whoever proposed it. Not once the crew has
-- agreed its day.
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
    v_actor := coalesce(nullif(new.date_proposers ->> d, '')::uuid, auth.uid(), new.created_by);
    v_place := coalesce(v_place, push_crew_place(new.id));
    v_label := to_char(d::date, 'Dy, Mon FMDD');
    for r in
      select cm.user_id as uid from crew_members cm where cm.crew_id = new.id and cm.status = 'confirmed'
      union
      select new.created_by where new.created_by is not null
    loop
      perform push_enqueue(r.uid, 'crew', v_actor, push_name(v_actor),
                           'Proposed ' || v_label || ' for the ' || v_place || ' crew. Can you make it?',
                           '?push=crew&id=' || new.id, 'cday-' || new.id);
    end loop;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_crew_day skipped: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists push_on_crew_day on public.crews;
create trigger push_on_crew_day after update of dates on public.crews for each row execute function public.push_on_crew_day();

-- f. A group invite (to the climber invited), or a join request (to the group's owner and moderators).
create or replace function public.push_on_group_member() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text;
  r      record;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return null; end if;
  if new.status not in ('invited', 'pending') then return null; end if;
  select name into v_name from groups where id = new.group_id and moderation = 'visible';
  if v_name is null then return null; end if;
  if new.status = 'invited' then
    perform push_enqueue(new.user_id, 'requests', new.invited_by, push_name(new.invited_by),
                         'Invited you to join ' || v_name, '?push=requests', 'ginv-' || new.group_id);
  else
    for r in select gm.user_id as uid from group_members gm
              where gm.group_id = new.group_id and gm.status = 'active' and gm.role in ('owner', 'moderator')
    loop
      perform push_enqueue(r.uid, 'requests', new.user_id, push_name(new.user_id),
                           'Asked to join ' || v_name, '?push=requests', 'gjoin-' || new.group_id || '-' || new.user_id);
    end loop;
  end if;
  return null;
exception when others then
  raise notice 'push_on_group_member skipped: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists push_on_group_member on public.group_members;
create trigger push_on_group_member after insert or update of status on public.group_members for each row execute function public.push_on_group_member();

-- g. A climb on your objectives was logged. Named only when the recipient could READ that log (public, a friend's
-- "friends" log, their own crew's "crew" log) -- otherwise "A climber", exactly what 0368 puts in the bell. Only
-- climbs from the last two weeks (a backfilled old tick is not news), and never across a block (push_enqueue).
create or replace function public.push_on_climb_log() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_route text;
  r       record;
  v_named boolean;
begin
  if new.moderation <> 'visible' or new.date_climbed < current_date - 14 then return null; end if;
  select name into v_route from routes where id = new.route_id;
  if v_route is null then return null; end if;
  for r in select o.user_id as uid from objectives o where o.route_id = new.route_id and o.user_id <> new.user_id limit 200
  loop
    v_named := new.trip_report_visibility = 'public'
            or (new.trip_report_visibility = 'friends' and exists (
                  select 1 from connections c where c.status = 'accepted'
                     and ((c.requester = new.user_id and c.addressee = r.uid) or (c.requester = r.uid and c.addressee = new.user_id))))
            or (new.trip_report_visibility = 'crew' and new.crew_id is not null and exists (
                  select 1 from crew_members cm where cm.crew_id = new.crew_id and cm.user_id = r.uid and cm.status = 'confirmed'));
    perform push_enqueue(r.uid, 'objectives', new.user_id, v_route,
                         case when v_named then push_name(new.user_id) else 'A climber' end || ' logged it. It’s on your objectives.',
                         '?route=' || new.route_id, 'objlog-' || new.route_id);
  end loop;
  return null;
exception when others then
  raise notice 'push_on_climb_log skipped: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists push_on_climb_log on public.climb_logs;
create trigger push_on_climb_log after insert on public.climb_logs for each row execute function public.push_on_climb_log();

commit;
