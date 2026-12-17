-- Indian Creek batch IC5 (2026-11-24): writes enrich:apply cannot make. Old value in every WHERE.
begin;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_nuclear_waste' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_nuclear_waste' and pitches = 0;

-- length empty. Page type line "Trad, 100 ft (30 m)". Single source; locked-1src after apply.
update routes set length_m = 30 where id = 'ut_nuclear_waste' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_numbing_the_tip_aka_unknown_28' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 69 ft (21 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_numbing_the_tip_aka_unknown_28' and pitches = 0;

-- length empty. Page type line "Trad, 69 ft (21 m)". Single source; locked-1src after apply.
update routes set length_m = 21 where id = 'ut_numbing_the_tip_aka_unknown_28' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring .3 to 1. The route shares an anchor with #27, though one climber built their own 2-bolt anchor about 20 ft higher, below the big roof.$q$ where id = 'ut_numbing_the_tip_aka_unknown_28' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_old_crusty_silver_fox' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$#2 to #6; two bolts at the anchor.$q$ where id = 'ut_old_crusty_silver_fox' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_our_piece_of_real_estate' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$A 60 m rope works, but the lowered climber must stop atop the initial low section.$q$ where id = 'ut_our_piece_of_real_estate' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_out_on_a_whim' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 115 ft (35 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_out_on_a_whim' and pitches = 0;

-- length empty. Page type line "Trad, 115 ft (35 m)". Single source; locked-1src after apply.
update routes set length_m = 35 where id = 'ut_out_on_a_whim' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_owl_crack' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 80 ft (24 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_owl_crack' and pitches = 0;

-- length empty. Page type line "Trad, 80 ft (24 m)". Single source; locked-1src after apply.
update routes set length_m = 24 where id = 'ut_owl_crack' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_painted_pony' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 140 ft (42 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_painted_pony' and pitches = 0;

-- length empty. Page type line "Trad, 140 ft (42 m)". Single source; locked-1src after apply.
update routes set length_m = 42 where id = 'ut_painted_pony' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_petrelli_motors' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 60 ft (18 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_petrelli_motors' and pitches = 0;

-- length empty. Page type line "Trad, 60 ft (18 m)". Single source; locked-1src after apply.
update routes set length_m = 18 where id = 'ut_petrelli_motors' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_pigs_in_space' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 120 ft (36 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_pigs_in_space' and pitches = 0;

-- length empty. Page type line "Trad, 120 ft (36 m)". Single source; locked-1src after apply.
update routes set length_m = 36 where id = 'ut_pigs_in_space' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring Camalots from green to gold, plus a #3 Camalot if you want it for the wide pod high up.$q$ where id = 'ut_pigs_in_space' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_pit_bull_terror' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 120 ft (36 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_pit_bull_terror' and pitches = 0;

-- length empty. Page type line "Trad, 120 ft (36 m)". Single source; locked-1src after apply.
update routes set length_m = 36 where id = 'ut_pit_bull_terror' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring alien yellow to green Camalot, 3-4 each of thin to wide hands, and a #4; 2 ropes are needed to get down, though a single 70 m might work.$q$ where id = 'ut_pit_bull_terror' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_polarizer' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_polarizer' and pitches = 0;

-- length empty. Page type line "Trad, 100 ft (30 m)". Single source; locked-1src after apply.
update routes set length_m = 30 where id = 'ut_polarizer' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Mostly #2 and #3 Camalots plus a few big pieces; a fuller set is 2x#1, 2x#2, 4x#3 and 4x#4 plus a few odd pieces for the start. A 70 m rope got down fine, while a 60 m barely reaches.$q$ where id = 'ut_polarizer' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_pop_up' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$.2 to .75; chains at the top.$q$ where id = 'ut_pop_up' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_powders_of_persuasion' and access is null;

-- length empty. Page type line "Trad, 350 ft (106 m), 4 pitches, Grade III". Single source; locked-1src after apply.
update routes set length_m = 106 where id = 'ut_powders_of_persuasion' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_power_paws' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 50 ft (15 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_power_paws' and pitches = 0;

-- length empty. Page type line "Trad, 50 ft (15 m)". Single source; locked-1src after apply.
update routes set length_m = 15 where id = 'ut_power_paws' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Friends from .75 to 2.5.$q$ where id = 'ut_power_paws' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_power_play' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 50 ft (15 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_power_play' and pitches = 0;

-- length empty. Page type line "Trad, 50 ft (15 m)". Single source; locked-1src after apply.
update routes set length_m = 15 where id = 'ut_power_play' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_princess_buttercup' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 70 ft (21 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_princess_buttercup' and pitches = 0;

