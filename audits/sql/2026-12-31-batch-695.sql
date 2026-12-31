-- Batch 695 (Pass 10) -- Mount Fury East Peak (Mongo Ridge is West Peak; North Buttress;
-- Southeast Glaciers), Mount Fury West Peak (West Ridge / Northwest Route), Mount Goode
-- (Northeast Buttress), Mount Hardy (Southeast Slope), Mount Herman (Standard Scramble),
-- Mount Hinman (East Route, Hinman Glacier, Southeast Route).
-- Run `npm run check:sql -- fix.sql` against this file before applying, per
-- docs/codebase/hand-written-sql.md.

-- 1. wa_mount_fury_west_west_ridge stores high_point_ft 8322 (East Fury's resurveyed elevation),
-- but this route's own area_id is wa_mount_fury_west (West Peak) and its overview describes
-- reaching West Fury's summit via the 1958 Josendal/Muzzy/Sharpe/Spickard/Watson first ascent.
-- West Fury's own area row is 8303 ft, matching the 2022 theodolite survey (8,305 +/-10 ft) and
-- the other West Peak route on file, wa_mount_fury_east_mongo_ridge (already 8303). This route
-- was the only one on West Fury's summit still carrying East Fury's figure.
UPDATE routes
SET high_point_ft = 8303
WHERE id = 'wa_mount_fury_west_west_ridge'
  AND high_point_ft = 8322;
