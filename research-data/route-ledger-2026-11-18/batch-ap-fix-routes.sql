-- Research batch fixes (2026-11-18): enrich:apply cannot write — routes. Old value in every WHERE.
begin;

-- access is null. Brief AP section 2: Lower Tiki Heads (47.81672,-121.57688) sits about 30 m from Beetle Bailey Slab (47.81692,-121.57748), where batch AN read both layers on 2026-12-09: the WA State
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_tiki_heads_training_wheels' and access is null;

-- bolts is empty. MP protection states '9 bolts OR gear to #5'. Single source (locked-1src tier after apply).
update routes set bolts = 9 where id = 'wa_lower_tiki_heads_training_wheels' and bolts is null;

-- access is null. Brief AP section 2: Lower Tiki Heads (47.81672,-121.57688) sits about 30 m from Beetle Bailey Slab (47.81692,-121.57748), where batch AN read both layers on 2026-12-09: the WA State
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_tiki_heads_bubble_bath' and access is null;

-- bolts is empty. MP protection states '10 bolts and your anchor system'. Single source (locked-1src tier after apply).
update routes set bolts = 10 where id = 'wa_lower_tiki_heads_bubble_bath' and bolts is null;

-- access is null. Brief AP section 2: Lower Tiki Heads (47.81672,-121.57688) sits about 30 m from Beetle Bailey Slab (47.81692,-121.57748), where batch AN read both layers on 2026-12-09: the WA State
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_tiki_heads_indexery' and access is null;

-- anchor is empty. MP says the route gets you to the chains. House spelling 'Chain anchor'. Single source.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_lower_tiki_heads_indexery' and anchor is null;

-- gear is empty. MP protection: 10 QDs. Single source (rack).
update routes set gear = array['10 quickdraws']::text[] where id = 'wa_lower_tiki_heads_indexery' and gear is null;

-- access is null. Brief AP section 2: Lower Tiki Heads (47.81672,-121.57688) sits about 30 m from Beetle Bailey Slab (47.81692,-121.57748), where batch AN read both layers on 2026-12-09: the WA State
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_lower_tiki_heads_rush_me_through_hell_so_i_can_meet_my_new_best_friends_' and access is null;

-- bolts is empty. MP protection states 11 bolts. Single source (locked-1src tier after apply).
update routes set bolts = 11 where id = 'wa_lower_tiki_heads_rush_me_through_hell_so_i_can_meet_my_new_best_friends_' and bolts is null;

-- gear is empty. MP protection: 11 bolts plus 3 or 4 slings to extend and cut drag. Single source (rack).
update routes set gear = array['quickdraws','3-4 slings to reduce rope drag']::text[] where id = 'wa_lower_tiki_heads_rush_me_through_hell_so_i_can_meet_my_new_best_friends_' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits about 30 m from Beetle Bailey Slab (47.81692,-121.57748), where batch AN read both layers on 2026-12-09: the WA State Parks
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_the_scariest_most_dangerous_climb_in_the_world' and access is null;

-- bolts is empty. MP states 12 bolts protect the 120 ft route. Single source (locked-1src tier after apply).
update routes set bolts = 12 where id = 'wa_tiki_heads_the_scariest_most_dangerous_climb_in_the_world' and bolts is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits about 30 m from Beetle Bailey Slab (47.81692,-121.57748), where batch AN read both layers on 2026-12-09: the WA State Parks
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_3_seconds_to_disappointment_a_k_a_chase_s_route' and access is null;

-- gear is empty. MP protection: 10 QDs. Single source (rack).
update routes set gear = array['10 quickdraws']::text[] where id = 'wa_tiki_heads_3_seconds_to_disappointment_a_k_a_chase_s_route' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits about 30 m from Beetle Bailey Slab (47.81692,-121.57748), where batch AN read both layers on 2026-12-09: the WA State Parks
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_twist_my_tea_short' and access is null;

-- gear is empty. MP protection: 11 QDs. Single source (rack).
update routes set gear = array['11 quickdraws']::text[] where id = 'wa_tiki_heads_twist_my_tea_short' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits about 30 m from Beetle Bailey Slab (47.81692,-121.57748), where batch AN read both layers on 2026-12-09: the WA State Parks
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_twist_my_tea_full' and access is null;

