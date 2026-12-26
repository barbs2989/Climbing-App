-- Batch 612 (pass 9, 2026-12-09)
-- Routes: Mount Stuart (West Ridge); Mount Teneriffe (Kamikaze Trail, Standard Route);
-- Mount Terror (North Face/North Buttress, East Ridge [id southeast_face], Stoddard
-- Buttress, West Ridge); Mount Thomson (West Ridge).
--
-- Both fixes below are RE-SUBMISSIONS of previously-researched, previously-proposed
-- corrections that this run reconfirmed are still wrong on the live table -- the earlier
-- SQL files (batch 154, 2026-08-27; batch 527, 2026-11-12) were apparently never pasted
-- into the SQL Editor. Same pattern as batch 611's re-submitted Direct North Ridge
-- coordinate fix: the research holds, the live row just never got the earlier UPDATE.

-- wa_mount_terror_north_face / southeast_face / stoddard_buttress / west_ridge:
-- all four routes on Mount Terror still store an identical gain_ft of 6000, which batch
-- 154 already showed is physically impossible: every route's approach starts at the
-- shared Goodell Creek trailhead (600 ft, per each route's own approach_logistics/
-- waypoints) and tops out at the shared 8151 ft summit (high_point_ft on every row here,
-- and areas.wa_mount_terror.elevation_ft -- reconfirmed this run as an exact match for
-- Mount Terror's published USGS/Wikipedia elevation), a one-way net rise of 7551 ft that
-- 6000 ft cannot cover. This run independently reconfirmed the external corroboration:
-- a SummitPost comment on the West Ridge route states "18.2 miles round trip, 7600' total
-- gain" for this exact approach -- consistent with, and slightly above, the 7551 ft floor.
-- Re-submitting batch 154's fix unchanged: 7551 ft is the net-rise floor mechanically
-- derived from each row's own high_point_ft minus its own trailhead elevation, not an
-- invented number.
UPDATE routes
SET gain_ft = 7551
WHERE id = 'wa_mount_terror_north_face'
  AND gain_ft = 6000
  AND high_point_ft = 8151;

UPDATE routes
SET gain_ft = 7551
WHERE id = 'wa_mount_terror_southeast_face'
  AND gain_ft = 6000
  AND high_point_ft = 8151;

UPDATE routes
SET gain_ft = 7551
WHERE id = 'wa_mount_terror_stoddard_buttress'
  AND gain_ft = 6000
  AND high_point_ft = 8151;

UPDATE routes
SET gain_ft = 7551
WHERE id = 'wa_mount_terror_west_ridge'
  AND gain_ft = 6000
  AND high_point_ft = 8151;

-- wa_mount_terror_west_ridge: grade/rock_grade still store "5.6" (grade_num 6), but this
-- is the standard, easiest way up Mount Terror. Batch 527 already found four independent
-- sources call it far easier (SummitPost "Class 5.0"/the standard route; FastestKnownTime
-- "low fifth class"; Steph Abegg's and a 2006 Sverdina trip report both describing mostly
-- Class 3/4th-class scrambling with one 5th-class step). No source supports 5.6. The row
-- is unchanged from batch 527's description, so re-submitting that fix unchanged: grade/
-- rock_grade to "5.0", grade_num to 0 (matching lib/grade.js's YDS parsing of "5.0").
UPDATE routes
SET grade = '5.0', rock_grade = '5.0', grade_num = 0
WHERE id = 'wa_mount_terror_west_ridge' AND grade = '5.6' AND rock_grade = '5.6' AND grade_num = 6;
