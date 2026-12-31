-- Batch 648 (pass 10): wa_big_kangaroo_skinny_start .. wa_big_snow_mountain_north_slope_dingford_route
-- 1 confirmed fix, 4 flagged for human review, 2 clean.

-- ------------------------------------------------------------- Big Snagtooth elevation
-- wa_big_snagtooth's area row carries elevation_ft 8379, a stale figure from an older
-- quad-map reading. A 2023 ground survey (countryhighpoints.com) measured the summit at
-- 8374.3 ft +/-0.1 ft, and Wikipedia's Snagtooth Ridge article independently gives the
-- same 8374 ft, explaining the older 8330/8379 readings as quad-map error. Our own route
-- row (wa_big_snagtooth_west_ridge.high_point_ft = 8374, and its own summit waypoint's
-- "elev" field = 8374) already carries the corrected figure -- only the area row, and a
-- duplicate "elevFt" key inside that same waypoint object, still carry 8379.
update areas set elevation_ft = 8374
where id = 'wa_big_snagtooth' and elevation_ft = 8379;

update routes
set waypoints = jsonb_set(waypoints, '{1,elevFt}', '8374')
where id = 'wa_big_snagtooth_west_ridge'
  and waypoints->1->>'name' = 'Big Snagtooth Summit'
  and (waypoints->1->>'elevFt')::int = 8379;

-- verify
--   expect: 8374 on both rows below
select id, elevation_ft from areas where id = 'wa_big_snagtooth';
select id, waypoints->1->>'elev' as elev, waypoints->1->>'elevFt' as elev_ft
from routes where id = 'wa_big_snagtooth_west_ridge';
