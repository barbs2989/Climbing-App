-- wa_whistler_mountain_north_ridge (Whistler Mountain, North Ridge): the route's own
-- `high_point_ft` was 7792, but the route's own "Whistler Mountain summit" waypoint
-- already carries elev: 7790, the parent area (wa_whistler_mountain_okanogan) already
-- carries elevation_ft: 7790, and Wikipedia's infobox independently agrees on 7790 ft.
-- Fixing the one column that disagreed with the route's own waypoint, its own parent
-- area, and the external source.
UPDATE routes SET high_point_ft = 7790 WHERE id = 'wa_whistler_mountain_north_ridge';
