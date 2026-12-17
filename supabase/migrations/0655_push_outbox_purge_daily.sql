-- 0655: the push queue is purged once a day, not on every push (review 2026-12-10).
--
-- push_enqueue (0598) ran "delete from push_outbox where created_at < now() - 2 days" on EVERY push: a scan of the
-- whole queue inside the transaction of every message, invite and log that pushes. It now only queues, and a daily
-- pg_cron job does the purge (push_outbox_purge). Nothing reads a row older than two days: the crew-chat rule (0600,
-- 0610) and the once-a-day request rule (0635) look back at most a day, the hourly cap an hour.
--
-- Where pg_cron is missing (a preview database, the guard's PGlite) the job is not scheduled and the queue simply is
-- not purged there; production has pg_cron (0592's fire scan runs on it).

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

create or replace function public.push_outbox_purge() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  n integer;
begin
  delete from push_outbox where created_at < now() - interval '2 days';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.push_outbox_purge() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'push-outbox-purge';
    perform cron.schedule('push-outbox-purge', '41 4 * * *', 'select public.push_outbox_purge()');
  end if;
exception when others then
  raise notice 'push-outbox-purge not scheduled: %', sqlerrm;
end;
$$;
