-- wa_american_border_peak_northeast_face: fa was null. SummitPost's American Border Peak
-- page credits the Northeast Face's first ascent to Dwight Baker, Fred Beckey and John Dudra
-- on Sept 21, 1952, citing contemporary accounts (Mountaineer 1952; A.A.J. 1953) -- the row's
-- own waypoints/overview (glacier approach, ~45-degree snow gully, mixed class 3-4 to the
-- summit) match that page's route description.
UPDATE routes SET fa = 'Dwight Baker, Fred Beckey, John Dudra — Sept 21, 1952' WHERE id = 'wa_american_border_peak_northeast_face';

-- wa_amphitheater_mountain_finger_of_fatwa: fa gave 2012, but two independent sources --
-- the route's own OpenBeta/guide listing and an independent 2018 cascadeclimbers.com trip
-- report -- agree the Scott Bennett / Blake Herrington first ascent was in 2011, not 2012.
UPDATE routes SET fa = 'Scott Bennett and Blake Herrington, 2011' WHERE id = 'wa_amphitheater_mountain_finger_of_fatwa';
