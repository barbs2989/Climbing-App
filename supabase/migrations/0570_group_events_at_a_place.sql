-- 0570 — A GROUP EVENT CAN BE AT A PLACE THE APP KNOWS, and a public group's events can be found.
--
-- Owner, 2026-12-02 (Groups redesign, part 2): a group is a standing local community that meets up,
-- so its events are the heart of it. Until now an event's place was free text (`location`), which
-- the app could do nothing with: no link to the crag, no forecast for the day, and no way for a
-- climber looking at a crag to learn that a group meets there.
--
--   group_events.area_id   the catalog area (crag, peak or area) the event is at; optional, since a
--                          gym night or a slideshow has none. `location` stays, as the MEETING SPOT
--                          ("Gold Bar park & ride, 7am"). A deleted area leaves the event placeless.
--
--   A PUBLIC GROUP'S EVENTS ARE READABLE BY ANY SIGNED-IN CLIMBER (Meetup's rule). They were read by
--   members and invitees only (0230). A private group's events are unchanged. WHO IS GOING is NOT
--   opened: group_event_rsvps is read through can_read_group_event(), which still asks for a member
--   or an invitee, and RSVPing still needs one -- an outsider sees the event and joins the group.
--   Held or removed events stay hidden by the restrictive moderation policy beside this one.
--
--   upcoming_group_events_in_area(aid)  the events still ahead at an area or anywhere under it, from
--                          public groups, soonest first: the "Upcoming group events here" list on a
--                          crag or area page and in Partners › Find. SECURITY INVOKER, so every row
--                          it returns is one the caller could read anyway.

begin;

alter table public.group_events
  add column if not exists area_id text references public.areas(id) on delete set null;
create index if not exists group_events_area_id_idx on public.group_events (area_id) where area_id is not null;

drop policy if exists "a public group's events read by any signed-in climber" on public.group_events;
create policy "a public group's events read by any signed-in climber" on public.group_events
  for select to authenticated
  using (exists (select 1 from public.groups g
                  where g.id = group_events.group_id and g.visibility = 'public' and g.moderation = 'visible'));
-- No definer helper: a public group is already readable by everyone ("groups read public or member"),
-- so this subquery runs under the caller's own RLS and finds exactly the groups it may see.

create or replace function public.upcoming_group_events_in_area(aid text, max_rows integer default 10)
returns table (
  id uuid, group_id uuid, group_name text, title text, event_date date, event_time text,
  area_id text, area_name text
)
language sql stable security invoker
set search_path = public, pg_temp
as $$
  select e.id, e.group_id, g.name, e.title, e.event_date, e.event_time, e.area_id, a.name
  from public.areas root
  join public.areas a on a.path <@ root.path
  join public.group_events e on e.area_id = a.id
  join public.groups g on g.id = e.group_id
  where root.id = aid
    and g.visibility = 'public' and g.moderation = 'visible'
    and e.moderation = 'visible'
    and e.event_date >= current_date - 1
  order by e.event_date, e.event_time nulls last, e.id
  limit least(greatest(coalesce(max_rows, 10), 1), 50);
$$;
revoke all on function public.upcoming_group_events_in_area(text, integer) from public, anon;
grant execute on function public.upcoming_group_events_in_area(text, integer) to authenticated;

commit;
