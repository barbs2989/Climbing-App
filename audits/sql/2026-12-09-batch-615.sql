-- WA alpine route audit -- batch 615 (pass 9)
-- Routes: wa_north_early_winter_spire_twitch_of_the_death_nerve,
-- wa_north_early_winter_spire_vulcan_death_grip, wa_north_face_3, wa_north_face_left_buttress,
-- wa_north_face_var_right_directisimo, wa_north_gardner_mountain_nw_couloir,
-- wa_north_peak_north_ridge, wa_north_peak_southeast_buttress
-- All values below were re-read from the live DB immediately before this file was written;
-- each UPDATE carries a guard on the current value so it cannot silently no-op if another
-- session has already touched the same field.
-- No DELETE/DROP/TRUNCATE/ALTER anywhere in this file.

-- wa_north_face_var_right_directisimo (Concord Tower, "North Face Var. Right (Directisimo)"):
-- high_point_ft is stored as 7560, but this same row's own "Concord Tower Summit" waypoint
-- already stores elev 7611 for the identical point -- the row's own corrections field
-- misdescribes that waypoint as reading 7560, which it does not. 7611 also matches the
-- areas.wa_concord_tower row (elevation_ft 7611) and Peakbagger's LiDAR-based summit figure
-- (7,610.6 ft) at the exact coordinates this route's waypoint and the areas row both use
-- (48.514505, -120.658265). The 7560 figure is an older Mountain Project/SummitPost listing;
-- three independent, mutually-agreeing figures (this row's own waypoint, the parent area row,
-- and the LiDAR survey) outweigh it. Restoring 7611 and correcting the stale corrections note.
update routes set
  high_point_ft = 7611
where id = 'wa_north_face_var_right_directisimo'
  and high_point_ft = 7560;

update routes set
  corrections = 'Found solid beta for the standard North Face route but no gear list specific to the ''Var. Right (Directisimo)'' variant; rack inferred from sibling Concord Tower routes at similar grade. A 2026-07-31 edit had set high_point_ft to 7560 on the mistaken claim that this route''s own summit waypoint already read 7560 -- it does not: the waypoint has always stored 7611, matching Peakbagger''s LiDAR-surveyed summit figure and the parent area row (areas.wa_concord_tower.elevation_ft). 7560 is an older Mountain Project/SummitPost listing. Restored high_point_ft to 7611 (2026-12-09) to agree with the route''s own waypoint and the area row.'
where id = 'wa_north_face_var_right_directisimo'
  and corrections = 'Found solid beta for the standard North Face route but no gear list specific to the ''Var. Right (Directisimo)'' variant; rack inferred from sibling Concord Tower routes at similar grade. Also corrected high_point_ft from 7569 to 7560 (2026-07-31): the value contradicted this same routes own summit waypoint (stored at 7560) and external sources, which consistently give Concord Tower a 7,560 ft summit.';

-- verify
select id, high_point_ft, waypoints->1->>'elev' as summit_waypoint_elev from routes where id = 'wa_north_face_var_right_directisimo';
select id, corrections from routes where id = 'wa_north_face_var_right_directisimo';
