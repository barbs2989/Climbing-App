-- 0672: a base-of-the-climb check-in reaches the Review desk, and earns points once it sets the pin.
--
-- Owner note 2026-12-23: "Show me what it would look like and how it would work if someone checked in at the
-- base of the climb? Does it get fed to my admin page and go through a real test case. Does the person get
-- contribution points?"
--
-- WHAT WAS TRUE BEFORE. A check-in (0188) that agreed with two others moved the route's Base pin (0363). The
-- desk showed only the spots HELD for being more than 200 m from the pin (0547): an automatic move, and a spot
-- still short of three climbers, showed nowhere. And the climbers who fixed the pin got nothing for it.
--
-- 1. LOCKED PINS. 0641's trigger silently DROPS a check-in's write to a route whose waypoints are locked, but
--    apply_route_base_consensus() did not know: it logged a 'moved' row for a pin that stayed, and nobody was
--    asked. Now a locked route's confirmed spot is HELD for the owner when it is more than 25 m from the pin
--    (or there is no pin); within 25 m the pin already says the same thing, so nothing is written or logged.
-- 2. contribution_points(): 2 points per route, as an approved edit (a check-in that sets the pin IS a
--    correction, agreed by three people). They score only while ALL of these hold: the route's top spot is
--    CONFIRMED, the climber's own check-in is within 25 m of it, and the route's Base pin is within 25 m of it.
--    So one check-in, an outlying one, a held spot and a spot the owner turned down all score nothing. The
--    rest of the function is 0662's, unchanged.
-- 3. admin_base_checkins(): the desk's list of routes with check-ins and how far each is from confirmed. Admin
--    only, and it returns no climber: the desk needs the count, not who.

begin;

