-- PROBE for 0641 (leaving a group gives up its event RSVPs, and the waitlist moves up).
-- Run: npx supabase db query --linked -f scripts/oneoff/probe-group-leave-rsvps-0641.sql
-- It ENDS IN AN ERROR ON PURPOSE: the findings are the error message, so the whole transaction -- the test member,
-- event, RSVPs -- is rolled back and nothing persists. Expected message:
--   PROBE leaver_before=going waiter_before=waitlist leaver_after=gone waiter_after=going past_kept=t
do $$
declare
  g uuid; owner uuid; leaver uuid; waiter uuid; ev uuid; past uuid;
  lb text; wb text; la text; wa text; pk boolean;
begin
  select id, created_by into g, owner from groups where moderation = 'visible' order by created_at limit 1;
  select p.id into leaver from profiles p where p.id <> owner
     and not exists (select 1 from group_members m where m.group_id = g and m.user_id = p.id) order by p.id limit 1;
  select p.id into waiter from profiles p where p.id not in (owner, leaver) order by p.id limit 1;
  insert into group_members (group_id, user_id, role, status) values (g, leaver, 'member', 'active');

  insert into group_events (group_id, host, title, event_date, capacity) values (g, owner, 'probe 0641', current_date + 3, 1) returning id into ev;
  insert into group_event_rsvps (event_id, user_id) values (ev, leaver) returning status into lb;
  insert into group_event_rsvps (event_id, user_id) values (ev, waiter) returning status into wb;
  -- a PAST event the leaver went to: its RSVP is the record and stays
  -- (made ahead, RSVP'd, then dated back: the past-date guard of 0506 refuses an RSVP to a past event)
  insert into group_events (group_id, host, title, event_date) values (g, owner, 'probe 0641 past', current_date + 3) returning id into past;
  insert into group_event_rsvps (event_id, user_id) values (past, leaver);
  update group_events set event_date = current_date - 10 where id = past;

  delete from group_members where group_id = g and user_id = leaver;

  select coalesce((select status from group_event_rsvps where event_id = ev and user_id = leaver), 'gone') into la;
  select status into wa from group_event_rsvps where event_id = ev and user_id = waiter;
  select exists (select 1 from group_event_rsvps where event_id = past and user_id = leaver) into pk;

  raise exception 'PROBE leaver_before=% waiter_before=% leaver_after=% waiter_after=% past_kept=%', lb, wb, la, wa, pk;
end $$;
