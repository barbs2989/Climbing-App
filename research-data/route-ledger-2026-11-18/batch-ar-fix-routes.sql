-- Research batch fixes (2026-11-18): enrich:apply cannot write — routes. Old value in every WHERE.
begin;

-- The Index guide's own entry rates Another Man's Car 3 stars; stored null.
update routes set guide_stars = 3 where id = 'wa_another_man_s_car' and guide_stars is null;

-- gear is empty. MP protection: P1 all gear, party used BD #1 to #5 (takes up to #5); P2 mostly bolted, a few medium pieces for the start unless approached from the Lamplighter anchor. Single source.
update routes set gear = array['cams BD #1 to #5 (P1 offwidth)','quickdraws (P2)','a few medium pieces for the P2 start']::text[] where id = 'wa_another_man_s_car' and gear is null;

-- access holds the stale National Forest template (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, Mount Persis notes), which is wrong for Index. Brief AR section 2: at Dana's Arch Area
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_another_man_s_car' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- The Index guide's own entry rates Beat Box 4 stars; stored null.
update routes set guide_stars = 4 where id = 'wa_beat_box' and guide_stars is null;

-- gear is empty. MP protection: 12 draws, 1 medium nut, 1 blue and 1 yellow TCU. Single source.
update routes set gear = array['12 quickdraws','1 medium nut','blue and yellow TCU']::text[] where id = 'wa_beat_box' and gear is null;

-- access holds the stale National Forest template (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, Mount Persis notes), which is wrong for Index. Brief AR section 2: at Dana's Arch Area
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beat_box' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- length_m is empty. MP: Trad, 250 ft (76 m), 3 pitches. Single source (fill from null).
update routes set length_m = 76 where id = 'wa_dgs' and length_m is null;

-- gear is empty. MP protection: nuts and cams to wide-fist size; doubles in hand size or at least doubles of large nuts help on P2. Single source.
update routes set gear = array['nuts','cams to fist size','extra hand-size cams or large nuts']::text[] where id = 'wa_dgs' and gear is null;

-- access holds the stale National Forest template (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, Mount Persis notes), which is wrong for Index. Brief AR section 2: at Dana's Arch Area
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_dgs' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- The Index guide's own entry rates Golden Road 3 stars; stored null.
update routes set guide_stars = 3 where id = 'wa_golden_road' and guide_stars is null;

-- gear is empty. MP protection: 12 draws; all new bolts, double-bolted rap anchors. Single source.
update routes set gear = array['12 quickdraws']::text[] where id = 'wa_golden_road' and gear is null;

-- access holds the stale National Forest template (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, Mount Persis notes), which is wrong for Index. Brief AR section 2: at Dana's Arch Area
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_golden_road' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- The Index guide's own entry rates Heaven's Gate 4 stars; stored null.
update routes set guide_stars = 4 where id = 'wa_heaven_s_gate' and guide_stars is null;

-- gear is empty. MP protection: about 15 draws and a single rack to 3 in for the first (Lamplighter) pitch; parties often leave the trad gear at the P1 anchor. Single source.
update routes set gear = array['15 quickdraws','single rack to 3 in (P1)']::text[] where id = 'wa_heaven_s_gate' and gear is null;

-- access holds the stale National Forest template (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, Mount Persis notes), which is wrong for Index. Brief AR section 2: at Dana's Arch Area
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_heaven_s_gate' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: Trad, 60 ft (18 m), one thin corner-to-flake length ending at an anchor. Single pitch.
update routes set pitches = 1 where id = 'wa_pencil_thin_mustache' and pitches = 0;

-- length_m is empty. MP: 60 ft (18 m). Single source.
update routes set length_m = 18 where id = 'wa_pencil_thin_mustache' and length_m is null;