-- length empty. Page type line "Trad, 70 ft (21 m)". Single source; locked-1src after apply.
update routes set length_m = 21 where id = 'ut_princess_buttercup' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_pringles_2' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring several of each size, from tiny pieces up to hands.$q$ where id = 'ut_pringles_2' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_public_offender' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 130 ft (39 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_public_offender' and pitches = 0;

-- length empty. Page type line "Trad, 130 ft (39 m)". Single source; locked-1src after apply.
update routes set length_m = 39 where id = 'ut_public_offender' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_public_service_wall_heckle_me' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$.75 to 4.$q$ where id = 'ut_public_service_wall_heckle_me' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_pussy_cat' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 90 ft (27 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_pussy_cat' and pitches = 0;

-- length empty. Page type line "Trad, 90 ft (27 m)". Single source; locked-1src after apply.
update routes set length_m = 27 where id = 'ut_pussy_cat' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Thin fingers low, fingers in the middle, and thin hands to hands up top; a 60 m rope gets you down.$q$ where id = 'ut_pussy_cat' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_pussy_galore' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 95 ft (29 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_pussy_galore' and pitches = 0;

-- length empty. Page type line "Trad, 95 ft (29 m)". Single source; locked-1src after apply.
update routes set length_m = 29 where id = 'ut_pussy_galore' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_ravin_daves_previously_called_your_mama' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_ravin_daves_previously_called_your_mama' and pitches = 0;

-- length empty. Page type line "Trad, 100 ft (30 m)". Single source; locked-1src after apply.
update routes set length_m = 30 where id = 'ut_ravin_daves_previously_called_your_mama' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring mostly green to blue Camalots, heavy on red and gold, and possibly a few smaller pieces.$q$ where id = 'ut_ravin_daves_previously_called_your_mama' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_red_lock_in_suburbia' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 45 ft (14 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_red_lock_in_suburbia' and pitches = 0;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_repo_man' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 80 ft (24 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_repo_man' and pitches = 0;

-- length empty. Page type line "Trad, 80 ft (24 m)". Single source; locked-1src after apply.
update routes set length_m = 24 where id = 'ut_repo_man' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_right_arm' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 150 ft (45 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_right_arm' and pitches = 0;

-- length empty. Page type line "Trad, 150 ft (45 m)". Single source; locked-1src after apply.
update routes set length_m = 45 where id = 'ut_right_arm' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Suggested rack: 2x4.0, 3x3.5, 4x3.0, 7x2.5, 3x2.0, 2x1.5, 1x1.0, plus runners and long draws.$q$ where id = 'ut_right_arm' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_rock_out_with_your_glock_out' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 85 ft (26 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_rock_out_with_your_glock_out' and pitches = 0;

-- length empty. Page type line "Trad, 85 ft (26 m)". Single source; locked-1src after apply.
update routes set length_m = 26 where id = 'ut_rock_out_with_your_glock_out' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_ruby_flame' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 90 ft (27 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_ruby_flame' and pitches = 0;

-- length empty. Page type line "Trad, 90 ft (27 m)". Single source; locked-1src after apply.
update routes set length_m = 27 where id = 'ut_ruby_flame' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Camalots #1 to #4.5; two-bolt anchor with slings.$q$ where id = 'ut_ruby_flame' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_rump_roast_ii' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 80 ft (24 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_rump_roast_ii' and pitches = 0;

-- length empty. Page type line "Trad, 80 ft (24 m)". Single source; locked-1src after apply.
update routes set length_m = 24 where id = 'ut_rump_roast_ii' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_scard_face' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 90 ft (27 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_scard_face' and pitches = 0;

-- length empty. Page type line "Trad, 90 ft (27 m)". Single source; locked-1src after apply.
update routes set length_m = 27 where id = 'ut_scard_face' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_scarface_invisible_man' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring 3x .3, 2x .2, 1x .1 and two draws; chains finish the route.$q$ where id = 'ut_scarface_invisible_man' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_schr_dinger_s_cat' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 105 ft (32 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_schr_dinger_s_cat' and pitches = 0;

-- length empty. Page type line "Trad, 105 ft (32 m)". Single source; locked-1src after apply.
update routes set length_m = 32 where id = 'ut_schr_dinger_s_cat' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_sesh_one_cooking' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 120 ft (36 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_sesh_one_cooking' and pitches = 0;

-- length empty. Page type line "Trad, 120 ft (36 m)". Single source; locked-1src after apply.
update routes set length_m = 36 where id = 'ut_sesh_one_cooking' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring about 4 .5s, 6 each of .75 and #1, and a #2 and #3 for the top.$q$ where id = 'ut_sesh_one_cooking' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_shock_and_awe' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 90 ft (27 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_shock_and_awe' and pitches = 0;

-- length empty. Page type line "Trad, 90 ft (27 m)". Single source; locked-1src after apply.
update routes set length_m = 27 where id = 'ut_shock_and_awe' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Load up on cams from 1.5" to 3.0"; the anchor is chains at the top of the corner.$q$ where id = 'ut_shock_and_awe' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_short_loin' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 55 ft (17 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_short_loin' and pitches = 0;

-- length empty. Page type line "Trad, 55 ft (17 m)". Single source; locked-1src after apply.
update routes set length_m = 17 where id = 'ut_short_loin' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_sicilian' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_sinbad_wall_aka_nuclear_wall_homeostasis' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_sinbad_was_a_dog' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 115 ft (35 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_sinbad_was_a_dog' and pitches = 0;

-- length empty. Page type line "Trad, 115 ft (35 m)". Single source; locked-1src after apply.
update routes set length_m = 35 where id = 'ut_sinbad_was_a_dog' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_six_fingerd_man' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 57 ft (17 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_six_fingerd_man' and pitches = 0;

-- length empty. Page type line "Trad, 57 ft (17 m)". Single source; locked-1src after apply.
update routes set length_m = 17 where id = 'ut_six_fingerd_man' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_skraps' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 70 ft (21 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_skraps' and pitches = 0;

-- length empty. Page type line "Trad, 70 ft (21 m)". Single source; locked-1src after apply.
update routes set length_m = 21 where id = 'ut_skraps' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_slings_and_arrows' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 70 ft (21 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_slings_and_arrows' and pitches = 0;

-- length empty. Page type line "Trad, 70 ft (21 m)". Single source; locked-1src after apply.
update routes set length_m = 21 where id = 'ut_slings_and_arrows' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Standard hands-size gear.$q$ where id = 'ut_slings_and_arrows' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_smell_the_meat' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_smell_the_meat' and pitches = 0;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_snakeskin_boots' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 70 ft (21 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_snakeskin_boots' and pitches = 0;

-- length empty. Page type line "Trad, 70 ft (21 m)". Single source; locked-1src after apply.
update routes set length_m = 21 where id = 'ut_snakeskin_boots' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Micro cams to 1 in; the start takes mostly green and red BD, with chains at the anchor.$q$ where id = 'ut_snakeskin_boots' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_solo_west' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 70 ft (21 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_solo_west' and pitches = 0;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_south_face_angling_crack' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 90 ft (27 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_south_face_angling_crack' and pitches = 0;

-- length empty. Page type line "Trad, 90 ft (27 m)". Single source; locked-1src after apply.
update routes set length_m = 27 where id = 'ut_south_face_angling_crack' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_south_face_even_more_right' and access is null;

-- length empty. Page type line "Trad, 180 ft (55 m), 2 pitches". Single source; locked-1src after apply.
update routes set length_m = 55 where id = 'ut_south_face_even_more_right' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_south_face_right' and access is null;

-- length empty. Page type line "Trad, 180 ft (55 m), 2 pitches". Single source; locked-1src after apply.
update routes set length_m = 55 where id = 'ut_south_face_right' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_south_six_shooter_peak_unnamed_offwidth' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_soylent_green' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 115 ft (35 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_soylent_green' and pitches = 0;

-- length empty. Page type line "Trad, 115 ft (35 m)". Single source; locked-1src after apply.
update routes set length_m = 35 where id = 'ut_soylent_green' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_sparkling_schloob' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 115 ft (35 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_sparkling_schloob' and pitches = 0;

-- length empty. Page type line "Trad, 115 ft (35 m)". Single source; locked-1src after apply.
update routes set length_m = 35 where id = 'ut_sparkling_schloob' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_sparkling_touch' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_sparkling_zygote' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 60 ft (18 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_sparkling_zygote' and pitches = 0;

-- length empty. Page type line "Trad, 60 ft (18 m)". Single source; locked-1src after apply.
update routes set length_m = 18 where id = 'ut_sparkling_zygote' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_stiff_line' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 65 ft (20 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_stiff_line' and pitches = 0;

-- length empty. Page type line "Trad, 65 ft (20 m)". Single source; locked-1src after apply.
update routes set length_m = 20 where id = 'ut_stiff_line' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_stress_puppet' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 120 ft (36 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_stress_puppet' and pitches = 0;

-- length empty. Page type line "Trad, 120 ft (36 m)". Single source; locked-1src after apply.
update routes set length_m = 36 where id = 'ut_stress_puppet' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_super_surprised' and access is null;

-- length empty. Page type line "Trad, 140 ft (42 m)". Single source; locked-1src after apply.
update routes set length_m = 42 where id = 'ut_super_surprised' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$P1: .3, 1 Camalot, shoulder slings. P2: .75 to 3 Camalots, heavy on gold and blue. Bolted belay.$q$ where id = 'ut_super_surprised' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_supercrack_buttress_super_babushka' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_superette_crack' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 75 ft (23 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_superette_crack' and pitches = 0;

-- length empty. Page type line "Trad, 75 ft (23 m)". Single source; locked-1src after apply.
update routes set length_m = 23 where id = 'ut_superette_crack' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_supershack' and access is null;

-- pitches 0 is invalid. Page type line "Boulder, 10 ft (3 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_supershack' and pitches = 0;

-- length empty. Page type line "Boulder, 10 ft (3 m)". Single source; locked-1src after apply.
update routes set length_m = 3 where id = 'ut_supershack' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_swedish_meat_balls' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 170 ft (52 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_swedish_meat_balls' and pitches = 0;

-- length empty. Page type line "Trad, 170 ft (52 m)". Single source; locked-1src after apply.
update routes set length_m = 52 where id = 'ut_swedish_meat_balls' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_sweet_hog' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 110 ft (33 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_sweet_hog' and pitches = 0;

-- length empty. Page type line "Trad, 110 ft (33 m)". Single source; locked-1src after apply.
update routes set length_m = 33 where id = 'ut_sweet_hog' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$#1 up to #5; chains at the anchor.$q$ where id = 'ut_sweet_hog' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_taco_flavored_kisses' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 130 ft (39 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_taco_flavored_kisses' and pitches = 0;

-- length empty. Page type line "Trad, 130 ft (39 m)". Single source; locked-1src after apply.
update routes set length_m = 39 where id = 'ut_taco_flavored_kisses' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_techni_construction' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 130 ft (39 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_techni_construction' and pitches = 0;

-- length empty. Page type line "Trad, 130 ft (39 m)". Single source; locked-1src after apply.
update routes set length_m = 39 where id = 'ut_techni_construction' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Camalots 0.5 to #5, with doubles from .5 to 3.$q$ where id = 'ut_techni_construction' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_buzz' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 50 ft (15 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_buzz' and pitches = 0;

-- length empty. Page type line "Trad, 50 ft (15 m)". Single source; locked-1src after apply.
update routes set length_m = 15 where id = 'ut_the_buzz' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring #3s for the roof, a few #4s above, and either a #0.75 or a #1 for the opening moves.$q$ where id = 'ut_the_buzz' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_dirty_spaniard' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 110 ft (33 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_dirty_spaniard' and pitches = 0;

-- length empty. Page type line "Trad, 110 ft (33 m)". Single source; locked-1src after apply.
update routes set length_m = 33 where id = 'ut_the_dirty_spaniard' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Camalots #.5 to #1.$q$ where id = 'ut_the_dirty_spaniard' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_great_gig_in_the_sky' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 120 ft (36 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_great_gig_in_the_sky' and pitches = 0;

-- length empty. Page type line "Trad, 120 ft (36 m)". Single source; locked-1src after apply.
update routes set length_m = 36 where id = 'ut_the_great_gig_in_the_sky' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_guest_house' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 50 ft (15 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_guest_house' and pitches = 0;

-- length empty. Page type line "Trad, 50 ft (15 m)". Single source; locked-1src after apply.
update routes set length_m = 15 where id = 'ut_the_guest_house' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_incisor' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 70 ft (21 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_incisor' and pitches = 0;

-- length empty. Page type line "Trad, 70 ft (21 m)". Single source; locked-1src after apply.
update routes set length_m = 21 where id = 'ut_the_incisor' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_inhabitants' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 70 ft (21 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_inhabitants' and pitches = 0;

-- length empty. Page type line "Trad, 70 ft (21 m)". Single source; locked-1src after apply.
update routes set length_m = 21 where id = 'ut_the_inhabitants' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_last_battle' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 80 ft (24 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_last_battle' and pitches = 0;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_monk' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 80 ft (24 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_monk' and pitches = 0;

-- length empty. Page type line "Trad, 80 ft (24 m)". Single source; locked-1src after apply.
update routes set length_m = 24 where id = 'ut_the_monk' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_montana_weed_connection' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 35 ft (11 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_montana_weed_connection' and pitches = 0;

-- length empty. Page type line "Trad, 35 ft (11 m)". Single source; locked-1src after apply.
update routes set length_m = 11 where id = 'ut_the_montana_weed_connection' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$BD C3 TCUs: 1 #0, 2 #1 and 3 #2.$q$ where id = 'ut_the_montana_weed_connection' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_moon_also_rises_finger_lickin_good_var' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_reaper_wears_pink' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 80 ft (24 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_reaper_wears_pink' and pitches = 0;

-- length empty. Page type line "Trad, 80 ft (24 m)". Single source; locked-1src after apply.
update routes set length_m = 24 where id = 'ut_the_reaper_wears_pink' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_shine' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 35 ft (11 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_shine' and pitches = 0;

-- length empty. Page type line "Trad, 35 ft (11 m)". Single source; locked-1src after apply.
update routes set length_m = 11 where id = 'ut_the_shine' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_thing' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 80 ft (24 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_thing' and pitches = 0;

-- length empty. Page type line "Trad, 80 ft (24 m)". Single source; locked-1src after apply.
update routes set length_m = 24 where id = 'ut_the_thing' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_trial' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_trial' and pitches = 0;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Golds decreasing to yellow TCUs, plus slings for the bulge; a two-chain anchor tops it.$q$ where id = 'ut_the_trial' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_thunderbolts' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_tiffany_s_mall_tour' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_tiffany_s_mall_tour' and pitches = 0;

-- length empty. Page type line "Trad, 100 ft (30 m)". Single source; locked-1src after apply.
update routes set length_m = 30 where id = 'ut_tiffany_s_mall_tour' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Use 1.0 inch to #3 Camalots.$q$ where id = 'ut_tiffany_s_mall_tour' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_time' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 130 ft (39 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_time' and pitches = 0;

-- length empty. Page type line "Trad, 130 ft (39 m)". Single source; locked-1src after apply.
update routes set length_m = 39 where id = 'ut_time' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_tips_lie_back' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 55 ft (17 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_tips_lie_back' and pitches = 0;

-- length empty. Page type line "Trad, 55 ft (17 m)". Single source; locked-1src after apply.
update routes set length_m = 17 where id = 'ut_tips_lie_back' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$One or two .75 Camalots, then many finger pieces down to #0 TCU; green Aliens at the crux.$q$ where id = 'ut_tips_lie_back' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_transmission_trouble' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 60 ft (18 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_transmission_trouble' and pitches = 0;

-- length empty. Page type line "Trad, 60 ft (18 m)". Single source; locked-1src after apply.
update routes set length_m = 18 where id = 'ut_transmission_trouble' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Cams .3 to 3, heavy on fingers and off-fingers, with an optional 4 for the pod; some bolts are present.$q$ where id = 'ut_transmission_trouble' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_trash_man' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_trick_or_treat_wall_the_spell' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_trick_or_treat_wall_trick_or_treat_tower' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_trip_to_the_vet' and access is null;

-- pitches 0 is invalid. Page type line "Trad, TR, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_trip_to_the_vet' and pitches = 0;

-- length empty. Page type line "Trad, TR, 100 ft (30 m)". Single source; locked-1src after apply.
update routes set length_m = 30 where id = 'ut_trip_to_the_vet' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_trust_it' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 110 ft (33 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_trust_it' and pitches = 0;

-- length empty. Page type line "Trad, 110 ft (33 m)". Single source; locked-1src after apply.
update routes set length_m = 33 where id = 'ut_trust_it' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_tube_steaks_tomorrow' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 90 ft (27 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_tube_steaks_tomorrow' and pitches = 0;

-- length empty. Page type line "Trad, 90 ft (27 m)". Single source; locked-1src after apply.
update routes set length_m = 27 where id = 'ut_tube_steaks_tomorrow' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_turdus_interuptus' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 50 ft (15 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_turdus_interuptus' and pitches = 0;

-- length empty. Page type line "Trad, 50 ft (15 m)". Single source; locked-1src after apply.
update routes set length_m = 15 where id = 'ut_turdus_interuptus' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Take 0.5 to 3.5 in; a double set is plenty.$q$ where id = 'ut_turdus_interuptus' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_twitch' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_twitterpated' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 70 ft (21 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_twitterpated' and pitches = 0;

-- length empty. Page type line "Trad, 70 ft (21 m)". Single source; locked-1src after apply.
update routes set length_m = 21 where id = 'ut_twitterpated' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_two_scoops' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 65 ft (20 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_two_scoops' and pitches = 0;

-- length empty. Page type line "Trad, 65 ft (20 m)". Single source; locked-1src after apply.
update routes set length_m = 20 where id = 'ut_two_scoops' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_two_timer' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_two_timer' and pitches = 0;

-- length empty. Page type line "Trad, 100 ft (30 m)". Single source; locked-1src after apply.
update routes set length_m = 30 where id = 'ut_two_timer' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Cams to 3", heavy on 2 to 2.5".$q$ where id = 'ut_two_timer' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unknown_63' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 65 ft (20 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_unknown_63' and pitches = 0;

-- length empty. Page type line "Trad, 65 ft (20 m)". Single source; locked-1src after apply.
update routes set length_m = 20 where id = 'ut_unknown_63' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Fingers .3 to .75, with one each of #1 and #2 helpful; anchors are in place, and clipping them is the crux.$q$ where id = 'ut_unknown_63' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unknown_67_2' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 60 ft (18 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_unknown_67_2' and pitches = 0;

-- length empty. Page type line "Trad, 60 ft (18 m)". Single source; locked-1src after apply.
update routes set length_m = 18 where id = 'ut_unknown_67_2' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring an assortment of tiny cams, some smaller than fingertips, plus a 1.5 friend for a pod up high.$q$ where id = 'ut_unknown_67_2' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unknown_68' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_unknown_68' and pitches = 0;

-- length empty. Page type line "Trad, 100 ft (30 m)". Single source; locked-1src after apply.
update routes set length_m = 30 where id = 'ut_unknown_68' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unknown_78' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unknown_aka_reclamation' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 110 ft (33 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_unknown_aka_reclamation' and pitches = 0;

-- length empty. Page type line "Trad, 110 ft (33 m)". Single source; locked-1src after apply.
update routes set length_m = 33 where id = 'ut_unknown_aka_reclamation' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unknown_twin_crack' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 70 ft (21 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_unknown_twin_crack' and pitches = 0;

-- length empty. Page type line "Trad, 70 ft (21 m)". Single source; locked-1src after apply.
update routes set length_m = 21 where id = 'ut_unknown_twin_crack' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unnamed_11_3' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 115 ft (35 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_unnamed_11_3' and pitches = 0;

-- length empty. Page type line "Trad, 115 ft (35 m)". Single source; locked-1src after apply.
update routes set length_m = 35 where id = 'ut_unnamed_11_3' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Fingers to 6 in, multiple BD #1, and extra slings; wide gear is needed on low-angle ground for about 10 ft.$q$ where id = 'ut_unnamed_11_3' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unnamed_15' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unnamed_16' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unnamed_5_10_6' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unnamed_5_10_kelley_1' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_unnamed_5_10_kelley_1' and pitches = 0;

-- length empty. Page type line "Trad, 100 ft (30 m)". Single source; locked-1src after apply.
update routes set length_m = 30 where id = 'ut_unnamed_5_10_kelley_1' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$.4 to 2.$q$ where id = 'ut_unnamed_5_10_kelley_1' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unnamed_left_facing_corner_with_the_stacked_blocks_star' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 60 ft (18 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_unnamed_left_facing_corner_with_the_stacked_blocks_star' and pitches = 0;

-- length empty. Page type line "Trad, 60 ft (18 m)". Single source; locked-1src after apply.
update routes set length_m = 18 where id = 'ut_unnamed_left_facing_corner_with_the_stacked_blocks_star' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$.5 to 1 C4 covers it.$q$ where id = 'ut_unnamed_left_facing_corner_with_the_stacked_blocks_star' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_vitamin_d_wall_unknown_5_10_far_left' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_wall_mart_best_western' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Cams from 1 to 4.$q$ where id = 'ut_wall_mart_best_western' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_wall_mart_express_line' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Use 0.75 to 1.$q$ where id = 'ut_wall_mart_express_line' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_wall_mart_made_in_china' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Doubles from .3 to 4 and an optional 5 are recommended.$q$ where id = 'ut_wall_mart_made_in_china' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_wall_mart_soft_serve' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_wee_doggie' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 90 ft (27 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_wee_doggie' and pitches = 0;

-- length empty. Page type line "Trad, 90 ft (27 m)". Single source; locked-1src after apply.
update routes set length_m = 27 where id = 'ut_wee_doggie' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_what_a_fool_believes' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 60 ft (18 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_what_a_fool_believes' and pitches = 0;

-- length empty. Page type line "Trad, 60 ft (18 m)". Single source; locked-1src after apply.
update routes set length_m = 18 where id = 'ut_what_a_fool_believes' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$One extra bolt was added by a climber to pass the cleaned section.$q$ where id = 'ut_what_a_fool_believes' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_where_s_the_bong' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 130 ft (39 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_where_s_the_bong' and pitches = 0;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Doubles from .2 to 6, quads of #3, and many runners; the right crack takes #3 to #6 and the left splitter takes .2 to .75.$q$ where id = 'ut_where_s_the_bong' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_wiggum_s_one_aka_ralph_s_route' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 100 ft (30 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_wiggum_s_one_aka_ralph_s_route' and pitches = 0;

-- length empty. Page type line "Trad, 100 ft (30 m)". Single source; locked-1src after apply.
update routes set length_m = 30 where id = 'ut_wiggum_s_one_aka_ralph_s_route' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_wild_works_of_fire' and access is null;

-- length empty. Page type line "Trad, 80 ft (24 m)". Single source; locked-1src after apply.
update routes set length_m = 24 where id = 'ut_wild_works_of_fire' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$One rope is enough to get up and down; rappel from the 3AM Crack anchors, swing right and set a top rope. The 2-bolt station is about 80 ft up, reached by rapping the 3AM Crack anchors and swinging right.$q$ where id = 'ut_wild_works_of_fire' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_y_crack_simulator' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 30 ft (9 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_y_crack_simulator' and pitches = 0;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_zebras_and_moonbeams' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 50 ft (15 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_zebras_and_moonbeams' and pitches = 0;

-- length empty. Page type line "Trad, 50 ft (15 m)". Single source; locked-1src after apply.
update routes set length_m = 15 where id = 'ut_zebras_and_moonbeams' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_zits' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 80 ft (24 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_zits' and pitches = 0;

-- length empty. Page type line "Trad, 80 ft (24 m)". Single source; locked-1src after apply.
update routes set length_m = 24 where id = 'ut_zits' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Many #1s and #2s.$q$ where id = 'ut_zits' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_3d_air_kentucky' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_3d_unknown' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_3d_unnamed_5_11_4' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_critic_s_choice_oops_all_berries' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_y_crack_simulator_crag_the_price_of_evil' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_public_service_wall_demolition_man' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Rack .5 to #4.$q$ where id = 'ut_public_service_wall_demolition_man' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_unsorted_routes_giulia' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_3d_single_track' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Use .5 to .2; the anchor is cold shuts.$q$ where id = 'ut_3d_single_track' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_broken_tooth_ukrainian_root_canal' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_over_the_hill_over_the_hill' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$.3 to 3, heavier on hands.$q$ where id = 'ut_over_the_hill_over_the_hill' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_line_king' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 90 ft (27 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_line_king' and pitches = 0;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Largest first: (2) #4, (4) 3.5, (4) 3.0, (1) 2.5, (3) 1.5, with extra if you can; an anchor sits at the top.$q$ where id = 'ut_the_line_king' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_3d_id_vs_igor' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_4x4_unknown_creek_freak_12' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_critic_s_choice_ed_s_world_left_variation' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_technicolor_wall_unknown_corner' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_3d_how_bout' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$#5 to #2, heavy on #3.$q$ where id = 'ut_3d_how_bout' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_basket_case' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_battle_of_the_bulge_buttress_wiggins_chimney' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Camalot #5-#8, Ball Nut #1-#3, Z4 #0, and maybe a gold Big Bro.$q$ where id = 'ut_battle_of_the_bulge_buttress_wiggins_chimney' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_critic_s_choice_silly_goose_on_the_loose_club' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_power_wall_unknown' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$A single rack in sizes 2 to 7.$q$ where id = 'ut_power_wall_unknown' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_short_and_stupid' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 25 ft (8 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_short_and_stupid' and pitches = 0;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Take three #1 Camalots, or two #1 BD C4s plus one #2 BD C4.$q$ where id = 'ut_short_and_stupid' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_skidmarks' and access is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_steve_s_wimpout' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 50 ft (15 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_steve_s_wimpout' and pitches = 0;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Take TCUs up to red Camalots.$q$ where id = 'ut_steve_s_wimpout' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_technicolor_wall_unknown_artemis' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$P1: 1s, 3s and a 4.$q$ where id = 'ut_technicolor_wall_unknown_artemis' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_the_jagged_wedge' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 65 ft (20 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_the_jagged_wedge' and pitches = 0;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$The anchors are on top of the big flake.$q$ where id = 'ut_the_jagged_wedge' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_wild_flower' and access is null;

-- length empty. Page type line "Trad, 275 ft (83 m), 3 pitches, Grade II". Single source; locked-1src after apply.
update routes set length_m = 83 where id = 'ut_wild_flower' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring 2 each from TCU to 3.5 inch, a #5 Friend, an old 5 or new 6 Camalot, long runners, a headlamp and prussiks.$q$ where id = 'ut_wild_flower' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_hydrophobic_coyote' and access is null;

-- length empty. Page type line "Trad, 450 ft (136 m), 4 pitches". Single source; locked-1src after apply.
update routes set length_m = 136 where id = 'ut_hydrophobic_coyote' and length_m is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_spam_2' and access is null;

-- length empty. Page type line "Trad, 60 ft (18 m)". Single source; locked-1src after apply.
update routes set length_m = 18 where id = 'ut_spam_2' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Mainly #1s, a couple .75s and a #2; the anchors sit on a ledge with loose rock, and a 70 m rope gets down while a 60 m is untested.$q$ where id = 'ut_spam_2' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_100th_monkey' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 180 ft (55 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_100th_monkey' and pitches = 0;

-- length empty. Page type line "Trad, 180 ft (55 m)". Single source; locked-1src after apply.
update routes set length_m = 55 where id = 'ut_100th_monkey' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Fingers to hands gear, with emphasis on .75 to #1; bring enough for 180 ft, and maybe a #4 for the short offwidth. The anchor is 2 bolts, 3/8 in.$q$ where id = 'ut_100th_monkey' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_1st_meat_wall_the_fridge' and access is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Cams .3 to .75, mostly .5 to .75; a 70 m rope did not reach the ground, and an 80 m should work.$q$ where id = 'ut_1st_meat_wall_the_fridge' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_2_bad_bitches_on_a_jetplane' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 60 ft (18 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_2_bad_bitches_on_a_jetplane' and pitches = 0;

-- length empty. Page type line "Trad, 60 ft (18 m)". Single source; locked-1src after apply.
update routes set length_m = 18 where id = 'ut_2_bad_bitches_on_a_jetplane' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$BD: .5 x6-7, .75 x2, #1 x1.$q$ where id = 'ut_2_bad_bitches_on_a_jetplane' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_2_much' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 120 ft (36 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_2_much' and pitches = 0;

-- length empty. Page type line "Trad, 120 ft (36 m)". Single source; locked-1src after apply.
update routes set length_m = 36 where id = 'ut_2_much' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$3 each .5 to #1, plus a couple of .4 and #2.$q$ where id = 'ut_2_much' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_24_unknown' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 40 ft (12 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_24_unknown' and pitches = 0;

-- length empty. Page type line "Trad, 40 ft (12 m)". Single source; locked-1src after apply.
update routes set length_m = 12 where id = 'ut_24_unknown' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Gear from .5 to 1, with a BD2 bolt anchor.$q$ where id = 'ut_24_unknown' and detailed_rack is null;

-- access is empty. The Indian Creek corridor object verified against the BLM pages in batch IC1; identical on every route.
update routes set access = $q${"land_manager":"The BLM Monticello Field Office manages the Indian Creek corridor; the office is at 365 N Main and the phone is 435-587-1500. Hwy 211 is the way in, 26 miles of it. Moab lies 40 miles to the north of the corridor, and Monticello is 15 miles to the south.","fees":"Hamburger Rock, Superbowl and Creek Pasture campgrounds are first come, first served at $15 per night with a 14-day stay limit. Reservable group sites hold up to 50 people at $65 per night. No climbing permit is listed.","rules":"Raptor closures run March through late summer and name The Wall, Far Side and Cat Wall; areas cleared by the surveys in late April or early May reopen, so check the closure notices before climbing. Wait 24-48 hours after rain before climbing on the sandstone. Pack out human waste. Cross private land on existing trails and leave gates as you found them. Protect cryptobiotic soil and archaeological sites."}$q$::jsonb where id = 'ut_24_variation' and access is null;

-- pitches 0 is invalid. Page type line "Trad, 40 ft (12 m)": one length, no pitch count (single pitch, batch AC/IC1 convention). Recorded unconfirmed.
update routes set pitches = 1 where id = 'ut_24_variation' and pitches = 0;

-- length empty. Page type line "Trad, 40 ft (12 m)". Single source; locked-1src after apply.
update routes set length_m = 12 where id = 'ut_24_variation' and length_m is null;

-- Rack empty. Written from the verified rack facts. Paragraph, not lockable.
update routes set detailed_rack = $q$Bring a #4 BD at the start, a #6 walked up, or a #5 before the anchor; the anchor is a bolt at the top.$q$ where id = 'ut_24_variation' and detailed_rack is null;

commit;
