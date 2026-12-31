-- WA alpine audit, batch 624 (pass 9)

-- areas.wa_ruby_mountain: elevation_ft is stored as 7426, a figure that appears in no
-- external source found (SummitPost and WTA both give the summit as 7,408 ft; Wikipedia
-- gives 7,412 ft, NAVD88 -- a few feet apart from 7,408 for likely datum reasons, not a
-- real conflict). All three of this area's own routes carry high_point_ft 7408, agreeing
-- with the two independent outside sources against the area row's own 7426.
UPDATE areas SET elevation_ft = 7408 WHERE id = 'wa_ruby_mountain' AND elevation_ft = 7426;

-- routes.wa_ruby_mountain_northwest_ridge: the route's own high_point_ft is already 7408
-- (matching SummitPost/WTA), but its single "Ruby Mountain summit" waypoint disagrees with
-- itself, carrying elev/elevFt 7426. Fixing the waypoint to agree with the route's own
-- high_point_ft and the two outside sources.
UPDATE routes SET waypoints = jsonb_set(jsonb_set(waypoints, '{0,elev}', '7408'::jsonb), '{0,elevFt}', '7408'::jsonb)
WHERE id = 'wa_ruby_mountain_northwest_ridge' AND waypoints->0->>'elev' = '7426';

-- routes.wa_ruby_mountain_south_ridge: same mismatch -- high_point_ft is 7408, but the
-- summit waypoint (array index 1, "Ruby Mountain summit") carries elev/elevFt 7426.
UPDATE routes SET waypoints = jsonb_set(jsonb_set(waypoints, '{1,elev}', '7408'::jsonb), '{1,elevFt}', '7408'::jsonb)
WHERE id = 'wa_ruby_mountain_south_ridge' AND waypoints->1->>'elev' = '7426';

-- verify
--   expect: areas row and both routes' summit waypoints all read 7408
select id, elevation_ft from areas where id = 'wa_ruby_mountain';
select id, high_point_ft, waypoints->0 as wp0 from routes where id = 'wa_ruby_mountain_northwest_ridge';
select id, high_point_ft, waypoints->1 as wp1 from routes where id = 'wa_ruby_mountain_south_ridge';