create or replace function apply_route_base_consensus(p_route_id text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  top    record;
  total  integer;
  wps    jsonb;
  idx    integer := null;
  i      integer := 0;
  wp     jsonb;
  old    jsonb := null;
  d      double precision := null;
  upd    jsonb;
  locked boolean;
begin
  select * into top from route_base_spots(p_route_id) limit 1;
  if not found or not top.confirmed then return 'unconfirmed'; end if;
  select count(*) into total from route_base_checkins where route_id = p_route_id;

  select waypoints into wps from routes where id = p_route_id for update;
  if not found then return 'no_route'; end if;
  if wps is null or jsonb_typeof(wps) <> 'array' then wps := '[]'::jsonb; end if;

  -- The route's own Base pin: the first Base-typed waypoint; one with no coordinate is filled in.
  for wp in select * from jsonb_array_elements(wps) loop
    if route_base_wp_type(wp->>'type') then idx := i; old := wp; exit; end if;
    i := i + 1;
  end loop;
  if old is not null and (old->>'lat') ~ '^-?[0-9]+(\.[0-9]+)?$' and (old->>'lng') ~ '^-?[0-9]+(\.[0-9]+)?$' then
    d := base_checkin_dist_m(top.lat, top.lng, (old->>'lat')::double precision, (old->>'lng')::double precision);
  end if;

  -- 0672: the owner locked these pins, so a check-in never moves them (0641); a different spot is the owner's call.
  locked := route_field_level(p_route_id, 'waypoints') = 'high';
  if locked and d is not null and d <= 25 then return 'agrees'; end if;

  if locked or (d is not null and d > 200) then
    -- A different place, not a correction: the owner decides. Logged once per distinct spot.
    if not exists (select 1 from route_base_pin_changes x where x.route_id = p_route_id and x.action = 'held'
                     and base_checkin_dist_m(x.lat, x.lng, top.lat, top.lng) <= 5 and x.climbers = top.n) then
      insert into route_base_pin_changes (route_id, action, climbers, total, lat, lng, moved_m, previous)
      values (p_route_id, 'held', top.n, total, top.lat, top.lng,
              case when d is null then null else round(d::numeric, 1) end, old);
    end if;
    return 'held';
  end if;

  if idx is null then
    upd := wps || jsonb_build_array(jsonb_build_object('type', 'Base', 'name', 'Base of the climb',
             'lat', top.lat, 'lng', top.lng, 'distMi', null, 'checkedIn', top.n));
  else
    wp := old || jsonb_build_object('lat', top.lat, 'lng', top.lng, 'checkedIn', top.n);
    if d is null or d > 25 then wp := wp - 'elev' - 'elevFt'; end if;
    if d is not null and d <= 0.5 and (old->>'checkedIn') = top.n::text then return 'unchanged'; end if;
    upd := jsonb_set(wps, array[idx::text], wp);
  end if;
  update routes set waypoints = upd where id = p_route_id;
  if d is null or d > 0.5 then
    insert into route_base_pin_changes (route_id, action, climbers, total, lat, lng, moved_m, previous)
    values (p_route_id, case when d is null then 'placed' else 'moved' end, top.n, total, top.lat, top.lng,
            case when d is null then null else round(d::numeric, 1) end, old);
  end if;
  return case when d is null then 'placed' else 'moved' end;
end;
$$;
revoke all on function apply_route_base_consensus(text) from public, anon, authenticated;

create or replace function contribution_points()
returns table(contributor text, k text, pts int, area_path ltree)
language sql stable security definer set search_path = public, pg_temp as $$
  select distinct on (x.contributor, x.k) x.contributor, x.k, x.pts, a.path
  from (
    select c.contributor, coalesce(c.area_id, r.area_id) as aid,
           case
             when c.kind = 'field' then 'f|' || coalesce(c.route_id, 'a:' || c.area_id, '') || '|' || coalesce(c.field, '')
             when c.kind = 'new_route' then 'n|' || c.id::text
             when c.kind = 'new_area' then 'na|' || c.id::text
             when c.kind = 'photo' then 'p|' || coalesce(c.route_id, 'a:' || c.area_id, '')
             when c.kind = 'pair' then 'pair|' || coalesce(c.route_id, '') || '|' || coalesce(c.value ->> 'with', c.id::text)
             else c.kind || '|' || coalesce(c.route_id, 'a:' || c.area_id, '')
           end as k,
           case c.kind when 'new_route' then 10 when 'photo' then 5 when 'field' then 2 when 'new_area' then 2 else 1 end as pts
      from contributions c
      left join routes r on r.id = c.route_id
     where c.contributor is not null and c.contributor not in ('anon', '')
       and case when c.kind in ('field', 'new_route', 'new_area', 'wall_order', 'area_warning') then c.status = 'approved'
                else c.status is distinct from 'rejected' end
    union all
    select t.created_by::text, t.area_id, 't|' || t.area_id, 5
      from topos t
     where t.created_by is not null and t.moderation = 'visible'
    union all
    select l.created_by::text, coalesce(r.area_id, t.area_id), 'l|' || coalesce(l.route_id, l.id::text), 2
      from topo_lines l
      join topos t on t.id = l.topo_id and t.moderation = 'visible'
      left join routes r on r.id = l.route_id
     where l.created_by is not null
    union all
    -- a trip report: once per route per month
    select cl.user_id::text, r.area_id,
           'rep|' || cl.route_id || '|' || to_char(coalesce(cl.date_climbed, cl.created_at::date), 'YYYY-MM'), 2
      from climb_logs cl
      join routes r on r.id = cl.route_id
     where cl.trip_report_visibility = 'public' and cl.moderation = 'visible'
       and (cl.tick_type = 'Conditions'
            or btrim(coalesce(cl.notes, '')) <> ''
            or cardinality(coalesce(cl.cond_tags, '{}')) > 0
            or btrim(coalesce(cl.beta, '')) <> '')
    union all
    -- a base check-in, once it is part of the confirmed spot the route's Base pin sits on (0672)
    select bc.user_id::text, r.area_id, 'base|' || bc.route_id, 2
      from (select route_id from route_base_checkins group by route_id having count(*) >= 3) g
      join routes r on r.id = g.route_id
      cross join lateral (select s.lat, s.lng from route_base_spots(g.route_id) s where s.confirmed limit 1) t
      join route_base_checkins bc on bc.route_id = g.route_id and base_checkin_dist_m(bc.lat, bc.lng, t.lat, t.lng) <= 25
     where exists (
       select 1 from jsonb_array_elements(case when jsonb_typeof(r.waypoints) = 'array' then r.waypoints else '[]'::jsonb end) w
        where route_base_wp_type(w->>'type')
          and case when (w->>'lat') ~ '^-?[0-9]+(\.[0-9]+)?$' and (w->>'lng') ~ '^-?[0-9]+(\.[0-9]+)?$'
                   then base_checkin_dist_m((w->>'lat')::double precision, (w->>'lng')::double precision, t.lat, t.lng) <= 25
                   else false end)
  ) x
  join areas a on a.id = x.aid
  order by x.contributor, x.k, x.pts desc;
$$;

create or replace function admin_base_checkins()
returns table (route_id text, lat double precision, lng double precision, climbers integer, total integer, confirmed boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not coalesce(is_admin(auth.uid()), false) then
    raise exception 'only the ClimbMatch admin can list base check-ins' using errcode = '42501';
  end if;
  return query
    select g.rid, t.lat, t.lng, t.n, g.cnt::integer, t.confirmed
      from (select c.route_id as rid, count(*) as cnt, max(c.updated_at) as last
              from route_base_checkins c group by c.route_id order by max(c.updated_at) desc limit 200) g
      cross join lateral (select s.lat, s.lng, s.n, s.confirmed from route_base_spots(g.rid) s limit 1) t
     order by g.last desc;
end;
$$;
revoke all on function admin_base_checkins() from public, anon;
grant execute on function admin_base_checkins() to authenticated;
comment on function admin_base_checkins() is
  'Admin-only (0672). Routes with base check-ins, newest first (200): the best-supported spot, how many climbers '
  'stood there, how many checked in, and whether it is confirmed. Never who.';

commit;

-- confirm (run SEPARATELY)
--   select position('base|' in prosrc) > 0 from pg_proc where proname = 'contribution_points';          -- true
--   select position('locked' in prosrc) > 0 from pg_proc where proname = 'apply_route_base_consensus';  -- true
--   select count(*) from pg_proc where proname = 'admin_base_checkins';                                 -- 1
