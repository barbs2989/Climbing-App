-- Mount Triumph (wa_mount_triumph): area elevation_ft (7260) disagreed with its own route's
-- high_point_ft (7270, on wa_mount_triumph_northeast_ridge). SummitPost and Mountaineers.org
-- independently agree on 7,270 ft; Skyward Mountaineering gives 7,257 ft and Wikipedia's
-- infobox gives an ambiguous contour-based "7240+ ft" with no exact figure. The two
-- agreeing, more frequently cited sources support the route's already-stored 7270 over the
-- area's 7260, so correct the area row to match.
UPDATE areas SET elevation_ft = 7270 WHERE id = 'wa_mount_triumph';
