-- wa_boston_peak_southeast_face: `fa` column was NULL even though the route's own
-- `overview` text confidently states the first ascent ("First climbed in 1938 by Calder
-- Bressler, Ray Clough, Bill Cox, and Tom Myers") and this is this route's standard line.
-- Confirmed via Wikipedia's Boston Peak article, which credits the same four climbers and
-- year. Using coalesce so a concurrent write can only fill the blank.
UPDATE routes SET fa = coalesce(fa, 'Calder Bressler, Ray Clough, Bill Cox, and Tom Myers, 1938')
WHERE id = 'wa_boston_peak_southeast_face';
