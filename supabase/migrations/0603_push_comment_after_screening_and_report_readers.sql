-- 0603 — A REPLY / MENTION PUSH waits for SCREENING, and reaches only climbers who can open the TRIP REPORT it is on
-- (owner, 2026-12-09: "fix", after the discussion audit).
--
-- 1. PUSHED BEFORE THE MODEL COULD HOLD IT. 0595 pushed at INSERT. The screening FLOOR (0265, a term list) runs inside
--    the insert, so a matched comment is already 'held' then and pushed nothing; but the MODEL (0265 part 2, 0429) is
--    asked by pg_net AFTER the insert commits and can hold the comment seconds later — by which time its words were on
--    a lock screen. Now push_on_comment QUEUES the push in push_comment_pending, and push_comment_flush(), run every
--    minute by pg_cron, sends the ones at least 45 seconds old whose comment is STILL visible, not deleted, and still
--    readable by the recipient. A held, removed or deleted comment is dropped from the queue, never pushed. The
--    screening model normally answers within a few seconds; if it is down the push goes after the wait (screening only
--    ever HOLDS — it is not a gate that must say yes).
-- 2. A MENTION ON A FRIENDS-ONLY TRIP REPORT pushed a climber who could not open it (the tap said "That trip report
--    isn't shared with you"). push_comment_readable_by now asks the trip report's own visibility for the recipient —
--    theirs, public, their confirmed crew's, or a friend's friends-only report — the rule 0269 reads.
--
-- Every push still passes push_enqueue (0598): allow-list, device, block either way, restriction, the Discussion
-- switch, the hourly cap. SAFE BEFORE pg_cron: the schedule is made in a block that cannot abort this migration
-- (as 0592's); without it nothing is flushed, so nothing is pushed — never pushed early.

begin;

-- Queued reply / mention pushes. Only these definer functions touch it.
create table if not exists public.push_comment_pending (
  comment_id uuid        not null references public.comments(id) on delete cascade,
  user_id    uuid        not null references public.profiles(id) on delete cascade,
  kind       text        not null check (kind in ('reply', 'mention')),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
alter table public.push_comment_pending enable row level security;
revoke all on public.push_comment_pending from anon, authenticated;

-- 2. May this climber read this thread? A group post's thread is its active members'; a trip report's follows the
--    report's own visibility for THEM (0269's rule); every other thread is public.
create or replace function public.push_comment_readable_by(p_target text, p_user uuid) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_log record;
begin
  if p_target is null then return true; end if;
  if p_target like 'gp\_%' then
    return exists (select 1 from group_posts p join group_members gm on gm.group_id = p.group_id
                    where p.id::text = substr(p_target, 4) and gm.user_id = p_user and gm.status = 'active');
  end if;
  if p_target like 'tr\_%' then
    select l.user_id, l.trip_report_visibility, l.crew_id into v_log from climb_logs l where l.id::text = substr(p_target, 4);
    if not found then return false; end if;   -- a report with no stored row cannot be opened from a push
    return v_log.user_id = p_user
        or v_log.trip_report_visibility = 'public'
        or (v_log.trip_report_visibility = 'crew' and v_log.crew_id is not null
            and exists (select 1 from crew_members cm where cm.crew_id = v_log.crew_id and cm.user_id = p_user and cm.status = 'confirmed'))
        or (v_log.trip_report_visibility = 'friends' and are_friends(p_user, v_log.user_id));
  end if;
  return true;
end;
$$;
revoke all on function public.push_comment_readable_by(text, uuid) from public, anon, authenticated;

-- 1. The trigger now QUEUES. Who is pushed, and why, is unchanged from 0595.
create or replace function public.push_on_comment() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_parent uuid;
  m        record;
begin
  if to_regclass('public.push_subscriptions') is null then return null; end if;
  if new.deleted or new.moderation <> 'visible' then return null; end if;

  -- h. A reply: to the author of the comment answered.
  if new.parent_id is not null then
    select c.user_id into v_parent from comments c where c.id = new.parent_id and not c.deleted;
    if v_parent is not null and v_parent <> new.user_id and push_comment_readable_by(new.target_id, v_parent) then
      insert into push_comment_pending (comment_id, user_id, kind) values (new.id, v_parent, 'reply') on conflict do nothing;
    end if;
  end if;

  -- i. A mention: every climber whose @handle the words name (at most 10), not the one just queued above.
  for m in
    select distinct p.id
      from (select lower(rtrim(x[1], '.-')) as handle  -- "@sam." ends a sentence; the handle is sam
              from regexp_matches(coalesce(new.text, ''), '(?:^|[^A-Za-z0-9_])@([A-Za-z0-9_.-]{2,40})', 'g') as x
             limit 10) t
      join profiles p on lower(p.username) = t.handle
     where p.id <> new.user_id and p.id is distinct from v_parent
  loop
    if push_comment_readable_by(new.target_id, m.id) then
      insert into push_comment_pending (comment_id, user_id, kind) values (new.id, m.id, 'mention') on conflict do nothing;
    end if;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_comment skipped: %', sqlerrm;
  return null;
end;
$$;

-- Send what has waited long enough. Returns how many were pushed. p_min_age is 45 seconds in production; the guard
-- passes zero.
create or replace function public.push_comment_flush(p_min_age interval default interval '45 seconds')
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r     record;
  v_n   integer := 0;
  v_who text;
begin
  delete from push_comment_pending where created_at < now() - interval '1 day';
  for r in
    select q.comment_id, q.user_id, q.kind, c.user_id as author, c.text, c.target_id, c.deleted, c.moderation
      from push_comment_pending q
      left join comments c on c.id = q.comment_id
     where q.created_at <= now() - p_min_age
     order by q.created_at
     limit 500
  loop
    begin
      delete from push_comment_pending where comment_id = r.comment_id and user_id = r.user_id;
      -- Held or removed by screening since, deleted, or no longer readable by them: dropped, never pushed.
      if r.author is null or r.deleted or r.moderation <> 'visible' or not push_comment_readable_by(r.target_id, r.user_id) then
        continue;
      end if;
      v_who := push_name(r.author);
      if push_enqueue(r.user_id, 'discussion', r.author,
                      v_who || case when r.kind = 'reply' then ' replied to you' else ' mentioned you' end,
                      'On ' || push_comment_place(r.target_id) || ': ' || push_comment_preview(r.text),
                      '?push=comment&id=' || r.comment_id, 'comment-' || left(r.target_id, 80)) then
        v_n := v_n + 1;
      end if;
    exception when others then
      raise notice 'push_comment_flush skipped one: %', sqlerrm;   -- one recipient's failure never costs the rest
    end;
  end loop;
  return v_n;
end;
$$;
revoke all on function public.push_comment_flush(interval) from public, anon, authenticated;

commit;

-- Every minute. Outside the transaction above and unable to abort it (pg_cron is absent from the replay's PGlite).
do $$
begin
  create extension if not exists pg_cron with schema pg_catalog;
exception when others then
  raise notice 'pg_cron not available here (%); comment pushes are not flushed', sqlerrm;
end;
$$;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'push-comment-flush';
    perform cron.schedule('push-comment-flush', '* * * * *', 'select public.push_comment_flush()');
  end if;
exception when others then
  raise notice 'push-comment-flush not scheduled: %', sqlerrm;
end;
$$;
