-- IC1/IC2 corrections (2026-12-02): published text that states something its page does not. Old value in every WHERE.
begin;

-- IC1 ut_lightning_bolt_cracks: The page says the double set runs to a number four Friend (a smaller cam than a #4 Camalot), and that a #4 Camalot can be useful.
update routes set detailed_rack = $q$Take a double set of cams from TCU or small Aliens up to a #4 Friend; a #4 Camalot can also be useful.$q$ where id = 'ut_lightning_bolt_cracks' and detailed_rack = $q$Take a double set of cams from TCU or small Aliens up to #4 Camalot.$q$;

-- IC2 ut_m_c_s_hammer: The page's '5-easy stemming' is a grade (5.easy), not a count of five moves.
update routes set overview = $q$Find it to the right of Man in Black, beyond an unknown finger-and-hand splitter. Easy stemming leads to a tips crack, then a splitter that goes from fists to hands to off-fingers, with the crux below the chains.$q$ where id = 'ut_m_c_s_hammer' and overview = $q$Find it to the right of Man in Black, beyond an unknown finger-and-hand splitter. Five easy stemming moves lead to a tips crack, then a splitter that goes from fists to hands to off-fingers, with the crux below the chains.$q$;

-- IC2 ut_big_jon: The page mentions anchors atop the first pitch but never a ring anchor.
update routes set detailed_rack = $q$First pitch: #6, #5, #3 and #1 Camalots plus a finger piece; second pitch: hand pieces, a #5 and a #4; third pitch: six 1.5-inch units, one 2-inch and three .5.$q$ where id = 'ut_big_jon' and detailed_rack = $q$First pitch: #6, #5, #3 and #1 Camalots plus a finger piece; second pitch: hand pieces, a #5 and a #4; third pitch: six 1.5-inch units, one 2-inch and three .5; a ring anchor sits atop the first pitch.$q$;

-- IC2 ut_desert_shield: The page says a couple of slings and a few quickdraws.
update routes set detailed_rack = $q$Three 1 in, six .75 in and four .5 in, plus one each of gold, red and green Camalot, and a couple of slings and a few quickdraws.$q$ where id = 'ut_desert_shield' and detailed_rack = $q$Three 1 in, six .75 in and four .5 in, plus one each of gold, red and green Camalot, and a few slings and quickdraws.$q$;

-- IC2 ut_torque_wrench: The page says a couple of smaller pieces, not a few.
update routes set detailed_rack = $q$As many hand-size pieces as possible, four to five #2 Friends, a couple of smaller, and slings or draws to manage rope drag.$q$ where id = 'ut_torque_wrench' and detailed_rack = $q$As many hand-size pieces as possible, four to five #2 Friends, a few smaller, and slings or draws to manage rope drag.$q$;

-- IC2 ut_fuel_injected_hardbody: The page says a couple of slightly larger pieces.
update routes set detailed_rack = $q$Bring tiny gear (00 TCU size) for the low section, a .75 Camalot, blue and yellow TCUs, and a couple of slightly larger pieces.$q$ where id = 'ut_fuel_injected_hardbody' and detailed_rack = $q$Bring tiny gear (00 TCU size) for the low section, a .75 Camalot, blue and yellow TCUs, and a few slightly larger pieces.$q$;

-- IC2 ut_second_choice: A metric conversion the page does not give.
update routes set overview = $q$It lies roughly 100 feet to the right of Critic's Choice. Off-fingers and thin hands work up an overhanging corner to a roof at the top.$q$ where id = 'ut_second_choice' and overview = $q$It lies roughly 100 feet (30 m) to the right of Critic's Choice. Off-fingers and thin hands work up an overhanging corner to a roof at the top.$q$;

-- IC2 ut_big_brother: A metric conversion the page does not give.
update routes set overview = $q$Find it 15 to 20 feet to the right of Electric. An offwidth-to-wide splitter on black rock has a small bulge a third of the way up; the cruxes are a slight flare low down and a pinch to #4 size higher.$q$ where id = 'ut_big_brother' and overview = $q$Find it 15 to 20 feet (5 to 6 m) to the right of Electric. An offwidth-to-wide splitter on black rock has a small bulge a third of the way up; the cruxes are a slight flare low down and a pinch to #4 size higher.$q$;

-- IC2 ut_digital_readout: A metric conversion the page does not give.
update routes set overview = $q$Just left of Cave Route. A finger crack whose last 15 ft is fingertips with few footholds, and that stretch is the crux.$q$ where id = 'ut_digital_readout' and overview = $q$Just left of Cave Route. A finger crack whose last 15 ft (5 m) is fingertips with few footholds, and that stretch is the crux.$q$;

commit;
