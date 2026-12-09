-- Research batch fixes (2026-11-18): enrich:apply cannot write — routes. Old value in every WHERE.
begin;

-- access holds the legacy National Forest object (Mt. Baker-Snoqualmie NF, Northwest Forest Pass), which is wrong for Index. Brief AN: Lower Rhythm re-read at the area's own coordinate (wa_lower_rhyt
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_in_tune_and_on_time' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: one 35 ft trad line up a lone pillar; a single short pitch is clear. Single source.
update routes set pitches = 1 where id = 'wa_in_tune_and_on_time' and pitches = 0;

-- length_m is empty. MP states Trad, 35 ft (11 m). Single source.
update routes set length_m = 11 where id = 'wa_in_tune_and_on_time' and length_m is null;

-- gear is empty. MP protection: one bolt (stick-clippable), then small cams (purple Metolius, blue/black Totems, 0.3s and 0.4s). Single source (rack).
update routes set gear = array['small cams: 2-3 purple Metolius','blue and black Totems','#0.3 and #0.4 cams']::text[] where id = 'wa_in_tune_and_on_time' and gear is null;

-- access is null. Brief AN: Lower Rhythm re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky, State Pa
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_stihl_guitar' and access is null;

-- gear is empty. MP protection: 5 quickdraws, a #3, a black Totem or red Z4, optional #0.75 or #1. Single source (rack).
update routes set gear = array['5 quickdraws','#3 cam','black Totem or red Z4','optional #0.75 or #1 cam']::text[] where id = 'wa_lower_rhythm_stihl_guitar' and gear is null;

-- access is null. Brief AN: Lower Rhythm re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky, State Pa
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_stihl_bass' and access is null;

-- gear is empty. MP protection: one extended draw (for the borrowed bolt), nuts, a #3 and a #4. Single source (rack).
update routes set gear = array['1 extended quickdraw','nuts','#3 and #4 cams']::text[] where id = 'wa_lower_rhythm_stihl_bass' and gear is null;

-- access is null. Brief AN: Lower Rhythm re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky, State Pa
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_stihl_drum' and access is null;

-- gear is empty. MP protection: 1 quickdraw, small cams to 0.5. Single source (rack).
update routes set gear = array['1 quickdraw','small cams to #0.5']::text[] where id = 'wa_lower_rhythm_stihl_drum' and gear is null;

-- access is null. Brief AN: Lower Rhythm re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky, State Pa
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_perfect_pitch' and access is null;

-- anchor is empty. MP: two-bolt anchor with chains and permadraws. House spelling "Two-bolt anchor". Single source (anchor).
update routes set anchor = $q$Two-bolt anchor$q$ where id = 'wa_lower_rhythm_perfect_pitch' and anchor is null;

-- gear is empty. MP protection: 2 quickdraws, a #1 for the rooflet, then finger-size cams 0.5 down to 0.2. Single source (rack).
update routes set gear = array['2 quickdraws','#1 cam for the roof','finger-size cams #0.2 to #0.5']::text[] where id = 'wa_lower_rhythm_perfect_pitch' and gear is null;

-- access is null. Brief AN: Lower Rhythm re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky, State Pa
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_5_10_in_b_minor' and access is null;

-- anchor is empty. MP: two bolts with chains and permadraws. House spelling "Two-bolt anchor". Single source (anchor).
update routes set anchor = $q$Two-bolt anchor$q$ where id = 'wa_lower_rhythm_5_10_in_b_minor' and anchor is null;

-- gear is empty. MP protection: 8 quickdraws and two BD 0.5 for the crack. Single source (rack).
update routes set gear = array['8 quickdraws','two #0.5 cams']::text[] where id = 'wa_lower_rhythm_5_10_in_b_minor' and gear is null;

-- access holds the legacy National Forest object (Mt. Baker-Snoqualmie NF, Northwest Forest Pass), which is wrong for Index. Brief AN: Lower Rhythm re-read at the area's own coordinate (wa_lower_rhyt
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_5_10_in_b_major_top_roping' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. The row is a catch-all for top-rope options, not one line with its own anchor, so no count applies: 0 -> null.
update routes set pitches = null where id = 'wa_5_10_in_b_major_top_roping' and pitches = 0;

-- access is null. Both layers re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky, State Park Property
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_5_12_bar_blues' and access is null;

-- access is null. Both layers re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky, State Park Property
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_summer' and access is null;

-- bolts is empty. MP protection states 10 bolts. Single source (bolts).
update routes set bolts = 10 where id = 'wa_lower_rhythm_summer' and bolts is null;

