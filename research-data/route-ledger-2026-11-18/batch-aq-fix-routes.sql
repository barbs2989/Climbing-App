-- Research batch fixes (2026-11-18): enrich:apply cannot write — routes. Old value in every WHERE.
begin;

-- bolts is empty. MP protection: 13 bolts plus an anchor. Single source.
update routes set bolts = 13 where id = 'wa_walking_legend_wall_levels' and bolts is null;

-- access is null. Brief AQ section 2: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel lay
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_walking_legend_wall_levels' and access is null;

-- gear is empty. MP protection: single rack with slings, doubles in .5-.75 in. Single source (rack); short items only.
update routes set gear = array['single rack','doubles 0.5-0.75 in','slings']::text[] where id = 'wa_walking_legend_wall_exponential_excavation' and gear is null;

-- access is null. Brief AQ section 2: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel lay
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_walking_legend_wall_exponential_excavation' and access is null;

-- bolts is empty. MP protection: 8 bolts to the anchor. Single source.
update routes set bolts = 8 where id = 'wa_walking_legend_wall_slack_action' and bolts is null;

-- access is null. Brief AQ section 2: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel lay
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_walking_legend_wall_slack_action' and access is null;

-- bolts is empty. MP protection: 12 bolts. Single source.
update routes set bolts = 12 where id = 'wa_walking_legend_wall_i_won_the_peter_croft_look_alike_contest_and_all_i_got_' and bolts is null;

-- gear is empty. MP protection: an alpine draw on the 1st or 2nd bolt for drag. Single source (rack).
update routes set gear = array['alpine draw for the 1st or 2nd bolt']::text[] where id = 'wa_walking_legend_wall_i_won_the_peter_croft_look_alike_contest_and_all_i_got_' and gear is null;

-- access is null. Brief AQ section 2: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel lay
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_walking_legend_wall_i_won_the_peter_croft_look_alike_contest_and_all_i_got_' and access is null;

-- gear is empty. MP protection: 7 draws. Single source (rack).
update routes set gear = array['7 quickdraws']::text[] where id = 'wa_walking_legend_wall_finger_my_slot' and gear is null;

-- access is null. Brief AQ section 2: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel lay
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_walking_legend_wall_finger_my_slot' and access is null;

-- anchor is empty. MP protection: all belay stations are bolted with chains. House spelling "Chain anchor". Single source.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_walking_legend_wall_go_pat_go' and anchor is null;

-- gear is empty. MP: pitches 1-4 mostly bolts with supplemental gear to 2 in; pitch 5 gear to 2 in with 3 bolts. Single source (rack).
update routes set gear = array['gear to 2 in','quickdraws']::text[] where id = 'wa_walking_legend_wall_go_pat_go' and gear is null;

-- access is null. Brief AQ section 2: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel lay
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_walking_legend_wall_go_pat_go' and access is null;

-- gear is empty. MP protection: single rack to .75 and some draws. Single source (rack); null-only fill on a variation row.
update routes set gear = array['single rack to 0.75 in','quickdraws']::text[] where id = 'wa_walking_legend_wall_exponential_potential' and gear is null;

-- access is null. Brief AQ section 2: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish County parcel lay
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_walking_legend_wall_exponential_potential' and access is null;

-- pitches 0 is invalid. MP: one 40 ft bolt line to an anchor shared with Huberts Revenge. One length to one anchor.
update routes set pitches = 1 where id = 'wa_drunken_sarahenity' and pitches = 0;

-- bolts is empty. MP protection: three bolts. Single source.
update routes set bolts = 3 where id = 'wa_drunken_sarahenity' and bolts is null;

-- anchor is empty. MP: shares an anchor with Huberts Revenge; Long for Rand's and Huberts Revenge's MP pages call that anchor chains. House spelling. Single publisher.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_drunken_sarahenity' and anchor is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index. Brief AQ sections 2-3: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks bou
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_drunken_sarahenity' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: one 110 ft line of 15 bolts to a chain anchor. One length to one anchor.
update routes set pitches = 1 where id = 'wa_hand_of_doom' and pitches = 0;

-- bolts is empty. MP protection: 15 bolts, chain anchor. Single source.
update routes set bolts = 15 where id = 'wa_hand_of_doom' and bolts is null;

-- anchor is empty. MP protection: chain anchor. House spelling. Single source.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_hand_of_doom' and anchor is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index. Brief AQ sections 2-3: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks bou
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_hand_of_doom' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: a 50 ft gear line to chains (shared with Drunken Sarahenity and Huberts Revenge). One length to one anchor.
update routes set pitches = 1 where id = 'wa_long_for_rand' and pitches = 0;

-- length_m is empty. MP: Trad, 50 ft (15 m). Single source.
update routes set length_m = 15 where id = 'wa_long_for_rand' and length_m is null;

-- anchor is empty. MP: chains shared with Drunken Sarahenity and Huberts Revenge. House spelling. Single source.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_long_for_rand' and anchor is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index. Brief AQ sections 2-3: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks bou
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_long_for_rand' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- pitches 0 is invalid. MP: 50 ft, three bolts to a right-trending crack, then to the chains on top. One length to one anchor.
update routes set pitches = 1 where id = 'wa_huberts_revenge' and pitches = 0;

-- length_m is empty. MP: Trad, 50 ft (15 m). Single source.
update routes set length_m = 15 where id = 'wa_huberts_revenge' and length_m is null;

-- bolts is empty. MP protection: 3 bolts. Single source.
update routes set bolts = 3 where id = 'wa_huberts_revenge' and bolts is null;

