-- 0621 — A FULL GROUP EVENT TAKES A WAITLIST, AND EVERY EVENT HAS ITS OWN THREAD.
--
-- Owner, 2026-12-02 (Groups redesign, part 3).
--
-- 1. THE WAITLIST. A capped event used to REFUSE an RSVP once full (0230: 'This event is full'), and a spot
--    that opened when someone dropped out reopened silently, so it usually went empty. Now:
--      group_event_rsvps.status       'going' or 'waitlist'. The DATABASE decides it, never the client: an
--                                     RSVP to an event with a free spot (or no cap) is going, one to a full
--                                     event joins the waitlist. Counted under the same row lock 0230 takes on
--                                     the event, so two last-seat RSVPs still cannot both land as going.
--      group_event_rsvps.promoted_at  when a waitlisted climber was moved in -- what the "A spot opened"
--                                     notification is derived from (the app stores no notifications).
--    A spot opens when someone GOING withdraws, or when the host raises the cap; the earliest on the waitlist
--    (by when they asked, then by id, so the order is total) moves in, as many as there are free spots, in the
--    database, so it happens with nobody's phone open. Lowering a cap below who is going moves nobody out.
--    Who is going stays readable only where it was (can_read_group_event: members and invitees).
--
-- 2. AN EVENT'S OWN THREAD. Logistics ("running late", "who has a 70m", "carpool from Seattle") had nowhere
--    to go but the group's Discussion. An event's thread is ordinary `comments` rows with target 'ge_<event id>',
--    as a group post's are 'gp_<post id>' (0258), so it takes the comments' moderation, reports, reactions
--    and screening as they stand. comment_target_readable() gains the 'ge_' branch: readable -- and so
--    writable, through "authed can comment" -- by whoever can read the event (members and invitees).

begin;

alter table public.group_event_rsvps
  add column if not exists status text not null default 'going',
  add column if not exists promoted_at timestamptz;
alter table public.group_event_rsvps drop constraint if exists group_event_rsvps_status_chk;
alter table public.group_event_rsvps add constraint group_event_rsvps_status_chk check (status in ('going', 'waitlist'));

-- An RSVP is going when there is room, else on the waitlist. Replaces 0230's refusal.
create or replace function public.guard_group_event_capacity() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare cap int; n int;
begin
  select capacity into cap from group_events where id = new.event_id for update;
  new.promoted_at := null;
  if cap is not null and cap > 0 then
    select count(*) into n from group_event_rsvps where event_id = new.event_id and status = 'going';
    new.status := case when n >= cap then 'waitlist' else 'going' end;
  else
    new.status := 'going';
  end if;
  return new;
end $$;

-- Fill an event's free spots from its waitlist, earliest first. Called by the triggers below only.
create or replace function public.group_event_fill_from_waitlist(eid uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare cap int; n int;
begin
  select capacity into cap from group_events where id = eid for update;
  if cap is null then return; end if;
  if cap > 0 then
    select count(*) into n from group_event_rsvps where event_id = eid and status = 'going';
    if n >= cap then return; end if;
  end if;
  update group_event_rsvps r set status = 'going', promoted_at = now()
   where r.event_id = eid and r.status = 'waitlist'
     and (r.event_id, r.user_id) in (
       select w.event_id, w.user_id from group_event_rsvps w
        where w.event_id = eid and w.status = 'waitlist'
        order by w.created_at, w.user_id
        limit case when cap > 0 then cap - n else 2147483647 end);
end $$;
revoke all on function public.group_event_fill_from_waitlist(uuid) from public, anon, authenticated;

-- Someone going withdrew: their spot goes to the waitlist.
create or replace function public.group_event_spot_opened() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if old.status = 'going' then perform group_event_fill_from_waitlist(old.event_id); end if;
  return null;
end $$;
drop trigger if exists trg_group_event_spot_opened on public.group_event_rsvps;
create trigger trg_group_event_spot_opened after delete on public.group_event_rsvps
  for each row execute function public.group_event_spot_opened();

-- The host raised the cap (or removed it): the new spots go to the waitlist.
create or replace function public.group_event_cap_raised() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(new.capacity, 0) = 0 or new.capacity > coalesce(old.capacity, 0) then
    perform group_event_fill_from_waitlist(new.id);
  end if;
  return null;
end $$;
drop trigger if exists trg_group_event_cap_raised on public.group_events;
create trigger trg_group_event_cap_raised after update of capacity on public.group_events
  for each row when (new.capacity is distinct from old.capacity)
  execute function public.group_event_cap_raised();

revoke all on function public.group_event_spot_opened() from public, anon, authenticated;
revoke all on function public.group_event_cap_raised() from public, anon, authenticated;
revoke all on function public.guard_group_event_capacity() from public, anon, authenticated;

-- An event's thread: 'ge_<event id>', readable where the event is.
create or replace function public.comment_target_readable(t text) returns boolean
language sql security definer stable set search_path = public, pg_temp as $$
  select case
    when t is null then true
    when t like 'gp\_%' then exists (
      select 1 from group_posts p
      where p.id::text = substr(t, 4) and is_group_member(p.group_id))
    when t like 'ge\_%' then exists (
      select 1 from group_events e
      where e.id::text = substr(t, 4) and can_read_group_event(e.id))
    else true
  end;
$$;

commit;
