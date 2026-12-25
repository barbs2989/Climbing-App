-- 0689: the route finder finds a climb under EACH of its types, and a boulder problem graded in 5.x is not read as a V grade.
--
-- 1. TYPES. The Discipline filter compared only `routes.discipline`, a climb's first type. About 17,000 climbs also list
--    a second one in `routes.disciplines` (2026-12-25 static snapshot, 315,809 climbs): 5,600 trad, sport and ice climbs
--    that are also top-roped, 1,900 trad and sport climbs with an aid grade, 3,100 ice climbs that are also trad, mixed
--    or alpine. Ticking Top rope listed 10,061 climbs and left those 5,600 out. route_is_of() now passes a climb when
--    ANY of its types is ticked. One exception: `alpine` on a boulder problem records only that it sits high in the
--    mountains (1,549 problems), and a boulder problem is never an alpine climb, so that pair is not matched.
-- 2. V GRADES. The V scale read grade_num on every boulder problem. 948 problems are graded in 5.x alone ("5.11",
--    stored 11), so a V10 to V12 search listed them as V11. The V scale now reads a boulder problem's number only when
--    its grade is not on the 5.x scale (those rows are relabelled `yds` by scripts/oneoff/fix-finder-grade-rows.mjs).
-- lib/grade.js (routeIsOf, routeScaleNums) and lib/offlineRows.js are the offline twins. Both functions below are 0674's
-- and 0670's bodies with those two changes and nothing else; signatures and grants are unchanged.

create or replace function public.route_is_of(disc text, more jsonb, discs text[]) returns boolean
language sql immutable parallel safe as $$
  select disc = any (discs)
    or (more is not null and jsonb_typeof(more) = 'array'
      and more ?| (case when disc = 'bouldering' then array_remove(discs, 'alpine') else discs end))
$$;
grant execute on function public.route_is_of(text, jsonb, text[]) to anon, authenticated;

create or replace function public.route_grade_fits(
  disc text, gs text, gn numeric, rk numeric, ice numeric, mix numeric, aid numeric, snow numeric, commit text,
  o boolean[], lo numeric[], hi numeric[]
) returns boolean language sql immutable parallel safe as $$
  select coalesce(
    (
      (o[1] and (case when disc in ('sport', 'trad', 'toprope', 'rock') or gs = 'yds' then gn else rk end) is not null)
      or (o[2] and (case when gs = 'class' then gn end) is not null)
      or (o[3] and (case when gs = 'v' or (disc = 'bouldering' and gs is distinct from 'yds') then gn end) is not null)
      or (o[4] and coalesce(ice, case when gs = 'wi' then gn end) is not null)
      or (o[5] and coalesce(mix, case when gs = 'm' then gn end) is not null)
      or (o[6] and coalesce(aid, case when gs = 'aid' then gn end) is not null)
      or (o[7] and coalesce(snow, case when gs = 'snow' then gn end) is not null)
      or (o[8] and commitment_num(commit) is not null)
    )
    and grade_in(o[1], case when disc in ('sport', 'trad', 'toprope', 'rock') or gs = 'yds' then gn else rk end, lo[1], hi[1])
    and grade_in(o[2], case when gs = 'class' then gn end, lo[2], hi[2])
    and grade_in(o[3], case when gs = 'v' or (disc = 'bouldering' and gs is distinct from 'yds') then gn end, lo[3], hi[3])
    and grade_in(o[4], coalesce(ice, case when gs = 'wi' then gn end), lo[4], hi[4])
    and grade_in(o[5], coalesce(mix, case when gs = 'm' then gn end), lo[5], hi[5])
    and grade_in(o[6], coalesce(aid, case when gs = 'aid' then gn end), lo[6], hi[6])
    and grade_in(o[7], coalesce(snow, case when gs = 'snow' then gn end), lo[7], hi[7])
    and grade_in(o[8], commitment_num(commit), lo[8], hi[8]),
  false)
$$;