-- anchor is empty. MP: chains on top. House spelling. Single source.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_huberts_revenge' and anchor is null;

-- gear is empty. MP protection: 3 bolts, small cams and a #3 Camalot. Single source (rack); #3 is in the Camalot line.
update routes set gear = array['small cams','#3 Camalot']::text[] where id = 'wa_huberts_revenge' and gear is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index. Brief AQ sections 2-3: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks bou
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_huberts_revenge' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- gear is empty. MP protection: 12 draws. Single source (rack).
update routes set gear = array['12 quickdraws']::text[] where id = 'wa_walking_legend' and gear is null;

-- Stale National Forest template (Skykomish RD, Northwest Forest Pass, Mount Persis notes), wrong for Index. Brief AQ sections 2-3: at Walking Legend Wall (47.81721,-121.57599) the WA State Parks bou
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_walking_legend' and access = $q${"fees":"None — no climbing fee (National Forest, not Mount Rainier NP)","notes":"Many of these peaks (Mount Persis, Gunn Peak, Baring Mountain area) sit outside designated wilderness — administratively unrestricted despite serious technical terrain.","permit":"None required.","land_manager":"Mt. Baker-Snoqualmie National Forest (Skykomish Ranger District)","parking_pass":"Northwest Forest Pass or America the Beautiful pass required at developed trailheads."}$q$::jsonb;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_stolen' and access is null;

-- bolts is null. MP protection states '10 bolts and chains'. Single source (locked-1src tier after apply).
update routes set bolts = 10 where id = 'wa_field_of_dreams_stolen' and bolts is null;

-- anchor is null. MP protection: '10 bolts and chains', anchor shared with Stumps Out. House spelling 'Chain anchor'. Single source.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_field_of_dreams_stolen' and anchor is null;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_big_scary_block' and access is null;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_under_moss' and access is null;

-- anchor is null. MP protection: 'Bolts and chains'. House spelling 'Chain anchor'. Single source.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_field_of_dreams_under_moss' and anchor is null;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_stumps_out' and access is null;

-- bolts is null. MP protection states '10 Bolts. Shares an anchor with Stolen.' Single source (locked-1src tier after apply).
update routes set bolts = 10 where id = 'wa_field_of_dreams_stumps_out' and bolts is null;

-- anchor is null. MP: Stumps Out shares its anchor with Stolen, and Stolen's page gives that anchor as chains ('10 bolts and chains. Anchor shared with Stumps Out'). House spelling 'Chain anchor'. Si
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_field_of_dreams_stumps_out' and anchor is null;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_stick_clip' and access is null;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_sentry_box' and access is null;

-- gear is empty. MP protection: 'Gear to 3"'. Short item list. Single source (rack).
update routes set gear = array['gear to 3 in']::text[] where id = 'wa_field_of_dreams_sentry_box' and gear is null;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_project_petzl' and access is null;

-- bolts is null. MP protection states '14 bolts.' Single source (locked-1src tier after apply).
update routes set bolts = 14 where id = 'wa_field_of_dreams_project_petzl' and bolts is null;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_summer_begins' and access is null;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_sensation_station' and access is null;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_keep_it_simple' and access is null;

-- bolts is null. MP protection states '16 bolts.' Single source (locked-1src tier after apply).
update routes set bolts = 16 where id = 'wa_field_of_dreams_keep_it_simple' and bolts is null;

-- access is null. Brief AQ section 2: Field of Dreams (47.81783,-121.57528) reads Forks of the Sky, State Park Property on the WA State Parks boundary layer, and Snohomish County parcel 2710190020010
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_a_frame_in_the_woods' and access is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_trick_or_treat' and access is null;

-- bolts is null. MP protection states 16 bolts. Single source (locked-1src tier after apply).
update routes set bolts = 16 where id = 'wa_field_of_dreams_trick_or_treat' and bolts is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_sauna_time' and access is null;

-- bolts is null. MP protection states 10 bolts. Single source (locked-1src tier after apply).
update routes set bolts = 10 where id = 'wa_field_of_dreams_sauna_time' and bolts is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_finding_your_roots' and access is null;

-- bolts is null. MP protection states 15 bolts. Single source (locked-1src tier after apply).
update routes set bolts = 15 where id = 'wa_field_of_dreams_finding_your_roots' and bolts is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_toes_and_fingernails' and access is null;

-- bolts is null. MP protection states 16 bolts. Single source (locked-1src tier after apply).
update routes set bolts = 16 where id = 'wa_field_of_dreams_toes_and_fingernails' and bolts is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_infinity' and access is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_parole' and access is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_wicked' and access is null;

-- bolts is null. MP protection states '10 bolts and chains'. Single source (locked-1src tier after apply).
update routes set bolts = 10 where id = 'wa_field_of_dreams_wicked' and bolts is null;

-- anchor is null. MP protection states '10 bolts and chains'. 'Chain anchor' is the house spelling.
update routes set anchor = $q$Chain anchor$q$ where id = 'wa_field_of_dreams_wicked' and anchor is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_to_be_or_not_to_be' and access is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_nothing_lasts_but_nothing_is_lost' and access is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_battle_of_the_dougs' and access is null;

-- access is null. Brief AQ section 2: at Field of Dreams' own coordinate (47.81783,-121.57528) the WA State Parks boundary layer returns Forks of the Sky, State Park Property, and the Snohomish Count
update routes set access = $q${"land_manager":"Washington State Parks (Forks of the Sky State Park)"}$q$::jsonb where id = 'wa_field_of_dreams_open_roof_project' and access is null;

commit;