-- access is null. Both layers re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky, State Park Property
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_jazz_hands' and access is null;

-- gear is empty. MP protection: small cams, a 0.2 and black/blue Totems. Single source (rack).
update routes set gear = array['small cams','0.2 cam','black and blue Totems']::text[] where id = 'wa_lower_rhythm_jazz_hands' and gear is null;

-- access is null. Both layers re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.56988) on 2026-12-09: the WA State Parks boundary layer returns Forks of the Sky, State Park Property
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_rhythm_playing_by_ear' and access is null;

-- gear is empty. MP protection: 7 quickdraws. Single source (rack).
update routes set gear = array['7 quickdraws']::text[] where id = 'wa_lower_rhythm_playing_by_ear' and gear is null;

-- access holds the LEGACY National Forest object (Skykomish RD, Northwest Forest Pass), which is wrong for this crag. Both layers re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.5
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_the_metronome' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: a 40 ft (12 m) sport line up a single arete; one length to the top, so one pitch.
update routes set pitches = 1 where id = 'wa_the_metronome' and pitches = 0;

-- access holds the LEGACY National Forest object (Skykomish RD, Northwest Forest Pass), which is wrong for this crag. Both layers re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.5
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_with_apologies_to_kenny_g' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: a 40 ft crack and face to a two-bolt anchor; one length to one anchor.
update routes set pitches = 1 where id = 'wa_with_apologies_to_kenny_g' and pitches = 0;

-- length is empty. MP states 40 ft (12 m). Single source (length).
update routes set length_m = 12 where id = 'wa_with_apologies_to_kenny_g' and length_m is null;

-- bolts is empty. MP: two bolts above the crack. Single source (bolts).
update routes set bolts = 2 where id = 'wa_with_apologies_to_kenny_g' and bolts is null;

-- anchor is empty. MP: a two-bolt anchor with Mussy hooks. House spelling "Two-bolt anchor". Single source (anchor).
update routes set anchor = $q$Two-bolt anchor$q$ where id = 'wa_with_apologies_to_kenny_g' and anchor is null;

-- gear is empty. MP protection: a single set of cams from .75 to 4, then the two bolts. Single source (rack).
update routes set gear = array['single set of cams, 0.75 to #4']::text[] where id = 'wa_with_apologies_to_kenny_g' and gear is null;

-- access holds the LEGACY National Forest object (Skykomish RD, Northwest Forest Pass), which is wrong for this crag. Both layers re-read at the area's own coordinate (wa_lower_rhythm 47.82058,-121.5
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_four_cords_and_an_attitude' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: a 40 ft line ending at a neighbour's anchor (Kenny G or Playing by Ear); one length to one anchor.
update routes set pitches = 1 where id = 'wa_four_cords_and_an_attitude' and pitches = 0;

-- length is empty. MP states 40 ft (12 m). Single source (length).
update routes set length_m = 12 where id = 'wa_four_cords_and_an_attitude' and length_m is null;

-- gear is empty. MP protection: 5 quickdraws, a runner and a single set of cams from tiny to 1. Single source (rack).
update routes set gear = array['5 quickdraws','1 runner','single set of cams, tiny to #1']::text[] where id = 'wa_four_cords_and_an_attitude' and gear is null;

-- access is null. Brief AN: Beetle Bailey Slab is new to this series, so both layers were read at the area's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer retu
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_kiss_the_sky' and access is null;

-- access is null. Brief AN: Beetle Bailey Slab is new to this series, so both layers were read at the area's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer retu
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_your_brain_on_dougs' and access is null;

-- access is null. Brief AN: Beetle Bailey Slab is new to this series, so both layers were read at the area's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer retu
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_war_on_dougs' and access is null;

-- access is null. Brief AN: Beetle Bailey Slab is new to this series, so both layers were read at the area's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer retu
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_beetle_bailey_p1' and access is null;

-- bolts is empty. MP's protection field: three bolts for the hard climbing. One source (bolts).
update routes set bolts = 3 where id = 'wa_beetle_bailey_slab_beetle_bailey_p1' and bolts is null;

-- gear is empty. MP: three bolts, and small pieces may go in below the first bolt and after the third. One source (rack). It states no sizes, so none are given.
update routes set gear = array['quickdraws','a few small pieces (optional)']::text[] where id = 'wa_beetle_bailey_slab_beetle_bailey_p1' and gear is null;

-- access is null. Brief AN: Beetle Bailey Slab is new to this series, so both layers were read at the area's own coordinate (47.81692,-121.57748) on 2026-12-09: the WA State Parks boundary layer retu
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_beetle_bailey_slab_beetle_bailey_p_1_var' and access is null;

commit;
