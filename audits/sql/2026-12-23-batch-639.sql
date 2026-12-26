-- Batch 639, pass 9. Two confirmed fixes, both self-contradictions caught against
-- the row's own other fields rather than a guessed external figure.

-- wa_vasiliki_ridge_standard (Standard Route, Ares Tower): high_point_ft is 8190,
-- but the route's own `corrections` field says "the more precise 8,203 ft figure
-- is used here as highPointFt" -- it wasn't. The row's own "Ares Tower summit"
-- waypoint already carries elev=8203, and the parent area (wa_vasiliki_ridge)
-- already carries elevation_ft=8203. Only the top-level high_point_ft column was
-- never updated to match its own documented decision. Corroborated externally:
-- a 2025 GPS/LiDAR survey on countryhighpoints.com gives 8,202.8 ft +/-0.1 ft.
update routes set high_point_ft = 8203
where id = 'wa_vasiliki_ridge_standard' and high_point_ft = 8190;

-- wa_vesper_peak_north_face: high_point_ft is null, but the route's own itinerary
-- names "the 6,214 ft summit" twice (day note and schedule), and the parent area
-- (wa_vesper_peak) already carries elevation_ft=6214. Filled from the row's own
-- verified internal data, not external guesswork -- same pattern as the batch-6
-- Kimchi Suicide Volcano grade fill.
update routes set high_point_ft = 6214
where id = 'wa_vesper_peak_north_face' and high_point_ft is null;
