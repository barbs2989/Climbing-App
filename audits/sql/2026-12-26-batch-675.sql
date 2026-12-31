-- wa_guye_peak_improbable_traverse: stored length_m (366 m / ~1,200 ft) does not match any
-- source found. Mountain Project's route page (the authoritative route database for this
-- climb) gives 800 ft (242 m), 6 pitches, Grade III; an independent 2012 trip-report blog
-- corroborates the same ballpark at ~900 ft. Both sources agree the route is roughly 800-900 ft,
-- not the stored ~1,200 ft, so the stored figure is updated to Mountain Project's 242 m.
UPDATE routes SET length_m = 242 WHERE id = 'wa_guye_peak_improbable_traverse' AND length_m = 366;
