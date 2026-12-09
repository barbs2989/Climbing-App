-- PROBE for 0606 (a full group event takes a waitlist; each event has its own thread).
-- Run: npx supabase db query --linked -f scripts/oneoff/probe-group-event-waitlist-0606.sql
-- It ENDS IN AN ERROR ON PURPOSE: the findings are the error message, so the whole transaction -- the test
-- event and its RSVPs -- is rolled back and nothing persists. Expected message:
--   PROBE first=going second=waitlist after_leave=going promoted=t third=waitlist after_raise=going
--         member_reads_thread=t outsider_reads_thread=f
do $$
declare
  g uuid; owner uuid; m2 uuid; m3 uuid; outsider uuid; ev uuid;
  s1 text; s2 text; s2b text; p2 boolean; s3 text; s3b text; mr boolean; orr boolean;
begin
  select id, created_by into g, owner from groups where moderation = 'visible' order by created_at limit 1;
  select id into m2 from profiles where id <> owner order by id limit 1;
  select id into m3 from profiles where id not in (owner, m2) order by id limit 1;
  select p.id into outsider from profiles p
   where p.id not in (owner, m2, m3) and not exists (select 1 from group_members m where m.group_id = g and m.user_id = p.id)
     and not exists (select 1 from group_event_invites i join group_events e on e.id = i.event_id where e.group_id = g and i.invitee = p.id)
   limit 1;

  insert into group_events (group_id, host, title, event_date, capacity)
    values (g, owner, 'probe 0606', current_date + 3, 1) returning id into ev;

  insert into group_event_rsvps (event_id, user_id) values (ev, owner) returning status into s1;
  insert into group_event_rsvps (event_id, user_id) values (ev, m2) returning status into s2;
  delete from group_event_rsvps where event_id = ev and user_id = owner;
  select status, promoted_at is not null into s2b, p2 from group_event_rsvps where event_id = ev and user_id = m2;
  insert into group_event_rsvps (event_id, user_id) values (ev, m3) returning status into s3;
  update group_events set capacity = 2 where id = ev;
  select status into s3b from group_event_rsvps where event_id = ev and user_id = m3;

  perform set_config('request.jwt.claims', json_build_object('sub', owner, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select comment_target_readable('ge_' || ev) into mr;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', outsider, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select comment_target_readable('ge_' || ev) into orr;
  execute 'reset role';

  raise exception 'PROBE first=% second=% after_leave=% promoted=% third=% after_raise=% member_reads_thread=% outsider_reads_thread=%',
    s1, s2, s2b, p2, s3, s3b, mr, orr;
end $$;
