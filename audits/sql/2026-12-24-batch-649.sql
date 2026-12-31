-- wa_poster_peak (area row): elevation_ft was NULL, though the area's own route
-- wa_blue_s_buttress already stores high_point_ft = 7565 for the same summit, and that
-- figure is independently confirmed by the American Alpine Club's 2003 Climbs &
-- Expeditions summary, which describes Poster Peak as "Point 7,565'" on the Washington
-- Pass USGS quad. Using coalesce so a concurrent write can only fill the blank.
UPDATE areas SET elevation_ft = coalesce(elevation_ft, 7565) WHERE id = 'wa_poster_peak';