-- access holds the stale National Forest template (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, Mount Persis notes), which is wrong for Index. Brief AR section 2: at Dana's Arch Area
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_pencil_thin_mustache' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- length_m is empty. MP: Trad, 400 ft (121 m), 6 pitches. Single source (fill from null).
update routes set length_m = 121 where id = 'wa_psilocybe_cyanescens' and length_m is null;

-- gear is empty. MP protection: gear to 6 in if starting on Another Man's Car; for Lamplighter doubles to .75, single #1 and #2, extendable draws and quickdraws; P4 takes a #3 or #4. Single source.
update routes set gear = array['cams to 6 in for the Another Man''s Car start','doubles of small cams to 0.75','single #1 and #2 cams','quickdraws and extendable draws']::text[] where id = 'wa_psilocybe_cyanescens' and gear is null;

-- access holds the stale National Forest template (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, Mount Persis notes), which is wrong for Index. Brief AR section 2: at Dana's Arch Area
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_psilocybe_cyanescens' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- gear is empty. MP protection: 12 draws, nuts including brassies, doubles to 2 in, single #3/#4 (the large cams are left at the P2 anchor). Single source.
update routes set gear = array['12 quickdraws','nuts including small brass nuts','cams doubled to 2 in','single #3 and #4 cams']::text[] where id = 'wa_the_brett_thompson_and_scott_fuller_memorial_route' and gear is null;

-- access holds the stale National Forest template (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, Mount Persis notes), which is wrong for Index. Brief AR section 2: at Dana's Arch Area
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_the_brett_thompson_and_scott_fuller_memorial_route' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- The Index guide's own entry rates The Crimson Eye 3 stars; stored null.
update routes set guide_stars = 3 where id = 'wa_the_crimson_eye' and guide_stars is null;

-- gear is empty. MP protection: 14 draws, single rack to 1 in, single rack to 3 in for Lamplighter. Single source.
update routes set gear = array['14 quickdraws','single rack to 1 in','single rack to 3 in for P1']::text[] where id = 'wa_the_crimson_eye' and gear is null;

-- access holds the stale National Forest template (Mt. Baker-Snoqualmie NF, Skykomish RD, Northwest Forest Pass, Mount Persis notes), which is wrong for Index. Brief AR section 2: at Dana's Arch Area
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_the_crimson_eye' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- access is null. Brief AR section 2: at Dana's Arch Area (47.82355,-121.56685) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_d_dana_s_arch_area_the_ruthless_objectification_of_dan_kluskiewicz' and access is null;

-- The Index guide's own entry rates Jungle Fun 3 stars; stored null.
update routes set guide_stars = 3 where id = 'wa_d_dana_s_arch_area_jungle_fun' and guide_stars is null;

-- access is null. Brief AR section 2: at Dana's Arch Area (47.82355,-121.56685) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_d_dana_s_arch_area_jungle_fun' and access is null;

-- access is empty. Brief AR section 2: at Dana's Arch Area (47.82355,-121.56685) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_d_dana_s_arch_area_confused_for_daze' and access is null;

-- guide_stars is empty. The Index guidebook's own entry (publisher's teaser page) rates Dana's Arch 3 stars.
update routes set guide_stars = 3 where id = 'wa_dana_s_arch_area_dana_s_arch' and guide_stars is null;

-- access is empty. Brief AR section 2: at Dana's Arch Area (47.82355,-121.56685) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_d_dana_s_arch_area_dana_s_arch_complete_aid' and access is null;

-- gear is empty. MP protection list: doubles tiny to #2, singles #3 and #4, offsets, a full set of stoppers, hooks, 2-3 beaks, one rivet hanger. Single source; short items in our own words.
update routes set gear = array['Cams: doubles from the smallest to #2','Cams: one each #3 and #4','Offset cams','Full set of nuts','Hooks','Beaks, 2 to 3','One rivet hanger']::text[] where id = 'wa_d_dana_s_arch_area_dana_s_arch_complete_aid' and gear is null;

-- access is empty. Brief AR section 2: at Dana's Arch Area (47.82355,-121.56685) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_d_dana_s_arch_area_open_project' and access is null;

