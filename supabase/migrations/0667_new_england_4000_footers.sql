-- New England 4000-Footers: the summits the catalog does not hold, each with its standard walk-up route.
--
-- WHY (owner note, 2026-10: "fill in the rest of the peaks among the challenges and lists that we
-- do not have in our app"). The New England 4000-Footers (67 summits: 48 in New Hampshire, 14 in
-- Maine, 5 in Vermont) is a published list the app does not offer. A card must never advertise a
-- total the catalog cannot reach (PR #927), so the summits go in FIRST and the card follows in the
-- same PR. Same method as 0344 (Colorado Centennials and Adirondack 46).
--
-- ABSENCE WAS READ, NOT ASSUMED. Every roster name went through catalog_find_area (state-wide, by
-- name AND coordinate). Summits that exist (Washington, Adams, Madison, Lafayette, Moosilauke,
-- Flume, Owls Head, Old Speck, Bigelow West Peak, Camel's Hump, Killington, plus the six Maine
-- summits added earlier) are not touched. Seven list summits exist only as a cliff, summit crag
-- or summit area with no hiking route (Jefferson, Lincoln, Liberty, Bondcliff, Whiteface,
-- Osceola, Mansfield): they get their standard walk-up route, as 0344 did for the Adirondacks.
-- Three new summits sit 0.9-1.2 km from a cliff of the same name (Garfield Crag, Cannon,
-- Willey Slide): different places, READ in the lookup output, so they are inserted with 0216's
-- bypass for that statement only.
--
-- WHAT IS WRITTEN: the peak (name, parent range, list elevation, summit coordinate from
-- OpenStreetMap, agreeing with Wikipedia) and ONE walk-up route (the trail's name, our own
-- sentence, the trailhead). NOT distance or gain: the guide figures could not be read for most
-- of these and dist_km already holds two conventions. A wrong number on the planner is worse
-- than an empty field a climber can fill.
-- Re-runnable: every insert is ON CONFLICT DO NOTHING. path and route_count are set by triggers.
--
-- REPLAY: returns early on an empty database (a Supabase preview branch), as 0344 does.

do $replay$ begin
if not exists (select 1 from areas where id = 'new_hampshire') or not exists (select 1 from areas where id = 'me_katahdin') then
  raise notice '0667: catalog not loaded, nothing to add'; return;
end if;

insert into areas (id, name, parent_id, area_type, elevation_ft, lat, lng) values
  ('nh_mount_monroe', 'Mount Monroe', 'nh_wm_pinkham_presidentials', 'peak', 5384, 44.25506, -71.3215),
  ('nh_mount_eisenhower', 'Mount Eisenhower', 'nh_wm_crawford_notch', 'peak', 4780, 44.24069, -71.3504),
  ('nh_mount_pierce', 'Mount Pierce', 'nh_wm_crawford_notch', 'peak', 4310, 44.22685, -71.36571),
  ('nh_mount_jackson', 'Mount Jackson', 'nh_wm_crawford_notch', 'peak', 4052, 44.20318, -71.37546),
  ('nh_mount_isolation', 'Mount Isolation', 'nh_wm_pinkham_presidentials', 'peak', 4004, 44.21483, -71.30926),
  ('nh_carter_dome', 'Carter Dome', 'nh_wm_pinkham_presidentials', 'peak', 4832, 44.2674, -71.17912),
  ('nh_middle_carter_mountain', 'Middle Carter Mountain', 'nh_wm_pinkham_presidentials', 'peak', 4610, 44.30308, -71.16771),
  ('nh_south_carter_mountain', 'South Carter Mountain', 'nh_wm_pinkham_presidentials', 'peak', 4430, 44.28987, -71.17642),
  ('nh_wildcat_mountain', 'Wildcat Mountain', 'nh_wm_pinkham_presidentials', 'peak', 4422, 44.2592, -71.20161),
  ('nh_wildcat_d', 'Wildcat D', 'nh_wm_pinkham_presidentials', 'peak', 4062, 44.24941, -71.22359),
  ('nh_mount_moriah', 'Mount Moriah', 'nh_wm_pinkham_presidentials', 'peak', 4049, 44.34053, -71.13172),
  ('nh_mount_carrigain', 'Mount Carrigain', 'nh_wm_kancamagus_central', 'peak', 4700, 44.09362, -71.44681),
  ('nh_mount_passaconaway', 'Mount Passaconaway', 'nh_wm_kancamagus_central', 'peak', 4043, 43.95477, -71.3807),
  ('nh_north_tripyramid', 'North Tripyramid', 'nh_wm_kancamagus_central', 'peak', 4180, 43.97316, -71.44278),
  ('nh_middle_tripyramid', 'Middle Tripyramid', 'nh_wm_kancamagus_central', 'peak', 4140, 43.96457, -71.44007),
  ('nh_east_osceola', 'East Osceola', 'nh_wm_waterville_valley', 'peak', 4156, 44.0061, -71.52058),
  ('nh_mount_tecumseh', 'Mount Tecumseh', 'nh_wm_waterville_valley', 'peak', 4003, 43.96655, -71.55659),
  ('nh_mount_waumbek', 'Mount Waumbek', 'nh_great_north_woods_region', 'peak', 4006, 44.43263, -71.41751),
  ('nh_mount_cabot', 'Mount Cabot', 'nh_great_north_woods_region', 'peak', 4170, 44.50607, -71.41454),
  ('nh_galehead_mountain', 'Galehead Mountain', 'nh_wm_franconia_notch', 'peak', 4024, 44.18502, -71.57343),
  ('nh_south_twin_mountain', 'South Twin Mountain', 'nh_wm_zealand_valley', 'peak', 4902, 44.18756, -71.5548),
  ('nh_north_twin_mountain', 'North Twin Mountain', 'nh_wm_zealand_valley', 'peak', 4761, 44.20255, -71.55799),
  ('nh_mount_bond', 'Mount Bond', 'nh_wm_zealand_valley', 'peak', 4698, 44.15292, -71.53121),
  ('nh_west_bond', 'West Bond', 'nh_wm_zealand_valley', 'peak', 4540, 44.15476, -71.54363),
  ('nh_mount_zealand', 'Mount Zealand', 'nh_wm_zealand_valley', 'peak', 4260, 44.18002, -71.52158),
  ('nh_mount_hale', 'Mount Hale', 'nh_wm_zealand_valley', 'peak', 4054, 44.22173, -71.51202),
  ('nh_mount_field', 'Mount Field', 'nh_wm_crawford_notch', 'peak', 4340, 44.19619, -71.43317),
  ('nh_mount_hancock', 'Mount Hancock', 'nh_wm_kancamagus_central', 'peak', 4420, 44.08345, -71.4932),
  ('nh_south_hancock', 'South Hancock', 'nh_wm_kancamagus_central', 'peak', 4319, 44.07327, -71.48694),
  ('nh_north_kinsman_mountain', 'North Kinsman Mountain', 'nh_wm_franconia_notch', 'peak', 4293, 44.13335, -71.73681),
  ('nh_south_kinsman_mountain', 'South Kinsman Mountain', 'nh_wm_franconia_notch', 'peak', 4358, 44.12296, -71.73663),
  ('me_hamlin_peak', 'Hamlin Peak', 'me_katahdin', 'peak', 4756, 45.92419, -68.92758),
  ('me_south_crocker_mountain', 'South Crocker Mountain', 'me_a_western_mountains', 'peak', 4050, 45.03617, -70.37646),
  ('me_avery_peak', 'Avery Peak', 'me_a_western_mountains', 'peak', 4088, 45.14677, -70.2761),
  ('me_mount_abraham', 'Mount Abraham', 'me_a_western_mountains', 'peak', 4050, 44.97283, -70.32636),
  ('me_mount_redington', 'Mount Redington', 'me_a_western_mountains', 'peak', 4010, 45.02506, -70.3884),
  ('me_north_brother', 'North Brother', 'me_j_the_maine_highlands_inc_bsp_katahdin', 'peak', 4151, 45.95719, -68.9854),
  ('vt_mount_abraham', 'Mount Abraham', 'vt_1_northern_vermont', 'peak', 4006, 44.1204, -72.93619),
  ('vt_mount_ellen', 'Mount Ellen', 'vt_1_northern_vermont', 'peak', 4083, 44.16013, -72.92887)
on conflict (id) do nothing;

set local catalog.allow_duplicate = 'on';
insert into areas (id, name, parent_id, area_type, elevation_ft, lat, lng) values
  ('nh_mount_garfield', 'Mount Garfield', 'nh_wm_franconia_notch', 'peak', 4500, 44.18724, -71.61069),
  ('nh_mount_willey', 'Mount Willey', 'nh_wm_crawford_notch', 'peak', 4285, 44.18344, -71.42097),
  ('nh_cannon_mountain', 'Cannon Mountain', 'nh_wm_franconia_notch', 'peak', 4100, 44.15669, -71.69862)
on conflict (id) do nothing;
set local catalog.allow_duplicate = 'off';

insert into routes (id, area_id, name, discipline, description) values
  ('nh_mount_monroe_ammonoosuc_ravine_trail', 'nh_mount_monroe', 'Ammonoosuc Ravine Trail', 'walk-up', 'Climbs beside the Ammonoosuc River cascades to the Lakes of the Clouds hut, then follows the Crawford Path to the short spur up Monroe. Starts at the Cog Railway base road.'),
  ('nh_mount_eisenhower_edmands_path', 'nh_mount_eisenhower', 'Edmands Path', 'walk-up', 'A graded path through the woods to the Crawford Path, with a short loop over the bare summit dome. Starts at the Mount Clinton Road parking lot.'),
  ('nh_mount_pierce_crawford_path', 'nh_mount_pierce', 'Crawford Path', 'walk-up', 'The oldest maintained hiking path in the country, climbing steadily to a wooded summit with a lookout ledge. Starts at Route 302 near Crawford Notch.'),
  ('nh_mount_jackson_webster_jackson_trail', 'nh_mount_jackson', 'Webster-Jackson Trail', 'walk-up', 'Steep at first, with a ledge viewpoint on Webster Cliffs before the final scramble to Jackson. Starts at Route 302 in Crawford Notch.'),
  ('nh_mount_isolation_rocky_branch_trail_and_davis_path', 'nh_mount_isolation', 'Rocky Branch Trail and Davis Path', 'walk-up', 'A long walk with many stream crossings along the Rocky Branch, then the Davis Path and a short side path to the summit. Starts at Route 16 near Jackson.'),
  ('nh_carter_dome_nineteen_mile_brook_trail_and_carter_dome_trail', 'nh_carter_dome', 'Nineteen Mile Brook Trail and Carter Dome Trail', 'walk-up', 'Follows Nineteen Mile Brook to Carter Notch, then climbs the Carter Dome Trail to the wooded summit. Starts at Route 16 near Gorham.'),
  ('nh_middle_carter_mountain_imp_trail_and_carter_moriah_trail', 'nh_middle_carter_mountain', 'Imp Trail and Carter-Moriah Trail', 'walk-up', 'Climbs the Imp Trail to the Carter-Moriah ridge and follows the ridge to the summit. Starts at Route 16 near Gorham.'),
  ('nh_south_carter_mountain_imp_trail_and_carter_moriah_trail', 'nh_south_carter_mountain', 'Imp Trail and Carter-Moriah Trail', 'walk-up', 'Climbs the Imp Trail to the Carter-Moriah ridge, then follows the ridge a short way to the summit. Starts at Route 16 near Gorham.'),
  ('nh_wildcat_mountain_wildcat_ridge_trail', 'nh_wildcat_mountain', 'Wildcat Ridge Trail', 'walk-up', 'Steep climb up the Wildcat Ridge Trail across several rocky peaks; the highest is reached before the ridge drops to Carter Notch. Starts at Pinkham Notch.'),
  ('nh_wildcat_d_wildcat_ridge_trail', 'nh_wildcat_d', 'Wildcat Ridge Trail', 'walk-up', 'Reached on the Wildcat Ridge Trail beyond Wildcat Mountain; the summit is a small wooded top beside the ridge path. Starts at Pinkham Notch.'),
  ('nh_mount_moriah_carter_moriah_trail', 'nh_mount_moriah', 'Carter-Moriah Trail', 'walk-up', 'Climbs steadily on the Carter-Moriah Trail to open ledges and the summit. Starts at Route 2 near Gorham.'),
  ('nh_mount_carrigain_signal_ridge_trail', 'nh_mount_carrigain', 'Signal Ridge Trail', 'walk-up', 'Follows Carrigain Brook, then climbs a ridge to open ledges and a fire tower at the summit. Starts at Sawyer River Road.'),
  ('nh_mount_passaconaway_diceys_mill_trail', 'nh_mount_passaconaway', 'Dicey''s Mill Trail', 'walk-up', 'A steady climb through old forest to a wooded summit with a short side path to a view. Starts at Ferncroft, Wonalancet.'),
  ('nh_north_tripyramid_mount_tripyramid_trail', 'nh_north_tripyramid', 'Mount Tripyramid Trail', 'walk-up', 'Climbs the Mount Tripyramid Trail over the three peaks; North Tripyramid is the highest. Starts at Livermore Road, Waterville Valley.'),
  ('nh_middle_tripyramid_mount_tripyramid_trail', 'nh_middle_tripyramid', 'Mount Tripyramid Trail', 'walk-up', 'Reached on the Mount Tripyramid Trail along the ridge between the north and south peaks. Starts at Livermore Road, Waterville Valley.'),
  ('nh_east_osceola_mount_osceola_trail', 'nh_east_osceola', 'Mount Osceola Trail', 'walk-up', 'Follows the Mount Osceola Trail to the main summit, then the ridge path over a steep rock step to East Osceola. Starts at Tripoli Road.'),
  ('nh_mount_tecumseh_mount_tecumseh_trail', 'nh_mount_tecumseh', 'Mount Tecumseh Trail', 'walk-up', 'A steady, rooty climb from the ski area to a wooded summit. Starts at Waterville Valley.'),
  ('nh_mount_waumbek_starr_king_trail', 'nh_mount_waumbek', 'Starr King Trail', 'walk-up', 'A gradual climb past the Starr King lookout to a wooded summit. Starts at Route 115, Jefferson.'),
  ('nh_mount_cabot_bunnell_notch_trail_and_kilkenny_ridge_trail', 'nh_mount_cabot', 'Bunnell Notch Trail and Kilkenny Ridge Trail', 'walk-up', 'Follows the Bunnell Notch Trail to the Kilkenny Ridge, which leads to the wooded summit. Starts at Berlin.'),
  ('nh_mount_garfield_garfield_trail', 'nh_mount_garfield', 'Garfield Trail', 'walk-up', 'A steady climb to the Garfield Ridge Trail and a short last stretch to a rocky summit with a former fire tower site. Starts at Haystack Road, Franconia.'),
  ('nh_galehead_mountain_gale_river_trail_and_frost_trail', 'nh_galehead_mountain', 'Gale River Trail and Frost Trail', 'walk-up', 'Follows the Gale River to Garfield Ridge, then the Frost Trail to the summit. Starts at Gale River Road.'),
  ('nh_south_twin_mountain_gale_river_trail_and_twinway', 'nh_south_twin_mountain', 'Gale River Trail and Twinway', 'walk-up', 'Climbs along the Gale River and Garfield Ridge to the Twinway, which leads to the open summit. Starts at Gale River Road.'),
  ('nh_north_twin_mountain_north_twin_trail', 'nh_north_twin_mountain', 'North Twin Trail', 'walk-up', 'A long walk beside the Little River, then a steep climb to a wooded summit with a view spur. Starts at Haystack Road, Bethlehem.'),
  ('nh_mount_bond_lincoln_woods_trail_and_bondcliff_trail', 'nh_mount_bond', 'Lincoln Woods Trail and Bondcliff Trail', 'walk-up', 'A long approach through the Pemigewasset Wilderness, then a spur to the summit. Starts at Lincoln Woods, Kancamagus Highway.'),
  ('nh_west_bond_lincoln_woods_trail_and_west_bond_spur', 'nh_west_bond', 'Lincoln Woods Trail and West Bond Spur', 'walk-up', 'The same long approach as Bond, then a short side path to a rocky summit. Starts at Lincoln Woods, Kancamagus Highway.'),
  ('nh_mount_zealand_zealand_trail_and_twinway', 'nh_mount_zealand', 'Zealand Trail and Twinway', 'walk-up', 'A flat walk to Zealand Falls, then a steady climb on the Twinway to a short spur to the summit. Starts at Zealand Road.'),
  ('nh_mount_hale_hale_brook_trail', 'nh_mount_hale', 'Hale Brook Trail', 'walk-up', 'A steady climb on the Hale Brook Trail to a wooded summit. Starts at Zealand Road.'),
  ('nh_mount_field_a_z_trail_and_willey_range_trail', 'nh_mount_field', 'A-Z Trail and Willey Range Trail', 'walk-up', 'Climbs the A-Z Trail to a ridge that leads along the Willey Range Trail to the summit. Starts at Route 302 in Crawford Notch.'),
  ('nh_mount_willey_a_z_trail_and_willey_range_trail', 'nh_mount_willey', 'A-Z Trail and Willey Range Trail', 'walk-up', 'Climbs the A-Z Trail to a ridge that leads along the Willey Range Trail to the summit. Starts at Route 302 in Crawford Notch.'),
  ('nh_mount_hancock_cedar_brook_trail_and_hancock_loop_trail', 'nh_mount_hancock', 'Cedar Brook Trail and Hancock Loop Trail', 'walk-up', 'Climbs the Hancock Loop Trail to the north peak, which is the higher of the pair. Starts at Kancamagus Highway.'),
  ('nh_south_hancock_cedar_brook_trail_and_hancock_loop_trail', 'nh_south_hancock', 'Cedar Brook Trail and Hancock Loop Trail', 'walk-up', 'Reached on the Hancock Loop Trail, on the ridge south of the north peak. Starts at Kancamagus Highway.'),
  ('nh_north_kinsman_mountain_fishin_jimmy_trail_and_kinsman_ridge_trail', 'nh_north_kinsman_mountain', 'Fishin'' Jimmy Trail and Kinsman Ridge Trail', 'walk-up', 'Climbs past Lonesome Lake to the Kinsman Ridge Trail, which leads over the two summits. Starts at Lafayette Place, Franconia Notch.'),
  ('nh_south_kinsman_mountain_fishin_jimmy_trail_and_kinsman_ridge_trail', 'nh_south_kinsman_mountain', 'Fishin'' Jimmy Trail and Kinsman Ridge Trail', 'walk-up', 'Climbs past Lonesome Lake to the Kinsman Ridge Trail, which leads over the two summits. Starts at Lafayette Place, Franconia Notch.'),
  ('nh_cannon_mountain_hi_cannon_trail', 'nh_cannon_mountain', 'Hi-Cannon Trail', 'walk-up', 'A steep climb on the Hi-Cannon Trail to the summit and its observation tower. Starts at Franconia Notch.'),
  ('me_hamlin_peak_hamlin_ridge_trail', 'me_hamlin_peak', 'Hamlin Ridge Trail', 'walk-up', 'Climbs the Hamlin Ridge Trail above Chimney Pond to the Hamlin summit on Katahdin''s northern ridge. Starts at Roaring Brook Campground, Baxter State Park.'),
  ('me_south_crocker_mountain_appalachian_trail_from_route_27', 'me_south_crocker_mountain', 'Appalachian Trail from Route 27', 'walk-up', 'A steady climb on the Appalachian Trail, which passes over South Crocker on the way to Crocker. Starts at Route 27, Carrabassett Valley.'),
  ('me_avery_peak_fire_wardens_trail', 'me_avery_peak', 'Fire Warden''s Trail', 'walk-up', 'Climbs the Fire Warden''s Trail to the Appalachian Trail and the east summit of the Bigelow range. Starts at Stratton Brook Pond Road.'),
  ('me_mount_abraham_mount_abraham_trail', 'me_mount_abraham', 'Mount Abraham Trail', 'walk-up', 'Climbs a marked trail to an open alpine summit. Starts at Route 142, Kingfield.'),
  ('me_mount_redington_logging_road_route', 'me_mount_redington', 'Logging-road route', 'walk-up', 'No maintained trail reaches the summit; parties follow old logging roads and a snowmobile track. Starts at Caribou Valley Road.'),
  ('me_north_brother_marston_trail', 'me_north_brother', 'Marston Trail', 'walk-up', 'Climbs the Marston Trail along the Marston ridge to the summit. Starts at Slide Dam, Baxter State Park.'),
  ('vt_mount_abraham_battell_trail', 'vt_mount_abraham', 'Battell Trail', 'walk-up', 'Climbs the Battell Trail to the Long Trail and an open alpine summit. Starts at Lincoln Gap.'),
  ('vt_mount_ellen_long_trail_from_appalachian_gap', 'vt_mount_ellen', 'Long Trail from Appalachian Gap', 'walk-up', 'Follows the Long Trail north from the gap to the summit of Mount Ellen. Starts at Appalachian Gap.'),
  ('nh_9_mt_tom_a_z_trail_and_mount_tom_spur', 'nh_9_mt_tom', 'A-Z Trail and Mount Tom Spur', 'walk-up', 'Follows the A-Z Trail to the Mount Tom Spur, which ends at a wooded summit. Starts at Route 302 in Crawford Notch.'),
  ('nh_13_mt_jefferson_castle_ravine_flatirons_summit_caps_ridge_trail', 'nh_13_mt_jefferson_castle_ravine_flatirons_summit', 'Caps Ridge Trail', 'walk-up', 'The shortest approach, climbing over the rocky caps of the ridge to the summit cone. Starts at Jefferson Notch Road.'),
  ('nh_mt_lincoln_falling_waters_trail', 'nh_mt_lincoln', 'Falling Waters Trail', 'walk-up', 'Climbs past a series of waterfalls to Franconia Ridge, then follows the ridge to Lincoln. Starts at Lafayette Place, Franconia Notch.'),
  ('nh_mt_liberty_franconia_notch_liberty_spring_trail', 'nh_mt_liberty_franconia_notch', 'Liberty Spring Trail', 'walk-up', 'Climbs to Liberty Spring and the Franconia Ridge Trail, with a short last stretch to the summit. Starts at Lafayette Place, Franconia Notch.'),
  ('nh_bondcliff_lincoln_woods_trail_and_bondcliff_trail', 'nh_bondcliff', 'Lincoln Woods Trail and Bondcliff Trail', 'walk-up', 'A long approach through the Pemigewasset Wilderness to an open, exposed summit ridge. Starts at Lincoln Woods, Kancamagus Highway.'),
  ('nh_whiteface_mountain_blueberry_ledge_trail', 'nh_whiteface_mountain', 'Blueberry Ledge Trail', 'walk-up', 'Climbs the Blueberry Ledge Trail over open ledges to the Rollins Trail and the summit. Starts at Ferncroft, Wonalancet.'),
  ('nh_mount_osceola_summit_mount_osceola_trail', 'nh_mount_osceola_summit', 'Mount Osceola Trail', 'walk-up', 'A steady climb on the Mount Osceola Trail to an open summit with a view. Starts at Tripoli Road.'),
  ('vt_mansfield_the_chin_sunset_ridge_trail', 'vt_mansfield_the_chin', 'Sunset Ridge Trail', 'walk-up', 'Climbs the Sunset Ridge Trail to the open ridge, then the Long Trail across the alpine summit to the Chin. Starts at Underhill.')
on conflict (id) do nothing;

end $replay$;