-- gear is empty. MP protection: 12 QDs with optional cams .2-.4 (matches the stored detailed_rack). Single source (rack).
update routes set gear = array['12 quickdraws','cams 0.2-0.4 (optional)']::text[] where id = 'wa_tiki_heads_twist_my_tea_full' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits about 30 m from Beetle Bailey Slab (47.81692,-121.57748), where batch AN read both layers on 2026-12-09: the WA State Parks
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_humuhumunukunukua_pua_a' and access is null;

-- gear is empty. MP: 12 QDs, about 15 draws/runners if linking pitches. Single source (rack).
update routes set gear = array['12 quickdraws','extra runners to link pitches']::text[] where id = 'wa_tiki_heads_humuhumunukunukua_pua_a' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits 30 m from Beetle Bailey Slab, whose own coordinate (47.81692,-121.57748) reads Forks of the Sky State Park on the WA State 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_hula_boys' and access is null;

-- gear is empty. MP protection: 10 quickdraws. Single source (rack).
update routes set gear = array['10 quickdraws']::text[] where id = 'wa_tiki_heads_hula_boys' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits 30 m from Beetle Bailey Slab, whose own coordinate (47.81692,-121.57748) reads Forks of the Sky State Park on the WA State 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_hyperbole_will_kill_us_all' and access is null;

-- gear is empty. MP protection: 9 quickdraws. Single source (rack).
update routes set gear = array['9 quickdraws']::text[] where id = 'wa_tiki_heads_hyperbole_will_kill_us_all' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits 30 m from Beetle Bailey Slab, whose own coordinate (47.81692,-121.57748) reads Forks of the Sky State Park on the WA State 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_hoein_and_blowin' and access is null;

-- gear is empty. MP protection: quickdraws (no count). Single source (rack).
update routes set gear = array['quickdraws']::text[] where id = 'wa_tiki_heads_hoein_and_blowin' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits 30 m from Beetle Bailey Slab, whose own coordinate (47.81692,-121.57748) reads Forks of the Sky State Park on the WA State 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_maka_ihe_tip_of_the_spear' and access is null;

-- gear is empty. MP protection: quickdraws and some runners. Single source (rack).
update routes set gear = array['quickdraws','slings']::text[] where id = 'wa_tiki_heads_maka_ihe_tip_of_the_spear' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits 30 m from Beetle Bailey Slab, whose own coordinate (47.81692,-121.57748) reads Forks of the Sky State Park on the WA State 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_totally_worth_it' and access is null;

-- gear is empty. MP protection: 10 quickdraws plus your own anchor system. Single source (rack).
update routes set gear = array['10 quickdraws','anchor-building gear']::text[] where id = 'wa_tiki_heads_totally_worth_it' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits 30 m from Beetle Bailey Slab, whose own coordinate (47.81692,-121.57748) reads Forks of the Sky State Park on the WA State 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_maka_tiki_the_tiki_face' and access is null;

-- gear is empty. MP protection: 5 quickdraws and 5 extended quickdraws. Single source (rack).
update routes set gear = array['5 quickdraws','5 extended quickdraws']::text[] where id = 'wa_tiki_heads_maka_tiki_the_tiki_face' and gear is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits 30 m from Beetle Bailey Slab, whose own coordinate (47.81692,-121.57748) reads Forks of the Sky State Park on the WA State 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_ao_ao_hema_o_ka_maka_tiki' and access is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits 30 m from Beetle Bailey Slab, whose own coordinate (47.81692,-121.57748) reads Forks of the Sky State Park on the WA State 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_lying_lycra_piggies' and access is null;

-- access is null. Brief AP section 2: Tiki Heads (47.81683,-121.57769) sits 30 m from Beetle Bailey Slab, whose own coordinate (47.81692,-121.57748) reads Forks of the Sky State Park on the WA State 
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_tiki_heads_the_big_kahuna' and access is null;

-- gear is empty. MP protection: 10 quickdraws. Single source (rack).
update routes set gear = array['10 quickdraws']::text[] where id = 'wa_tiki_heads_the_big_kahuna' and gear is null;

-- pitches 0 is invalid. MP: the line climbs a wide rightward crack, then joins Mean Mug's blocks and slab to the top; a single rappel reaches the ground. One length to one anchor (the top chains it s
update routes set pitches = 1 where id = 'wa_banana_hammock' and pitches = 0;

-- gear is null. MP lists a standard rack to 3 in with 4-5 in cams optional; short items only.
update routes set gear = array['standard rack to 3 in','4-5 in cams optional']::text[] where id = 'wa_banana_hammock' and gear is null;

