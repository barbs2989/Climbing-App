-- Research batch fixes (2026-11-18): enrich:apply cannot write — routes. Old value in every WHERE.
begin;

-- Replaces the legacy National Forest template (wrong land manager, Northwest Forest Pass) with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-re
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_5_12_index_ave' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- Stored 0 (invalid). MP: one 90 ft line up the arete to a narrow ledge with an anchor (the one shared with Dwarf Tossing and Princely Ambitions P1): one length to one anchor.
update routes set pitches = 1 where id = 'wa_5_12_index_ave' and pitches = 0;

-- Stored null. MP states 90 ft (27 m). One source (the guide teaser and theCrag's Lower Town Walls list do not show this route).
update routes set length_m = 27 where id = 'wa_5_12_index_ave' and length_m is null;

-- Stored null. MP protection: QDs (sport). A commenter adds 3-4 shoulder-length draws for drag; not added.
update routes set gear = array['quickdraws']::text[] where id = 'wa_5_12_index_ave' and gear is null;

-- Replaces the legacy National Forest template (wrong land manager, Northwest Forest Pass) with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-re
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_all_purpose_duck' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- Stored 0 (invalid). MP gives no count: the line starts near the Snow White start and joins Princely Ambitions P2 to its belay, so it may be one long pitch or two. 0 -> null.
update routes set pitches = null where id = 'wa_all_purpose_duck' and pitches = 0;

-- Replaces the legacy National Forest template (wrong land manager, Northwest Forest Pass) with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-re
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_walkin_the_dog' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- Stored 0 (invalid). MP: one 60 ft line (two boulder cruxes then a finger crack), 10 ft left of Sonic Reducer: one length.
update routes set pitches = 1 where id = 'wa_walkin_the_dog' and pitches = 0;

-- Stored null. MP states 60 ft (18 m). One source.
update routes set length_m = 18 where id = 'wa_walkin_the_dog' and length_m is null;

-- Stored null. MP protection states '5 bolts' plus a couple of green or yellow Aliens. One source.
update routes set bolts = 5 where id = 'wa_walkin_the_dog' and bolts is null;

-- Replaces the legacy National Forest template (wrong land manager, Northwest Forest Pass) with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-re
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_newest_industry' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- Stored 0 (invalid). MP: one 100 ft bolted slab pitch from the anchor below the slab to an anchor (an optional further pitch continues to the TPMV/Japanese Gardens top anchor). It is reached via Pri
update routes set pitches = 1 where id = 'wa_newest_industry' and pitches = 0;

-- Stored null. MP states 100 ft (30 m). One source.
update routes set length_m = 30 where id = 'wa_newest_industry' and length_m is null;

-- Stored null. MP: 'Anchors are bolted' (house spelling).
update routes set anchor = $q$Bolted anchor$q$ where id = 'wa_newest_industry' and anchor is null;

-- Fills a null access with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-read 2026-12-02 at the area's own coordinate (47.81841,-121.57219): the
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_a_great_northern_slab_ten_percent_variation' and access is null;

-- Fills a null access with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-read 2026-12-02 at the area's own coordinate (47.81841,-121.57219): the
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_great_northern_slab_pisces_respawned' and access is null;

-- Fills a null access with the owner-approved Forks of the Sky object, copied field for field from the live wa_godzilla row. Re-read 2026-12-02 at the area's own coordinate (47.81891,-121.5723): the 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_winkie_dinkie_cliff_timberjack' and access is null;

-- Stored null. The Index guide's own entry rates Timberjack 3 stars (Winkie Dinkie Cliff sector also shows 3).
update routes set guide_stars = 3 where id = 'wa_winkie_dinkie_cliff_timberjack' and guide_stars is null;

-- Stored null. MP protection: 'Mixed. Two bolts.' A 2025 MP comment also refers to the first and second bolt. One publisher.
update routes set bolts = 2 where id = 'wa_winkie_dinkie_cliff_timberjack' and bolts is null;

-- Brief AM: copy the Forks of the Sky object field for field from the live wa_godzilla row (same object already on the researched Blues Cliff rows, e.g. wa_number_9, wa_cry_baby). Fills null. Re-read
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_blues_cliff_the_bb_cling' and access is null;

-- Brief AM: copy the Forks of the Sky object field for field from the live wa_godzilla row (same object already on the researched Blues Cliff rows, e.g. wa_number_9, wa_cry_baby). Fills null. Re-read
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_blues_cliff_the_previously_exposed' and access is null;

-- guide_stars is null. The Index guide's own climb page (and its Blues Cliff list) gives 2 stars. Filling from null on the guide alone is allowed (brief AI).
update routes set guide_stars = 2 where id = 'wa_blues_cliff_the_previously_exposed' and guide_stars is null;

-- Brief AM: copy the Forks of the Sky object field for field from the live wa_godzilla row (same object already on the researched Blues Cliff rows, e.g. wa_number_9, wa_cry_baby). Fills null. Re-read
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_blues_cliff_the_the_dogulator' and access is null;

-- Mountain Project: easier climbing leads to chains. House spelling 'Chain anchor' (115 routes live). Single source: locked-1src after apply.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_blues_cliff_the_the_dogulator' and anchor is null;

-- Brief AM: copy the Forks of the Sky object field for field from the live wa_godzilla row (same object already on the researched Blues Cliff rows, e.g. wa_number_9, wa_cry_baby). Fills null. Re-read
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_blues_cliff_the_big_dawg_industries' and access is null;

-- Brief AM: copy the Forks of the Sky object field for field from the live wa_godzilla row (same object already on the researched Blues Cliff rows, e.g. wa_number_9, wa_cry_baby). Fills null. Re-read
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_blues_cliff_the_blue_collar_aka_blues_roof' and access is null;

-- Brief AM: Rhythm Cliff is new, so checked at Upper Rhythm's own area coordinate (47.82061,-121.56993) on 2026-12-02: State Parks boundary layer returns Forks of the Sky, State Park Property; Snohom
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_upper_rhythm_act_natural' and access is null;

-- Brief AM: Rhythm Cliff is new, so checked at Upper Rhythm's own area coordinate (47.82061,-121.56993) on 2026-12-02: State Parks boundary layer returns Forks of the Sky, State Park Property; Snohom
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_unnatural_act' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: one sport line, 10 bolts, lower off the anchor (one length to one anchor). Count implied, not stated: unconfirmed after apply.
update routes set pitches = 1 where id = 'wa_unnatural_act' and pitches = 0;

-- Mountain Project protection: 10 bolts (stated as bolts). Single source: locked-1src after apply.
update routes set bolts = 10 where id = 'wa_unnatural_act' and bolts is null;

-- access is null. Brief AM: Rhythm Cliff is new, so both layers were queried at the area's own coordinate (wa_upper_rhythm 47.82061,-121.56993) on 2026-12-02: the WA State Parks boundary layer return
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_upper_rhythm_open_dyno_project' and access is null;

-- access is null. Brief AM: Rhythm Cliff is new, so both layers were queried at the area's own coordinate (wa_upper_rhythm 47.82061,-121.56993) on 2026-12-02: the WA State Parks boundary layer return
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_upper_rhythm_several_species_of_small_furry_animals_gathered_togethe' and access is null;

-- bolts is empty. MP states 6 bolts (plus a few pieces of gear). Single source (bolts).
update routes set bolts = 6 where id = 'wa_upper_rhythm_several_species_of_small_furry_animals_gathered_togethe' and bolts is null;

-- gear is empty. MP protection: 6 bolts, a few finger-size pieces, long draws and a #3. Single source (rack).
update routes set gear = array['quickdraws, some long','a few finger-size cams','#3 cam']::text[] where id = 'wa_upper_rhythm_several_species_of_small_furry_animals_gathered_togethe' and gear is null;

-- access is null. Brief AM: Rhythm Cliff is new, so both layers were queried at the area's own coordinate (wa_upper_rhythm 47.82061,-121.56993) on 2026-12-02: the WA State Parks boundary layer return
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_upper_rhythm_rhythm_roof' and access is null;

-- gear is empty. MP protection: finger-size gear and a 2, plus one bolt. Single source (rack).
update routes set gear = array['finger-size cams','#2 cam']::text[] where id = 'wa_upper_rhythm_rhythm_roof' and gear is null;

-- access is null. Brief AM: Rhythm Cliff is new, so both layers were queried at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-02: the WA State Parks boundary layer return
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_jam_session' and access is null;

-- anchor is empty. MP: a two-bolt anchor with quicklinks. House spelling 'Two-bolt anchor' (16 routes). Single source (anchor).
update routes set anchor = $q$Two-bolt anchor$q$ where id = 'wa_lower_rhythm_jam_session' and anchor is null;

-- gear is empty. MP protection: a single set of cams with two #3s for the hand crack, and a black Totem or 0.2 for the thin top crack. Single source (rack).
update routes set gear = array['single set of cams','second #3 cam','black Totem or 0.2 cam for the top crack']::text[] where id = 'wa_lower_rhythm_jam_session' and gear is null;

-- access is null. Brief AM: Rhythm Cliff is new, so both layers were queried at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-02: the WA State Parks boundary layer return
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_coal_train' and access is null;

-- anchor is empty. MP: finishes on a two-bolt anchor with Mussy hooks. House spelling 'Two-bolt anchor'. Single source (anchor).
update routes set anchor = $q$Two-bolt anchor$q$ where id = 'wa_lower_rhythm_coal_train' and anchor is null;

-- gear is empty. MP protection: a single rack, a quickdraw and a runner to clip a bolt of 5.10 in B-minor near the top; a #4 gets used. Single source (rack).
update routes set gear = array['single rack','#4 cam','1 quickdraw and 1 runner']::text[] where id = 'wa_lower_rhythm_coal_train' and gear is null;

-- access is null. Brief AM: Rhythm Cliff is new, so both layers were queried at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-02: the WA State Parks boundary layer return
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_coltrane_roof' and access is null;

-- anchor is empty. MP: a two-bolt anchor with rappel rings. House spelling 'Two-bolt anchor'. Single source (anchor).
update routes set anchor = $q$Two-bolt anchor$q$ where id = 'wa_lower_rhythm_coltrane_roof' and anchor is null;

-- gear is empty. MP protection: a quickdraw and #1, #0.5 and #0.3 cams, with runners on the lower gear against rope drag. Single source (rack).
update routes set gear = array['cams #0.3, #0.5 and #1','1 quickdraw','runners for the lower pieces']::text[] where id = 'wa_lower_rhythm_coltrane_roof' and gear is null;

-- access is null. Brief AM: Rhythm Cliff is new, so both layers were queried at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-02: the WA State Parks boundary layer return
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_toccata_and_fugue' and access is null;

-- gear is empty. MP protection: 5 quickdraws, a single rack to 0.75 and a #3. Single source (rack).
update routes set gear = array['5 quickdraws','single rack to 0.75 in','#3 cam']::text[] where id = 'wa_lower_rhythm_toccata_and_fugue' and gear is null;

commit;