-- access is empty. Brief AR section 2: at Dana's Arch Area (47.82355,-121.56685) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_d_dana_s_arch_area_tempitchuous' and access is null;

-- guide_stars is empty. The Index guidebook's own entry (publisher's teaser page, spelled Tempituous, in its Tempitchuous Area sector) rates it 4 stars.
update routes set guide_stars = 4 where id = 'wa_d_dana_s_arch_area_tempitchuous' and guide_stars is null;

-- access is empty. Brief AR section 2: at Dana's Arch Area (47.82355,-121.56685) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_d_dana_s_arch_area_the_slug_within' and access is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index. Brief AR section 2: at Left of Earwax (47.8229,-121.5685) the WA State Parks boundary laye
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_everest_without_lycra' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: one 80 ft bolted arete, crux near the fifth bolt; one length. MP states no count, so no ledger entry.
update routes set pitches = 1 where id = 'wa_everest_without_lycra' and pitches = 0;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index. Brief AR section 2: at Left of Earwax (47.8229,-121.5685) the WA State Parks boundary laye
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_sport_fishing' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- length_m is empty. MP: 110 ft (33 m). Single source.
update routes set length_m = 33 where id = 'wa_sport_fishing' and length_m is null;

-- gear is empty. MP protection: doubles to 3 in, plus extra finger sizes if linking the pitches. Single source; short items.
update routes set gear = array['Doubles to 3 in','Extra finger-size pieces to link pitches']::text[] where id = 'wa_sport_fishing' and gear is null;

-- access is empty. Brief AR section 2: at Left of Earwax (47.8229,-121.5685) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer ret
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_b_left_of_earwax_squeeze_it' and access is null;

-- bolts is empty. MP protection: 4 bolts, gear at the start. Single source.
update routes set bolts = 4 where id = 'wa_b_left_of_earwax_squeeze_it' and bolts is null;

-- access is empty. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer retur
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_earwax_wall_tempituous' and access is null;

-- length_m is empty (null-only fill on the duplicate). MP, for the same line (Tempitchuous): 250 ft (76 m), 3 pitches. Single source.
update routes set length_m = 76 where id = 'wa_earwax_wall_tempituous' and length_m is null;

-- access is null. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer return
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_c_earwax_wall_empire_of_the_sun' and access is null;

-- pitches 0 is invalid. MP: a 100 ft bolted line over a roof to an anchor, descended with one 60 m rappel. One length to one anchor.
update routes set pitches = 1 where id = 'wa_killslug' and pitches = 0;

-- gear is empty. MP protection: bolts, plus a couple of cams or nuts for the easier runout above bolt 4. Single source (rack).
update routes set gear = array['2 cams or nuts']::text[] where id = 'wa_killslug' and gear is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_killslug' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- length_m is null. MP: Trad, 100 ft (30 m). Single source.
update routes set length_m = 30 where id = 'wa_earwax_wall_non_local_bark_house' and length_m is null;

-- access is null. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer return
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_earwax_wall_non_local_bark_house' and access is null;

-- pitches 0 is invalid. MP: a 60 ft line of 8 bolts to an anchor. One length to one anchor.
update routes set pitches = 1 where id = 'wa_perfect_perm' and pitches = 0;