-- Stale National Forest access template; The Wart is not National Forest land. Neither the State Parks boundary layer nor the Snohomish County parcel layer covers the crag (unparcelled strip between 
update routes set access = null where id = 'wa_banana_hammock' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: start on Mean Mug (or Banana Hammock), traverse right onto a slabby ramp, crux at a small roof, then easier ground to a bolted anchor. One length to one anchor.
update routes set pitches = 1 where id = 'wa_freight_night' and pitches = 0;

-- anchor is null. MP's description ends at a 'bolted anchor'. 'Bolted anchor' is a house spelling (stored on 26 routes).
update routes set anchor = $q$Bolted anchor$q$ where id = 'wa_freight_night' and anchor is null;

-- gear is null. MP: standard rack from small nuts to .75 in, a good selection of small nuts and cams to push the grade, bigger gear for the Banana Hammock start. Short items only.
update routes set gear = array['small nuts','cams to 0.75 in','bigger gear if starting on Banana Hammock']::text[] where id = 'wa_freight_night' and gear is null;

-- Stale National Forest access template; The Wart is not National Forest land. Neither the State Parks boundary layer nor the Snohomish County parcel layer covers the crag (unparcelled strip between 
update routes set access = null where id = 'wa_freight_night' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: 110 ft from a right-facing chimney up blocks, small cracks and a bolted slab to a two-bolt anchor below the tree. One length to one anchor.
update routes set pitches = 1 where id = 'wa_mean_mug' and pitches = 0;

-- length_m is null. MP states 110 ft (33.5 m), rounded as batch AN did for 110 ft.
update routes set length_m = 34 where id = 'wa_mean_mug' and length_m is null;

-- gear is null. MP: single rack to 1 in (one bolt protects the slab crux).
update routes set gear = array['single rack to 1 in']::text[] where id = 'wa_mean_mug' and gear is null;

-- Stale National Forest access template; The Wart is not National Forest land. Neither the State Parks boundary layer nor the Snohomish County parcel layer covers the crag (unparcelled strip between 
update routes set access = null where id = 'wa_mean_mug' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 counts as unfilled. MP: a 60 ft left-facing corner with an anchor at the top (the variation page sends climbers up Compound W's upper section 'to the anchor'). One length to one anchor.
update routes set pitches = 1 where id = 'wa_compound_w' and pitches = 0;

-- length_m is null. MP states 60 ft (18 m).
update routes set length_m = 18 where id = 'wa_compound_w' and length_m is null;

-- gear is null. MP: single rack to 3 in.
update routes set gear = array['single rack to 3 in']::text[] where id = 'wa_compound_w' and gear is null;

-- Stale National Forest access template; The Wart is not National Forest land. Neither the State Parks boundary layer nor the Snohomish County parcel layer covers the crag (unparcelled strip between 
update routes set access = null where id = 'wa_compound_w' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. This is a variation start with no anchor of its own: MP says it starts 5 ft right of Compound W, traverses under a roof and up a thin crack, then follows Compound W's upper se
update routes set pitches = null where id = 'wa_compound_w_variation' and pitches = 0;

-- gear is null. MP: thin gear.
update routes set gear = array['thin gear']::text[] where id = 'wa_compound_w_variation' and gear is null;

-- Stale National Forest access template; The Wart is not National Forest land. Neither the State Parks boundary layer nor the Snohomish County parcel layer covers the crag (unparcelled strip between 
update routes set access = null where id = 'wa_compound_w_variation' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 counts as unfilled. MP: 100 ft from the ground via a large ledge up the crack to the top, where rap hangers let you rappel the route. One length to one anchor.
update routes set pitches = 1 where id = 'wa_smiley_kylee' and pitches = 0;

-- length_m is null. MP states 100 ft (30 m).
update routes set length_m = 30 where id = 'wa_smiley_kylee' and length_m is null;

-- gear is null. MP: standard rack to 3 in plus additional small cams and nuts.
update routes set gear = array['standard rack to 3 in','extra small cams and nuts']::text[] where id = 'wa_smiley_kylee' and gear is null;

-- Stale National Forest access template; The Wart is not National Forest land. Neither the State Parks boundary layer nor the Snohomish County parcel layer covers the crag (unparcelled strip between 
update routes set access = null where id = 'wa_smiley_kylee' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

commit;
