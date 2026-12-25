-- 0679 — A GROUP'S MODERATORS CAN DO EVERY PART OF THE JOB, AND THE PEOPLE THEY ACT ON ARE TOLD.
--
-- Owner note, 2026-12-24: test someone opening a group, and its moderator, every aspect of it. Four gaps:
--   1. remove_group_comment() (0258) knew a post's thread ('gp_') and not an event's ('ge_', 0621), so a moderator
--      could not take a comment down under an event, and "Remove comment" on a report about one always failed.
--   2. A report about a moderator (or the owner) was shown to that same person, who could dismiss it. Now the
--      person reported neither reads nor closes it; the group's other managers do. (Where they are the only
--      manager the app sends the report to ClimbMatch instead.)
--   3. A climber whose request was approved was never told. Now a notice says so and opens the group.
--   4. A cancelled event vanished without a word to the people going. Meetup tells attendees automatically. Now
--      its host (when somebody else cancels it), everyone going and everyone on the waitlist get a notice; a whole
--      series cancelled together is one notice, not one a date.

begin;

-- 1. comments under an event
create or replace function public.remove_group_comment(cid uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare t text; gid uuid;
begin
  select c.target_id into t from comments c where c.id = cid;
  if t like 'gp\_%' then
    select p.group_id into gid from group_posts p where p.id::text = substr(t, 4);
  elsif t like 'ge\_%' then
    select e.group_id into gid from group_events e where e.id::text = substr(t, 4);
  else
    raise exception 'That is not a comment in a group' using errcode = '42501';
  end if;
  if gid is null or not is_group_manager(gid) then
    raise exception 'Only the group''s organizer or a moderator can remove this comment' using errcode = '42501';
  end if;
  update comments set deleted = true, text = '' where id = cid;
end $$;
revoke all on function public.remove_group_comment(uuid) from public, anon;
grant execute on function public.remove_group_comment(uuid) to authenticated;

-- 2. nobody handles a report about themselves
drop policy if exists "reports are read by their reporter and the group's managers" on public.group_reports;
create policy "reports are read by their reporter and the group's managers" on public.group_reports for select
  using ((select auth.uid()) = reporter
         or (is_group_manager(group_id) and reported_user is distinct from (select auth.uid())));
drop policy if exists "the group's managers close a report" on public.group_reports;
create policy "the group's managers close a report" on public.group_reports for update
  using (is_group_manager(group_id) and reported_user is distinct from (select auth.uid()))
  with check (is_group_manager(group_id) and reported_user is distinct from (select auth.uid()));

-- 3 and 4. two more kinds of notice
alter table public.user_notices drop constraint if exists user_notices_kind_check;
alter table public.user_notices add constraint user_notices_kind_check check (kind = any (array[
  'contribution_approved', 'contribution_rejected', 'contribution_warning', 'contribution_restricted',
  'contribution_banned', 'contribution_reinstated', 'flag_resolved', 'contribution_withdrawn', 'safety_report',
  'group_approved', 'group_event_cancelled']));

create or replace function public.group_request_approved_notice() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  select g.name into v_name from groups g where g.id = new.group_id;
  if v_name is null or auth.uid() is not distinct from new.user_id then return null; end if;
  perform _notify(new.user_id, 'group_approved', 'You’re in ' || v_name, 'Your request to join was approved.',
                  jsonb_build_object('group', new.group_id));
  return null;
exception when others then  -- telling them must never refuse the approval itself
  raise warning 'group_request_approved_notice: %', sqlerrm;
  return null;
end $$;
revoke all on function public.group_request_approved_notice() from public, anon, authenticated;
drop trigger if exists trg_group_request_approved_notice on public.group_members;
create trigger trg_group_request_approved_notice after update of status on public.group_members
  for each row when (old.status = 'pending' and new.status = 'active')
  execute function public.group_request_approved_notice();

-- BEFORE the delete, because the RSVPs go with the event. A group deleted whole takes its events with it: its own
-- row is already gone by then, so v_name is null and nothing is sent. An account being deleted has no auth.uid().
create or replace function public.group_event_cancelled_notice() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me     uuid := auth.uid();
  v_name text;
  n_dates int;
  r      record;
begin
  if me is null or old.moderation <> 'visible' or old.event_date < (now() at time zone 'utc')::date - 1 then return old; end if;
  select g.name into v_name from groups g where g.id = old.group_id;
  if v_name is null then return old; end if;
  for r in select x.uid from (
             select v.user_id as uid from group_event_rsvps v where v.event_id = old.id
             union select old.host) x
            where x.uid is not null and x.uid <> me
  loop
    -- Another date of the same series, cancelled in this same transaction: the notice already written is replaced by
    -- one that counts it. Replaced, not updated: guard_notice_update() lets nothing but read_at change on a notice.
    n_dates := null;
    delete from user_notices n
     where old.series_id is not null and n.user_id = r.uid and n.kind = 'group_event_cancelled'
       and n.created_at = now() and n.link ->> 'series' = old.series_id::text
    returning coalesce((n.link ->> 'dates')::int, 1) + 1 into n_dates;
    perform _notify(r.uid, 'group_event_cancelled', 'Cancelled: ' || old.title,
                    case when r.uid = old.host then 'An organizer of ' || v_name || ' cancelled your event.'
                         else 'This event in ' || v_name || ' is no longer happening.' end,
                    jsonb_build_object('group', old.group_id)
                    || case when n_dates is null then jsonb_build_object('date', old.event_date) else jsonb_build_object('dates', n_dates) end
                    || case when old.series_id is null then '{}'::jsonb else jsonb_build_object('series', old.series_id) end);
  end loop;
  return old;
exception when others then  -- telling them must never refuse the cancellation itself
  raise warning 'group_event_cancelled_notice: %', sqlerrm;
  return old;
end $$;
revoke all on function public.group_event_cancelled_notice() from public, anon, authenticated;
drop trigger if exists trg_group_event_cancelled_notice on public.group_events;
create trigger trg_group_event_cancelled_notice before delete on public.group_events
  for each row execute function public.group_event_cancelled_notice();

commit;
