-- 0651 — LEAVING A GROUP GIVES UP ITS EVENT RSVPS.
--
-- Owner, 2026-12-09 (review of the Groups redesign): a climber who left a group, was removed from it, or was
-- banned (ban_group_member deletes the membership, 0260) kept their RSVPs to its events. On a capped event that
-- held a "going" seat nobody could use, and the waitlist (0621) never got it.
--
-- Now, when an ACTIVE membership row is deleted (leave, remove, ban), that climber's RSVPs -- going or waitlisted
-- -- to the group's events still ahead are deleted. Deleting a going RSVP fires 0621's group_event_spot_opened,
-- so the first on the waitlist moves in, as when someone withdraws by hand. Past events keep their RSVPs: they
-- are the record of who went. A climber invited to one event without being a member is untouched (they were
-- never a member row). When a whole group is deleted its events cascade away with their RSVPs anyway.
--
-- Once, at apply time, the same rule is applied to RSVPs already stranded this way (none on 2026-12-09).

begin;

create or replace function public.group_member_left_drop_rsvps() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if old.status = 'active' then
    delete from group_event_rsvps r
     using group_events e
     where e.id = r.event_id
       and e.group_id = old.group_id
       and r.user_id = old.user_id
       and e.event_date >= (now() at time zone 'utc')::date - 1
       and not exists (select 1 from group_event_invites i where i.event_id = r.event_id and i.invitee = r.user_id);
  end if;
  return null;
end $$;
revoke all on function public.group_member_left_drop_rsvps() from public, anon, authenticated;

drop trigger if exists trg_group_member_left_drop_rsvps on public.group_members;
create trigger trg_group_member_left_drop_rsvps after delete on public.group_members
  for each row execute function public.group_member_left_drop_rsvps();

-- RSVPs already stranded: upcoming, by someone who is neither an active member nor invited to that event.
delete from public.group_event_rsvps r
 using public.group_events e
 where e.id = r.event_id
   and e.event_date >= (now() at time zone 'utc')::date - 1
   and not exists (select 1 from public.group_members m where m.group_id = e.group_id and m.user_id = r.user_id and m.status = 'active')
   and not exists (select 1 from public.group_event_invites i where i.event_id = r.event_id and i.invitee = r.user_id);

commit;
