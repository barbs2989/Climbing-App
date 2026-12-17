-- wa_the_monk_le_gibet / wa_the_monk_odine / wa_the_monk_scabo /
-- wa_the_monk_west_cracks_left_crack / wa_the_monk_west_cracks_right_crack:
-- high_point_ft was stored as 8606 ft on all five routes on "The Monk" (South
-- Face of a satellite tower beside Cathedral Peak, Pasayten Wilderness). 8606 ft
-- is Cathedral Peak's own summit elevation (Wikipedia 8,606 ft NAVD88;
-- Mountaineers.org 8,601 ft) -- not The Monk's. ListsOfJohn lists "The Monk" as
-- a separate, independent summit (its own saddle/prominence entry, parent
-- Cathedral Peak, isolation 0.10 mi) at 8,009 ft LiDAR / 8,020 ft map. The
-- routes' own overview text consistently places them on "The Monk's South
-- Face", not on Cathedral itself, so the high point belongs to The Monk, not
-- its larger neighbor. Correcting to the map figure (8,020 ft); LiDAR gives
-- 8,009 ft, an 11 ft difference not worth resolving further.
UPDATE routes SET high_point_ft = 8020 WHERE id = 'wa_the_monk_le_gibet';
UPDATE routes SET high_point_ft = 8020 WHERE id = 'wa_the_monk_odine';
UPDATE routes SET high_point_ft = 8020 WHERE id = 'wa_the_monk_scabo';
UPDATE routes SET high_point_ft = 8020 WHERE id = 'wa_the_monk_west_cracks_left_crack';
UPDATE routes SET high_point_ft = 8020 WHERE id = 'wa_the_monk_west_cracks_right_crack';
