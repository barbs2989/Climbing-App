-- WA alpine audit, batch 630 (pass 9)

-- routes.wa_south_headwall (Mount Stuart, South Headwall): grade/rock_grade are stored as
-- 5.8 (grade_num 8), but this contradicts both the row's own watch_out text ("Sustained 5.7
-- climbing on south-facing vertical terrain") and the only outside source found -- Mountain
-- Project's route page (via its OpenBeta mirror, confirming FA Paul Myhre & Darrell Sorenson
-- 1966), which states the technical pitches are "never harder than 5.7," with two short 5.7
-- sections as the crux. No source supports 5.8.
UPDATE routes SET grade = '5.7', rock_grade = '5.7', grade_num = 7
WHERE id = 'wa_south_headwall' AND grade = '5.8';

-- verify
--   expect: grade/rock_grade '5.7', grade_num 7
select id, grade, rock_grade, grade_num from routes where id = 'wa_south_headwall';
