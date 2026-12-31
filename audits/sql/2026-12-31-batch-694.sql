-- Batch 694 (Pass 10) -- Mount Despair (East Route/Standard, Northeast Buttress), Mount Dickerman
-- (Dickerman Trail), Mount Ellinor (Southeast Chute), Mount Fairchild (Standard Route), Mount
-- Fernow (Southeast Face / Leroy Basin), Mount Ferry (South Slopes), Mount Formidable (South Face
-- / Southeast Ledges), Mount Fricaba (Standard Scramble), Mount Fury East Peak (Direct East
-- Ridge).
-- Run `npm run check:sql -- fix.sql` against this file before applying, per
-- docs/codebase/hand-written-sql.md.

-- 1 & 2. wa_mount_fury_east_direct_east_ridge, wa_mount_fury_east_southeast_glaciers: both store
-- high_point_ft 8356 for East Fury's summit, an older (2022) theodolite figure (+/-8 ft) that is
-- superseded by Eric Gilbertson's October 2024 resurvey, 8321.5 +/-0.1 ft NGVD29 -- a far tighter
-- figure that matches the peak's own area row (wa_mount_fury_east.elevation_ft = 8322) and two
-- sibling routes on the same summit (wa_mount_fury_east_north_buttress, wa_mount_fury_west_west_ridge,
-- wa_ridge_traverse_from_east_fury -- all already 8322). These two routes are the only holdouts.
UPDATE routes
SET high_point_ft = 8322
WHERE id IN ('wa_mount_fury_east_direct_east_ridge', 'wa_mount_fury_east_southeast_glaciers')
  AND high_point_ft = 8356;