-- bolts is null. MP protection: 8 bolts and an anchor. Single source.
update routes set bolts = 8 where id = 'wa_perfect_perm' and bolts is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_perfect_perm' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP calls Raggedy Andy technically a variation of Soul on Ice: it starts on Soul on Ice, breaks left around bolt 7 and finishes at the Young Cynics anchor, so it has no anchor 
update routes set pitches = null where id = 'wa_raggedy_andy' and pitches = 0;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_raggedy_andy' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: Raggedy Anne shares the lower part of Soul on Ice and breaks left near its top to the Young Cynics anchor, so it has no anchor of its own (variation -> null).
update routes set pitches = null where id = 'wa_raggedy_anne' and pitches = 0;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_raggedy_anne' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: a fully bolted 80 ft face line, crux just below the chains, lowering from Mussy Hooks. One length to one anchor.
update routes set pitches = 1 where id = 'wa_sideshow' and pitches = 0;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_sideshow' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: Slugshow combines the first 5 bolts of Killslug with the last 2 bolts of Sideshow and finishes at Sideshow's anchor: a link-up with no anchor of its own (-> null).
update routes set pitches = null where id = 'wa_slugshow' and pitches = 0;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_slugshow' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: a 100 ft bolted line (about 12 bolts) to an anchor; a 60 m rope reaches the ground. One length to one anchor.
update routes set pitches = 1 where id = 'wa_soul_on_ice' and pitches = 0;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_soul_on_ice' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: a 70 ft line of 9 bolts to chains. One length to one anchor.
update routes set pitches = 1 where id = 'wa_sweatshop' and pitches = 0;

-- bolts is null. MP protection: 9 bolts (rebolted). Single source.
update routes set bolts = 9 where id = 'wa_sweatshop' and bolts is null;

-- anchor is null. MP protection: chains. House spelling "Chain anchor". Single source.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_sweatshop' and anchor is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_sweatshop' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- access is null. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel layer return
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_c_earwax_wall_the_antidote' and access is null;

-- pitches 0 is invalid. MP: an 85 ft arete with 8 bolts to a 2-bolt chain anchor. One length to one anchor.
update routes set pitches = 1 where id = 'wa_the_biology_of_small_appliances' and pitches = 0;

-- bolts is null. MP protection: 8 bolts and a 2-bolt anchor. Single source.
update routes set bolts = 8 where id = 'wa_the_biology_of_small_appliances' and bolts is null;

-- anchor is null. MP: 8 bolts to a 2-bolt anchor, and the description climbs to the chains. House spelling "Chain anchor". Single source.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_the_biology_of_small_appliances' and anchor is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_the_biology_of_small_appliances' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: a 60 ft line of 8 bolts to a two-bolt anchor with fixed biners. One length to one anchor.
update routes set pitches = 1 where id = 'wa_the_black_flag_of_the_schwarzer_kamin' and pitches = 0;

-- bolts is null. MP protection: 8 bolts. Single source.
update routes set bolts = 8 where id = 'wa_the_black_flag_of_the_schwarzer_kamin' and bolts is null;

-- anchor is null. MP: top anchor is two bolts with fixed biners. House spelling "Bolted anchor". Single source.
update routes set anchor = $q$Bolted anchor$q$ where id = 'wa_the_black_flag_of_the_schwarzer_kamin' and anchor is null;

-- guide_stars is null. The Index guide's own climb page gives 3 stars. Filling from null on the guide alone is allowed (brief AI).
update routes set guide_stars = 3 where id = 'wa_the_black_flag_of_the_schwarzer_kamin' and guide_stars is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_the_black_flag_of_the_schwarzer_kamin' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP states no count, length or anchor; 0 -> null.
update routes set pitches = null where id = 'wa_tree_studded_house_of_helene' and pitches = 0;

-- gear is empty. MP protection: gear to 2 in; small cams work where the old pins above the roof are gone. Single source (rack).
update routes set gear = array['cams to 2 in']::text[] where id = 'wa_tree_studded_house_of_helene' and gear is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tree_studded_house_of_helene' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: a 75 ft bolted line over a roof to the Earwax belay. One length to one anchor.
update routes set pitches = 1 where id = 'wa_young_cynics' and pitches = 0;

-- bolts is null. MP protection: 9 bolts (one is a large glue-in ring bolt at the crux). Single source.
update routes set bolts = 9 where id = 'wa_young_cynics' and bolts is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index; old value shown in from. Brief AR section 2: at Earwax Wall (47.8233,-121.56782) the WA St
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_young_cynics' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

commit;
