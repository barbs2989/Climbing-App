-- wa_abernathy_peak_south_ridge: stored grade "Class 2" contradicts the route's own watch_out
-- text ("The gendarme band on the upper south ridge involves real class 3 exposure, not just
-- a walk-up") and every external source found (SummitPost trip log, Lemke Climbs trip report
-- titled "Abernathy Peak - 8321' - South ridge class 3", describing "decent Class 3 scrambling
-- up and over and around a handful of easy gendarmes"). Elevation (8,321 ft) and approach detail
-- were independently confirmed correct and are unchanged.
UPDATE routes SET grade = 'Class 3', grade_num = 3 WHERE id = 'wa_abernathy_peak_south_ridge';