create or replace function public.route_grade_on(
  scale int, disc text, gs text, gn numeric, rk numeric, ice numeric, mix numeric, aid numeric, snow numeric, commit text
) returns numeric language sql immutable parallel safe as $$
  select case scale
    when 1 then case when disc in ('sport', 'trad', 'toprope', 'rock') or gs = 'yds' then gn else rk end
    when 2 then case when gs = 'class' then gn end
    when 3 then case when gs = 'v' or (disc = 'bouldering' and gs is distinct from 'yds') then gn end
    when 4 then coalesce(ice, case when gs = 'wi' then gn end)
    when 5 then coalesce(mix, case when gs = 'm' then gn end)
    when 6 then coalesce(aid, case when gs = 'aid' then gn end)
    when 7 then coalesce(snow, case when gs = 'snow' then gn end)
    when 8 then commitment_num(commit)
    else gn end
$$;

create or replace function routes_in_subtree(
  root_id text,
  q text default null,
  disc text default null,
  min_grade numeric default null,
  max_grade numeric default null,
  min_stars numeric default null,
  min_pitches int default null,
  min_length_m int default null,
  max_length_m int default null,
  sort_by text default 'name',
  lim int default 50,
  off int default 0,
  grade_sys text default null,
  min_gain_ft int default null,
  max_gain_ft int default null,
  min_trip_km numeric default null,
  max_trip_km numeric default null,
  min_elev_ft int default null,
  min_prom_ft int default null,
  near_lat double precision default null,
  near_lng double precision default null,
  within_km numeric default null,
  grade_ranges jsonb default null,
  max_pitches int default null,
  max_elev_ft int default null
)
returns setof routes language plpgsql stable set plan_cache_mode = force_custom_plan as $$
declare
  -- 0550: one range per grading scale, decoded ONCE (see route_grade_fits).
  g_on boolean[] := grade_ranges_on(grade_ranges);
  g_lo numeric[] := grade_ranges_bound(grade_ranges, 0);
  g_hi numeric[] := grade_ranges_bound(grade_ranges, 1);
  -- Split ONCE into a variable: inline, string_to_array() made the planner re-evaluate it per row
  -- (a crag took 9 s instead of 0.34 s, measured 2026-10-21).
  discs text[] := string_to_array(nullif(disc, ''), ',');
  -- A radius needs both a point and a distance; a point alone still sorts by distance.
  has_pt boolean := near_lat is not null and near_lng is not null;
  has_r boolean := near_lat is not null and near_lng is not null and within_km is not null;
  dlat double precision := coalesce(within_km, 0) / 111.0;
  dlng double precision := coalesce(within_km, 0) / greatest(1.0, 111.0 * cos(radians(coalesce(near_lat, 0))));
  -- 0674: the ONE scale being searched (route_grade_on's numbering), or null for none or several.
  sort_scale int := coalesce(array_position(array['', '', '', 'wi', 'm', 'aid', 'snow'], nullif(grade_sys, '')),
    case when cardinality(array_positions(g_on, true)) = 1 then array_position(g_on, true) end);
begin
  if q is null or btrim(q) = '' then
    return query
  with ra as materialized (
    select a.id, a.name, case when has_pt and a.lat is not null then km_between(near_lat, near_lng, a.lat, a.lng) end as km
    from areas a
    join areas root on root.id = root_id
    where a.path <@ root.path
      and (min_elev_ft is null or a.elevation_ft >= min_elev_ft)
      and (max_elev_ft is null or a.elevation_ft <= max_elev_ft)
      and (min_prom_ft is null or a.prominence_ft >= min_prom_ft)
      -- the box first (cheap), then the circle
      and (not has_r or (a.lat between near_lat - dlat and near_lat + dlat and a.lng between near_lng - dlng and near_lng + dlng
        and km_between(near_lat, near_lng, a.lat, a.lng) <= within_km))
  )
  select r.* from ra cross join lateral (
    select x.* from routes x
    where x.area_id = ra.id
    and (discs is null or route_is_of(x.discipline, x.disciplines, discs))
    and (case
      when grade_sys = 'wi' then x.ice_grade_num is not null and (min_grade is null or x.ice_grade_num >= min_grade) and (max_grade is null or x.ice_grade_num <= max_grade)
      when grade_sys = 'm' then x.mixed_grade_num is not null and (min_grade is null or x.mixed_grade_num >= min_grade) and (max_grade is null or x.mixed_grade_num <= max_grade)
      when grade_sys = 'aid' then x.aid_grade_num is not null and (min_grade is null or x.aid_grade_num >= min_grade) and (max_grade is null or x.aid_grade_num <= max_grade)
      when grade_sys = 'snow' then x.snow_grade_num is not null and (min_grade is null or x.snow_grade_num >= min_grade) and (max_grade is null or x.snow_grade_num <= max_grade)
      else (grade_sys is null or grade_sys = '' or x.grade_system = grade_sys)
        and (min_grade is null or x.grade_num + 0 >= min_grade)
        and (max_grade is null or x.grade_num + 0 <= max_grade)
    end)
    and (min_stars is null or coalesce(x.stars, 0) = 0 or x.stars >= min_stars)
    and (min_pitches is null or coalesce(nullif(x.pitches, 0),
         case when x.discipline = 'bouldering' then 0 else 1 end) >= min_pitches)
    and (max_pitches is null or coalesce(nullif(x.pitches, 0),
         case when x.discipline = 'bouldering' then 0 else 1 end) <= max_pitches)
    and (min_length_m is null or x.length_m >= min_length_m)
    and (max_length_m is null or x.length_m <= max_length_m)
    and (min_gain_ft is null or route_gain_ft(x.gain_ft, x.itinerary) >= min_gain_ft)
    and (max_gain_ft is null or route_gain_ft(x.gain_ft, x.itinerary) <= max_gain_ft)
    and (min_trip_km is null or route_trip_km(x.dist_km, x.outing_shape, x.itinerary) >= min_trip_km)
    and (max_trip_km is null or route_trip_km(x.dist_km, x.outing_shape, x.itinerary) <= max_trip_km)
    and (g_on is null or route_grade_fits(x.discipline, x.grade_system, x.grade_num, x.rock_grade_num, x.ice_grade_num, x.mixed_grade_num, x.aid_grade_num, x.snow_grade_num, x.commitment, g_on, g_lo, g_hi))
    offset 0
  ) r
  order by
    case when sort_by = 'near' then ra.km end asc nulls last,
    case when sort_by in ('area', 'lr', 'rl', 'near') then ra.name end asc nulls last,
    case when sort_by in ('area', 'lr', 'rl', 'near') then ra.id end asc,
    case when sort_by in ('lr', 'near') then r.sort_order end asc nulls last,
    case when sort_by = 'rl' then r.sort_order end desc nulls last,
    case when sort_by = 'grade_asc' then route_grade_on(sort_scale, r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment) end asc nulls last,
    case when sort_by = 'grade_desc' then route_grade_on(sort_scale, r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment) end desc nulls last,
    case when sort_by = 'stars_desc' then r.stars end desc nulls last,
    case when sort_by = 'name_desc' then r.name end desc,
    case when sort_by = 'classic' then r.classic end desc nulls last,
    case when sort_by = 'classic' then r.classic_score end desc nulls last,
    case when sort_by = 'classic' then r.stars end desc nulls last,
    case when sort_by = 'len_desc' then r.length_m end desc nulls last,
    case when sort_by = 'len_asc' then r.length_m end asc nulls last,
    case when sort_by = 'pitches_desc' then nullif(r.pitches, 0) end desc nulls last,
    case when sort_by = 'gain_desc' then route_gain_ft(r.gain_ft, r.itinerary) end desc nulls last,
    case when sort_by = 'gain_asc' then route_gain_ft(r.gain_ft, r.itinerary) end asc nulls last,
    r.name asc
  limit lim offset off;
    return;
  end if;

  return query

  select r.* from routes r
  join areas ra on ra.id = r.area_id
  join areas root on root.id = root_id
  where ra.path <@ root.path
    and (q is null or q = '' or coalesce(r.name_search, search_norm(r.name)) like all (search_patterns(q)))
    and (search_lead_pattern(q) is null or r.name_search like search_lead_pattern(q))
    and (discs is null or route_is_of(r.discipline, r.disciplines, discs))
    and (case
      when grade_sys = 'wi' then r.ice_grade_num is not null and (min_grade is null or r.ice_grade_num >= min_grade) and (max_grade is null or r.ice_grade_num <= max_grade)
      when grade_sys = 'm' then r.mixed_grade_num is not null and (min_grade is null or r.mixed_grade_num >= min_grade) and (max_grade is null or r.mixed_grade_num <= max_grade)
      when grade_sys = 'aid' then r.aid_grade_num is not null and (min_grade is null or r.aid_grade_num >= min_grade) and (max_grade is null or r.aid_grade_num <= max_grade)
      when grade_sys = 'snow' then r.snow_grade_num is not null and (min_grade is null or r.snow_grade_num >= min_grade) and (max_grade is null or r.snow_grade_num <= max_grade)
      else (grade_sys is null or grade_sys = '' or r.grade_system = grade_sys)
        and (min_grade is null or r.grade_num + 0 >= min_grade)
        and (max_grade is null or r.grade_num + 0 <= max_grade)
    end)
    and (min_stars is null or coalesce(r.stars, 0) = 0 or r.stars >= min_stars)
    and (min_pitches is null or coalesce(nullif(r.pitches, 0),
         case when r.discipline = 'bouldering' then 0 else 1 end) >= min_pitches)
    and (max_pitches is null or coalesce(nullif(r.pitches, 0),
         case when r.discipline = 'bouldering' then 0 else 1 end) <= max_pitches)
    and (min_length_m is null or r.length_m >= min_length_m)
    and (max_length_m is null or r.length_m <= max_length_m)
    and (min_gain_ft is null or route_gain_ft(r.gain_ft, r.itinerary) >= min_gain_ft)
    and (max_gain_ft is null or route_gain_ft(r.gain_ft, r.itinerary) <= max_gain_ft)
    and (min_trip_km is null or route_trip_km(r.dist_km, r.outing_shape, r.itinerary) >= min_trip_km)
    and (max_trip_km is null or route_trip_km(r.dist_km, r.outing_shape, r.itinerary) <= max_trip_km)
    and (g_on is null or route_grade_fits(r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment, g_on, g_lo, g_hi))
    and (min_elev_ft is null or ra.elevation_ft >= min_elev_ft)
    and (max_elev_ft is null or ra.elevation_ft <= max_elev_ft)
    and (min_prom_ft is null or ra.prominence_ft >= min_prom_ft)
    and (not has_r or km_between(near_lat, near_lng, ra.lat, ra.lng) <= within_km)
  order by
    case when sort_by = 'near' and has_pt then km_between(near_lat, near_lng, ra.lat, ra.lng) end asc nulls last,
    case when sort_by in ('area', 'lr', 'rl', 'near') then ra.name end asc nulls last,
    case when sort_by in ('area', 'lr', 'rl', 'near') then ra.id end asc,
    case when sort_by in ('lr', 'near') then r.sort_order end asc nulls last,
    case when sort_by = 'rl' then r.sort_order end desc nulls last,
    case when sort_by = 'grade_asc' then route_grade_on(sort_scale, r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment) end asc nulls last,
    case when sort_by = 'grade_desc' then route_grade_on(sort_scale, r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment) end desc nulls last,
    case when sort_by = 'stars_desc' then r.stars end desc nulls last,
    case when sort_by = 'name_desc' then r.name end desc,
    case when sort_by = 'classic' then r.classic end desc nulls last,
    case when sort_by = 'classic' then r.classic_score end desc nulls last,
    case when sort_by = 'classic' then r.stars end desc nulls last,
    case when sort_by = 'len_desc' then r.length_m end desc nulls last,
    case when sort_by = 'len_asc' then r.length_m end asc nulls last,
    case when sort_by = 'pitches_desc' then nullif(r.pitches, 0) end desc nulls last,
    case when sort_by = 'gain_desc' then route_gain_ft(r.gain_ft, r.itinerary) end desc nulls last,
    case when sort_by = 'gain_asc' then route_gain_ft(r.gain_ft, r.itinerary) end asc nulls last,
    r.name asc
  limit lim offset off;
end
$$;

create or replace function routes_in_subtree_count(
  root_id text,
  q text default null,
  disc text default null,
  min_grade numeric default null,
  max_grade numeric default null,
  min_stars numeric default null,
  min_pitches int default null,
  min_length_m int default null,
  max_length_m int default null,
  grade_sys text default null,
  min_gain_ft int default null,
  max_gain_ft int default null,
  min_trip_km numeric default null,
  max_trip_km numeric default null,
  min_elev_ft int default null,
  min_prom_ft int default null,
  near_lat double precision default null,
  near_lng double precision default null,
  within_km numeric default null,
  grade_ranges jsonb default null,
  max_pitches int default null,
  max_elev_ft int default null
)
returns bigint language plpgsql stable set plan_cache_mode = force_custom_plan as $$
declare
  -- 0550: one range per grading scale, decoded ONCE (see route_grade_fits).
  g_on boolean[] := grade_ranges_on(grade_ranges);
  g_lo numeric[] := grade_ranges_bound(grade_ranges, 0);
  g_hi numeric[] := grade_ranges_bound(grade_ranges, 1);
  discs text[] := string_to_array(nullif(disc, ''), ',');
  has_r boolean := near_lat is not null and near_lng is not null and within_km is not null;
  dlat double precision := coalesce(within_km, 0) / 111.0;
  dlng double precision := coalesce(within_km, 0) / greatest(1.0, 111.0 * cos(radians(coalesce(near_lat, 0))));
begin
  if q is null or btrim(q) = '' then
    return (
  with ra as materialized (
    select a.id from areas a
    join areas root on root.id = root_id
    where a.path <@ root.path
      and (min_elev_ft is null or a.elevation_ft >= min_elev_ft)
      and (max_elev_ft is null or a.elevation_ft <= max_elev_ft)
      and (min_prom_ft is null or a.prominence_ft >= min_prom_ft)
      and (not has_r or (a.lat between near_lat - dlat and near_lat + dlat and a.lng between near_lng - dlng and near_lng + dlng
        and km_between(near_lat, near_lng, a.lat, a.lng) <= within_km))
  )
  select count(*) from ra cross join lateral (
    select 1 from routes x
    where x.area_id = ra.id
    and (discs is null or route_is_of(x.discipline, x.disciplines, discs))
    and (case
      when grade_sys = 'wi' then x.ice_grade_num is not null and (min_grade is null or x.ice_grade_num >= min_grade) and (max_grade is null or x.ice_grade_num <= max_grade)
      when grade_sys = 'm' then x.mixed_grade_num is not null and (min_grade is null or x.mixed_grade_num >= min_grade) and (max_grade is null or x.mixed_grade_num <= max_grade)
      when grade_sys = 'aid' then x.aid_grade_num is not null and (min_grade is null or x.aid_grade_num >= min_grade) and (max_grade is null or x.aid_grade_num <= max_grade)
      when grade_sys = 'snow' then x.snow_grade_num is not null and (min_grade is null or x.snow_grade_num >= min_grade) and (max_grade is null or x.snow_grade_num <= max_grade)
      else (grade_sys is null or grade_sys = '' or x.grade_system = grade_sys)
        and (min_grade is null or x.grade_num + 0 >= min_grade)
        and (max_grade is null or x.grade_num + 0 <= max_grade)
    end)
    and (min_stars is null or coalesce(x.stars, 0) = 0 or x.stars >= min_stars)
    and (min_pitches is null or coalesce(nullif(x.pitches, 0),
         case when x.discipline = 'bouldering' then 0 else 1 end) >= min_pitches)
    and (max_pitches is null or coalesce(nullif(x.pitches, 0),
         case when x.discipline = 'bouldering' then 0 else 1 end) <= max_pitches)
    and (min_length_m is null or x.length_m >= min_length_m)
    and (max_length_m is null or x.length_m <= max_length_m)
    and (min_gain_ft is null or route_gain_ft(x.gain_ft, x.itinerary) >= min_gain_ft)
    and (max_gain_ft is null or route_gain_ft(x.gain_ft, x.itinerary) <= max_gain_ft)
    and (min_trip_km is null or route_trip_km(x.dist_km, x.outing_shape, x.itinerary) >= min_trip_km)
    and (max_trip_km is null or route_trip_km(x.dist_km, x.outing_shape, x.itinerary) <= max_trip_km)
    and (g_on is null or route_grade_fits(x.discipline, x.grade_system, x.grade_num, x.rock_grade_num, x.ice_grade_num, x.mixed_grade_num, x.aid_grade_num, x.snow_grade_num, x.commitment, g_on, g_lo, g_hi))
    offset 0
  ) r
    );
  end if;

  return (

  select count(*) from routes r
  join areas ra on ra.id = r.area_id
  join areas root on root.id = root_id
  where ra.path <@ root.path
    and (q is null or q = '' or coalesce(r.name_search, search_norm(r.name)) like all (search_patterns(q)))
    and (search_lead_pattern(q) is null or r.name_search like search_lead_pattern(q))
    and (discs is null or route_is_of(r.discipline, r.disciplines, discs))
    and (case
      when grade_sys = 'wi' then r.ice_grade_num is not null and (min_grade is null or r.ice_grade_num >= min_grade) and (max_grade is null or r.ice_grade_num <= max_grade)
      when grade_sys = 'm' then r.mixed_grade_num is not null and (min_grade is null or r.mixed_grade_num >= min_grade) and (max_grade is null or r.mixed_grade_num <= max_grade)
      when grade_sys = 'aid' then r.aid_grade_num is not null and (min_grade is null or r.aid_grade_num >= min_grade) and (max_grade is null or r.aid_grade_num <= max_grade)
      when grade_sys = 'snow' then r.snow_grade_num is not null and (min_grade is null or r.snow_grade_num >= min_grade) and (max_grade is null or r.snow_grade_num <= max_grade)
      else (grade_sys is null or grade_sys = '' or r.grade_system = grade_sys)
        and (min_grade is null or r.grade_num + 0 >= min_grade)
        and (max_grade is null or r.grade_num + 0 <= max_grade)
    end)
    and (min_stars is null or coalesce(r.stars, 0) = 0 or r.stars >= min_stars)
    and (min_pitches is null or coalesce(nullif(r.pitches, 0),
         case when r.discipline = 'bouldering' then 0 else 1 end) >= min_pitches)
    and (max_pitches is null or coalesce(nullif(r.pitches, 0),
         case when r.discipline = 'bouldering' then 0 else 1 end) <= max_pitches)
    and (min_length_m is null or r.length_m >= min_length_m)
    and (max_length_m is null or r.length_m <= max_length_m)
    and (min_gain_ft is null or route_gain_ft(r.gain_ft, r.itinerary) >= min_gain_ft)
    and (max_gain_ft is null or route_gain_ft(r.gain_ft, r.itinerary) <= max_gain_ft)
    and (min_trip_km is null or route_trip_km(r.dist_km, r.outing_shape, r.itinerary) >= min_trip_km)
    and (max_trip_km is null or route_trip_km(r.dist_km, r.outing_shape, r.itinerary) <= max_trip_km)
    and (g_on is null or route_grade_fits(r.discipline, r.grade_system, r.grade_num, r.rock_grade_num, r.ice_grade_num, r.mixed_grade_num, r.aid_grade_num, r.snow_grade_num, r.commitment, g_on, g_lo, g_hi))
    and (min_elev_ft is null or ra.elevation_ft >= min_elev_ft)
    and (max_elev_ft is null or ra.elevation_ft <= max_elev_ft)
    and (min_prom_ft is null or ra.prominence_ft >= min_prom_ft)
    and (not has_r or km_between(near_lat, near_lng, ra.lat, ra.lng) <= within_km)
  );
end
$$;

