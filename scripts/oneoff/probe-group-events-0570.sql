-- PROBE for 0570 + 0591 (group events at a place; a public group's events reach outsiders through ONE read).
-- Run: npx supabase db query --linked -f scripts/oneoff/probe-group-events-0570.sql
-- It ENDS IN AN ERROR ON PURPOSE: the DO block raises its findings as the error message, so the whole
-- transaction -- the test events, the RSVP, the area_id -- is rolled back and nothing persists. It reads as
-- a signed-in climber who is NOT a member of the group, and the message should read:
--   PROBE pub_event_visible=0 pub_rsvps_visible=0 in_area_listed=1 priv_events_visible=0
--   (since 0591 the events TABLE is members-only again, so no host or meeting spot leaks; who is going is
--   hidden; the place's read lists the event; a private group's stays hidden)
do $$
declare
  g uuid; owner uuid; outsider uuid; ev uuid; aid text; pg uuid; pev uuid;
  a bigint; b bigint; c bigint; d bigint;
begin
  select id, created_by into g, owner from groups where visibility = 'public' and moderation = 'visible' order by created_at limit 1;
  select id into aid from areas where area_type is not null and lat is not null limit 1;
  select p.id into outsider from profiles p
   where p.id <> owner and not exists (select 1 from group_members m where m.group_id = g and m.user_id = p.id)
   limit 1;
  insert into group_events (group_id, host, title, event_date, area_id)
    values (g, owner, 'probe 0570', current_date + 3, aid) returning id into ev;
  insert into group_event_rsvps (event_id, user_id) values (ev, owner);
  select id into pg from groups where visibility = 'private'
    and not exists (select 1 from group_members m where m.group_id = groups.id and m.user_id = outsider) limit 1;
  if pg is not null then
    insert into group_events (group_id, host, title, event_date)
      select pg, created_by, 'probe 0570 private', current_date + 3 from groups where id = pg returning id into pev;
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', outsider, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into a from group_events where id = ev;
  select count(*) into b from group_event_rsvps where event_id = ev;
  select count(*) into c from upcoming_group_events_in_area(aid, 50) where id = ev;
  select count(*) into d from group_events where id = pev;
  execute 'reset role';

  raise exception 'PROBE pub_event_visible=% pub_rsvps_visible=% in_area_listed=% priv_events_visible=% (private group found: %)',
    a, b, c, case when pev is null then -1 else d end, pg is not null;
end $$;
