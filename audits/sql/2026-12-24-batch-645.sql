-- wa_bacon_peak (area row): elevation_ft gave 7067 ft, which no external source matches.
-- The route under this area (wa_bacon_peak_diobsud) already stores high_point_ft = 7070,
-- which agrees with Wikipedia's NAVD88 figure (7,070 ft) and ListsOfJohn's LiDAR figure
-- (~7,069 ft); SummitPost's older 7,061 ft map-based figure is the outlier here. Updating
-- the area row to match its own route's summit value and the two independent sources.
UPDATE areas SET elevation_ft = 7070 WHERE id = 'wa_bacon_peak';
