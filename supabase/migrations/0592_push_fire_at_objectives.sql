-- 0592 — FIRE TROUBLE AT A SAVED OBJECTIVE, as a PHONE PUSH (owner, 2026-12-09: "yes build it"; the event was decided
-- 2026-12-02 in the push plan, docs/features/notifications-push.md).
--
-- The bell already says it (fireAlertsFor, lib/fire.js -> supabase/functions/_shared/fireData.js): an UNCONTAINED fire
-- whose likely edge is within 10 mi of an objective, or a Red Flag WARNING in effect over it. Every other push is sent by
-- a trigger on the row that caused it; this one has no row, so it is a SCHEDULE: pg_cron calls push_fire_scan() every
-- hour, which makes a SIGNED pg_net call to send-push with { kind: 'fire-scan', id } (0429's scheme, kind and id signed,
-- exactly as push_enqueue signs { kind: 'push' }). send-push reads the targets below, reads the fire feeds once per
-- distinct place, applies the app's own rule (_shared/fireScan.js) and hands each alert to push_fire_alert.
--
-- WHO may hear (push_fire_targets): a climber on the push allow-list, with a device, whose Objectives switch is on -- and
-- push_enqueue checks the allow-list, the switch, blocks and the hourly cap AGAIN for every push.
-- ONCE (push_fire_alert): each alert id reaches a climber once (push_fire_sent), kept 60 days. An alert push_enqueue
-- refused (the hourly cap) is forgotten again, so the next hour can send it.
--
-- SAFE BEFORE 0562 IS LIVE: production recorded 0563+ before 0562's file reached main, so the push tables may not exist
-- there yet. Nothing here REFERENCES them at creation time: the functions are plpgsql (names resolve when they run), the
-- scan returns at once when push_subscriptions does not exist, and the schedule is made in a block that cannot abort
-- this migration (pg_cron is absent from the migration replay's PGlite, and creating it is the one step that may be
-- refused). Until push is set up -- push_hook_url, the secret, send-push deployed -- the hourly call does nothing.

begin;

-- One row per alert a climber was pushed. Only these definer functions touch it.
create table if not exists public.push_fire_sent (
  user_id  uuid        not null references public.profiles(id) on delete cascade,
  alert_id text        not null,
  sent_at  timestamptz not null default now(),
  primary key (user_id, alert_id)
);
alter table public.push_fire_sent enable row level security;
revoke all on public.push_fire_sent from anon, authenticated;

-- The climbers who may hear, and their objectives with a coordinate, oldest saved first (the app's order).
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
       and coalesce((select (ns.prefs ->> 'objectives')::boolean from notification_state ns where ns.user_id = o.user_id), true)
     order by o.user_id, o.created_at nulls last, r.id;
end;
$$;
revoke all on function public.push_fire_targets() from public, anon, authenticated;
grant execute on function public.push_fire_targets() to service_role;

-- Send one alert to one climber, once. True when it was queued.
create or replace function public.push_fire_alert(p_user uuid, p_alert text, p_title text, p_body text, p_url text, p_tag text)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_alert text := left(coalesce(p_alert, ''), 200);
begin
  if p_user is null or v_alert = '' then return false; end if;
  delete from push_fire_sent where sent_at < now() - interval '60 days';
  insert into push_fire_sent (user_id, alert_id) values (p_user, v_alert) on conflict do nothing;
  if not found then return false; end if;
  if not push_enqueue(p_user, 'objectives', null, p_title, p_body, p_url, p_tag) then
    -- Refused (the hourly cap, or the switch turned off since the targets were read): not sent, so not remembered.
    delete from push_fire_sent where user_id = p_user and alert_id = v_alert;
    return false;
  end if;
  return true;
end;
$$;
revoke all on function public.push_fire_alert(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.push_fire_alert(uuid, text, text, text, text, text) to service_role;

-- The hourly call. Signed like push_enqueue's, with kind 'fire-scan'. Does nothing until push is set up, or when no
-- device has turned phone notifications on (then nobody could hear, so the fire feeds are not read at all).
create or replace function public.push_fire_scan()
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_url    text;
  v_secret text;
  v_ts     text;
  v_id     uuid := gen_random_uuid();
begin
  if to_regclass('public.push_subscriptions') is null then return false; end if;
  if not exists (select 1 from push_subscriptions) then return false; end if;
  select value into v_url from app_settings where key = 'push_hook_url';
  select value into v_secret from app_secrets where key = 'push_hook_secret';
  if v_url is null or v_secret is null then return false; end if;
  v_ts := floor(extract(epoch from clock_timestamp()))::bigint::text;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('kind', 'fire-scan', 'id', v_id),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-screen-timestamp', v_ts,
      'x-screen-signature', encode(extensions.hmac(v_ts || '.fire-scan.' || v_id::text, v_secret, 'sha256'), 'hex')));
  return true;
exception when others then
  raise notice 'push_fire_scan skipped: %', sqlerrm;
  return false;
end;
$$;
revoke all on function public.push_fire_scan() from public, anon, authenticated;

commit;

-- The schedule: every hour at :17 (off the top of the hour, when other jobs crowd the federal services). Outside the
-- transaction above, and unable to abort it: the functions stand either way, and a missing schedule is checked after
-- deploy (docs/features/notifications-push.md, "Fire at an objective").
do $$
begin
  create extension if not exists pg_cron with schema pg_catalog;
exception when others then
  raise notice 'pg_cron not available here (%); the fire scan is not scheduled', sqlerrm;
end;
$$;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'push-fire-scan';
    perform cron.schedule('push-fire-scan', '17 * * * *', 'select public.push_fire_scan()');
  end if;
exception when others then
  raise notice 'push-fire-scan not scheduled: %', sqlerrm;
end;
$$;
