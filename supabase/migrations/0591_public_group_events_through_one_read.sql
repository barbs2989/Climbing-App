-- 0591 — A PUBLIC GROUP'S EVENTS REACH OUTSIDERS THROUGH ONE READ, WITHOUT WHO HOSTS THEM.
--
-- 0570 let any signed-in climber read whole group_events rows of a public group, so the row's `host` --
-- a member's account id -- reached people outside the group. 0318 keeps every group's roster for its
-- members (outsiders see a count), so that policy disclosed one member per event: found by review the
-- same week, with 6 events of 1 public group exposed. It also let a climber whose join request was only
-- PENDING load a group's events into the app, where they could not RSVP (RSVPs still need a member).
--
-- Now the events TABLE is members-and-invitees again (0230's policy, untouched), and an outsider reads a
-- public group's upcoming events only through upcoming_group_events_in_area(), as a SECURITY DEFINER that
-- returns what the crag page and Partners › Find draw -- title, date, time, place and group name -- and
-- never the host, the meeting spot (`location`) or the description. It answers only a signed-in caller,
-- and leaves out a group that has banned them.

begin;

drop policy if exists "a public group's events read by any signed-in climber" on public.group_events;

create or replace function public.upcoming_group_events_in_area(aid text, max_rows integer default 10)
returns table (
  id uuid, group_id uuid, group_name text, title text, event_date date, event_time text,
  area_id text, area_name text
)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select e.id, e.group_id, g.name, e.title, e.event_date, e.event_time, e.area_id, a.name
  from public.areas root
  join public.areas a on a.path <@ root.path
  join public.group_events e on e.area_id = a.id
  join public.groups g on g.id = e.group_id
  where auth.uid() is not null
    and root.id = aid
    and g.visibility = 'public' and g.moderation = 'visible'
    and e.moderation = 'visible'
    and e.event_date >= current_date - 1
    and not exists (select 1 from public.group_bans b where b.group_id = g.id and b.user_id = auth.uid())
  order by e.event_date, e.id
  limit least(greatest(coalesce(max_rows, 10), 1), 50);
$$;
revoke all on function public.upcoming_group_events_in_area(text, integer) from public, anon;
grant execute on function public.upcoming_group_events_in_area(text, integer) to authenticated;

commit;
