-- wa_the_scoop_2 (The Scoop, Colchuck Balanced Rock): both `fa` and `overview`
-- state the first ascent by Matt Clifton, Evan Cabodi and Stewart Matthiesen
-- happened "August 9, 2010". A contemporaneous Cascade Climbers trip report
-- from one of the first ascensionists is titled "TR: Colchuck Balanced Rock -
-- The Scoop III 5.11c (FA) 8/9/2009" and multiple other climbing references
-- (OpenBeta's FA record, secondary summaries of the route's history) agree the
-- climb was August 9, 2009, not 2010 -- the climbers and the month/day are
-- correct, only the year is off by one. Correcting both fields to 2009.
UPDATE routes SET fa = 'Matt Clifton, Evan Cabodi and Stewart Matthiesen — cleaned in June and freed on an August ascent (first ascent August 9, 2009)' WHERE id = 'wa_the_scoop_2';
UPDATE routes SET overview = 'The Scoop follows a striking line of finger-and-hand cracks up to 1,000 ft to the right of the West Face and the Tempest, named for its crux pitch, which resembles a giant ice-cream scoop. Established by Matt Clifton, Evan Cabodi, and Stewart Matthiesen on August 9, 2009, after significant lichen-cleaning. Many regard it as among the finest 5.11 hand-and-finger cracks in the Pacific Northwest, and a bypass exists via a 5.10+ hand crack ("Nectar") to the right for parties wanting to skip the 5.11c crux.' WHERE id = 'wa_the_scoop_2';
