-- wa_amphitheater_mountain_west_route: gain_ft was 3000, but this contradicts the route's
-- own itinerary (day-1 gainFt=4800 for the identical Andrews Creek approach to Upper
-- Cathedral Lake), the sibling route Pilgrimage to Mecca (same approach, gain_ft=4800), and
-- SummitPost's published ~4,800 ft gain for that approach.
UPDATE routes SET gain_ft = 4800 WHERE id = 'wa_amphitheater_mountain_west_route';

-- wa_amphitheater_mountain_west_route: partner_requirements.fitnessSpec.hiking repeated the
-- same wrong 3,000 ft figure for the same approach; corrected alongside gain_ft.
UPDATE routes SET partner_requirements = jsonb_set(partner_requirements, '{fitnessSpec,hiking}', '"About 4,800 ft of gain; the approach to Upper Cathedral Lake takes roughly 7 hours at a loaded pace."') WHERE id = 'wa_amphitheater_mountain_west_route';

-- wa_andersons_thumb_standard: rock said 'siltstone', but the row's own overview, beta,
-- approach, descent_text and approach_variants text all independently say 'sandstone' (six
-- separate mentions) -- an internal self-contradiction, not an external-source dispute.
UPDATE routes SET rock = 'sandstone' WHERE id = 'wa_andersons_thumb_standard';

-- wa_argonaut_peak_east_ridge: high_point_ft and the summit waypoint both gave 8453 ft, but
-- the sibling route on the same peak (wa_argonaut_peak_northeast_couloir) and the parent
-- area row both use 8457 ft for the identical summit coordinate; Wikipedia's infobox (NAVD88)
-- also gives 8,457 ft, with the older 8,453 ft figure only surviving in its body text.
UPDATE routes SET high_point_ft = 8457, waypoints = jsonb_set(jsonb_set(waypoints, '{3,elev}', '8457'), '{3,elevFt}', '8457') WHERE id = 'wa_argonaut_peak_east_ridge';

-- wa_around_the_cave_we_go: high_point_ft gave 7569 ft, contradicting this same route's own
-- 'Concord Tower summit' waypoint (elev/elevFt 7611) and the parent area's stored elevation
-- (also 7611). This only resolves the route's internal self-contradiction -- Mountain
-- Project separately lists Concord Tower at ~7,560 ft, an external disagreement left
-- unresolved (see audit log).
UPDATE routes SET high_point_ft = 7611 WHERE id = 'wa_around_the_cave_we_go';
