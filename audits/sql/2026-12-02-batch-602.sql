-- wa_mount_fury_east_direct_east_ridge, wa_mount_fury_east_southeast_glaciers:
-- both stored high_point_ft 8356, the East Fury figure from a 2022 theodolite
-- survey (cited on Wikipedia/SummitPost mirrors) that the surveyor himself later
-- superseded: a 2024 GPS resurvey (countryhighpoints.com) found the 2022 absolute
-- height was off because its reference point (Luna Peak) was assumed at the wrong
-- elevation, and put East Fury's rock summit at 8321.5 ft NGVD29 -- independently
-- corroborated by listsofjohn.com's LiDAR figure of 8325 ft. That matches this
-- DB's own areas.elevation_ft for wa_mount_fury_east (8322) and its third route,
-- wa_mount_fury_east_north_buttress (already 8322, not touched here). Correcting
-- the two outlier routes to the catalog's own, better-sourced figure.
UPDATE routes SET high_point_ft = 8322 WHERE id = 'wa_mount_fury_east_direct_east_ridge';
UPDATE routes SET high_point_ft = 8322 WHERE id = 'wa_mount_fury_east_southeast_glaciers';

-- wa_mount_fury_west_west_ridge stored high_point_ft 8322 -- the East Fury figure
-- above, not West Fury's. Its sibling route on the same area (mongo_ridge) and
-- the area row itself (wa_mount_fury_west) both already agree on 8303, matching
-- the 2022 theodolite survey's West Fury figure (8305 +/- 10 ft, the only figure
-- found for West Fury specifically -- no later resurvey of West Fury turned up to
-- contradict it). Correcting the one outlier route to match.
UPDATE routes SET high_point_ft = 8303 WHERE id = 'wa_mount_fury_west_west_ridge';
