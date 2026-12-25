-- 0680: "Who showed up?" is asked only when there is somebody to mark, and only while the answer is accepted.
--
-- The app raised that notification from its own copy of the crew: I am confirmed, the crew has a day, the day is within
-- 14 days by the PHONE'S date. Whether anyone can be marked is the database's rule (0527: a crewmate confirmed before the
-- crew-local day ended, or who bailed in the 14 days before it), so a crew nobody else was on, or whose other members
-- came in after the day, raised the question and opened a sheet with nothing to tap (owner, 2026-12-24). my_trip_recaps()
-- used to list only the trips of a climber who has since come OFF the crew; it now lists every trip of the caller's that
-- can be reported on right now, and the app asks about exactly those.

begin;

create or replace function public.my_trip_recaps()
returns table(crew_id uuid, trip_date date, place text)
language sql stable security definer
set search_path = public, pg_temp
as $$
  with mine as (
    -- still on the crew
    select c.id, case when c.agreed_date ~ '^\d{4}-\d{2}-\d{2}$' then c.agreed_date::date end as d
      from public.crew_members m
      join public.crews c on c.id = m.crew_id
     where m.user_id = auth.uid() and m.status = 'confirmed'
    union
    -- came off it once its day had begun (0526)
    select c.id, x.agreed_date
      from public.crew_departures x
      join public.crews c on c.id = x.crew_id
     where x.user_id = auth.uid() and c.agreed_date = to_char(x.agreed_date, 'YYYY-MM-DD')
  )
  select c.id, mine.d, coalesce(r.name, a.name)
    from mine
    join public.crews c on c.id = mine.id
    left join public.routes r on r.id = c.route_id
    left join public.areas a on a.id = c.area_id
   where auth.uid() is not null
     and mine.d between current_date - 16 and current_date + 1   -- the cheap test first; the crew-local window decides
     and public.crew_trip_open(c.id, mine.d)
     and public.crew_trip_was_on(c.id, auth.uid(), mine.d)
     and public.crew_trip_has_others(c.id, auth.uid(), mine.d)
   order by mine.d desc
   limit 50;
$$;
comment on function public.my_trip_recaps() is
  'The caller''s crew trips that can be reported on right now: inside the crew-local window (0527), the caller was on the trip, and at least one crewmate can be marked. Still on the crew or since off it. Drives the "Who showed up?" notification (0526, 0680).';
revoke all on function public.my_trip_recaps() from public, anon;
grant execute on function public.my_trip_recaps() to authenticated;

commit;
