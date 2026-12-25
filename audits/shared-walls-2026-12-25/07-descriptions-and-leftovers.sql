-- descriptions that counted climbs which have moved, and the climbs the importer cannot add (below 5.x, or no wall of ours).
begin;
set local statement_timeout='110s';
set local catalog.allow_duplicate='on';
create temp table b(id text, old text, new text) on commit drop;
insert into b values
('al_grotto','about ten sport routes, a few trad lines, and several boulder problems from easy to fairly hard','mostly sport routes with a few trad lines'),
('al_turtle_rock','about a dozen bolted sport lines with ten trad routes','bolted sport lines and trad routes'),
('ar_north_forty_routes','More than 160 routes line','Well over a hundred routes line'),
('az_east_face_4','Raven C’s East Face has 13 routes, mixing','Raven C’s East Face mixes'),
('az_north_face_the','Grades here run from roughly 5.6 to the 5.10 range. ',''),
('az_o_neill_butte','A 3-route trad area, with grades from 5.5 to 5.9.','A small trad area on O''Neill Butte in the Grand Canyon.'),
('az_ravens_the_climbs','A 19-route list for The Ravens, with 14 sport climbs and five trad routes. Grades range from 5.7 to 5.13-, with most climbs in the 5.10 to 5.11+ range.','Climbs at The Ravens that are not yet placed on one of its walls.'),
('az_south_face_the','There are nine routes from 5.10 to 5.12: seven trad, one sport and one top-rope. ',''),
('az_west_face_2','A 1-route sport area, with grades from 5.11c to 5.11c.','The west face of Raven A, one of The Ravens on Mount Lemmon.'),
('ca_brit_corridor','its monzogranite walls hold nine routes, six of them traditional and three bolted. Most of the climbing sits at 5.10, with one climb in the 5.11 range and a few easier options near 5.4 to 5.8, including some two-pitch lines.','its walls are monzogranite.'),
('ca_buttress_of_cracks_left_side','Around 26 routes here are','The routes here are'),
('ca_cap_rock_north_face','Almost all of the twenty climbs here','Almost all of the climbs here'),
('ca_cool_dome','with eleven routes, mostly trad plus a few bolted lines. Grades cluster around 5.9 and 5.10, with a handful of easier climbs and one 5.11.','with a handful of routes.'),
('ca_east_face_17',', and the grades run from easy fifth class up to about 5.10, with most lines in the 5.7 range, so it suits parties comfortable on moderate alpine rock',''),
('ca_larry_flynt_memorial_boulder','Most of the ten routes here are short boulder problems, from VB up to about V4, plus three easy trad lines in the 5.5 to 5.7 range.','The climbs here are short boulder problems, from VB up to about V4.'),
('ca_lower_flumes_formation','It holds 16 climbs, mostly','The climbs are mostly'),
('ca_main_wall_11',', and a handful of bolted lines sit on the Tombstone Buttress',''),
('ca_main_wall_7','The wall holds 23 routes, a little over half traditional and the rest bolted, most of them one to three pitches.','The wall mixes trad and bolted routes, most of them one to three pitches.'),
('ca_north_face_the','It holds fourteen trad lines,','It holds trad lines,'),
('ca_tombstone','There are five routes in all: three trad lines, one sport route and one boulder problem. The roped climbs run from 5.8 up into the 5.10 range, and the boulder problem is V2. ',''),
('ca_twin_towers','All 13 routes are sport, and the grades lean hard: one 5.9, nine at 5.11 and three at 5.12.','Every route is sport, and the grades lean hard.'),
('ca_upper_tier_5','All twenty-nine climbs are bolted','The climbs are bolted'),
('co_broomfield','A 19-entry sandstone climbing area in Broomfield with bouldering and traditional options.','A small climbing area in Broomfield.'),
('co_diamond_head','Of its 17 climbs, most are traditional routes from easy fifth class to the low 5.12s, with a few boulder problems and some top-rope options.','Most of its climbs are traditional routes from easy fifth class to the low 5.12s, with some top-rope options.'),
('co_main_wall_7','A granite climbing area in the Roughneck Area of Staunton State Park, with bouldering, sport, and traditional routes. The sector contains 45 listed entries; parking','The main wall of the Roughneck Area in Staunton State Park, on granite. Parking'),
('co_seal_rock_climbs','Roughly two thirds of the seventeen routes are sport, and many of them sit at 5.13 and 5.14, with a smaller group from 5.9 to 5.12. ',''),
('co_split_rock','There are nine climbs: seven trad routes, one sport route and one V1 boulder problem. The roped grades','The climbs are nearly all trad, and the roped grades'),
('co_terra_tower_crag','Counting the lines on the neighboring tower, there are nine routes from 5.9 to 5.12, and more than half are 5.11. ',''),
('ct_lower','There are five problems here, ranging from V2 to V5, with most around V3. ',''),
('md_cave_the',' There are five problems, running from V2 to V9.',''),
('nc_test_pilots_buttress','Almost everything is trad, with a single sport route, and the grades','Almost everything is trad, and the grades'),
('nm_aspen_alley','It holds about fourteen lines, a blend of gear routes, bolted sport climbs and a few boulder problems, so it suits a short session.','It holds a blend of gear routes and bolted sport climbs, so it suits a short session.'),
('nm_aspen_alley',', and the boulder problems run from V2 to V5',''),
('nv_angel_food_wall','It holds nineteen trad routes, mostly','It holds trad routes, mostly'),
('nv_little_springs_crag','A dozen sport and trad routes are split','Sport and trad routes are split'),
('nv_seraphim_wall','All fifteen routes are trad','The routes are trad'),
('nv_snake_eyes_wall','It has seven climbs, a mix of roped routes and boulder problems.','It has a few roped routes.'),
('nv_sunny_and_steep','Nineteen bolted routes of','Bolted routes of'),
('sd_middle_marker_area','Eighteen routes mix sport (11) and trad (7), so','The routes mix sport and trad, so'),
('ut_ewe_wall','Fourteen bolted lines are split','Bolted lines are split'),
('ut_moon_lake',', and a scatter of boulder problems sits along the trail below, mostly V1 and V2 with a few much harder ones up to V7',''),
('ut_diamond_the',', with a few boulder problems rounding out the mix',''),
('wa_black_power','An east-facing one-route traditional climbing area','An east-facing traditional climbing area'),
('wa_d_dog_house','A one-route basalt sport climbing area','A basalt climbing area'),
('wa_hen_house','Of the 18 routes, 16 are sport and two are trad. A few easier','Most of the routes are sport. A few easier'),
('wa_main_wall_7','Roughly fifty climbs, mostly','The climbs are mostly'),
('wi_main_cliff_west','The face has a lower and an upper tier and holds 23 problems and routes: a mix of low-grade trad and top-rope lines, plus eight boulder problems running from easy to V7, mostly V1 to V5.','The face mixes low-grade trad and top-rope lines with boulder problems.');
do $$ declare n int; begin select count(*) into n from b join areas a on a.id=b.id and position(b.old in a.blurb)>0; if n<>47 then raise exception '% of 47 descriptions read as planned: missing %', n, (select string_agg(b.id,',') from b join areas a on a.id=b.id where position(b.old in a.blurb)=0); end if; end $$;
update areas set blurb=btrim(replace(blurb,'about ten sport routes, a few trad lines, and several boulder problems from easy to fairly hard','mostly sport routes with a few trad lines')) where id='al_grotto';
update areas set blurb=btrim(replace(blurb,'about a dozen bolted sport lines with ten trad routes','bolted sport lines and trad routes')) where id='al_turtle_rock';
update areas set blurb=btrim(replace(blurb,'More than 160 routes line','Well over a hundred routes line')) where id='ar_north_forty_routes';
update areas set blurb=btrim(replace(blurb,'Raven C’s East Face has 13 routes, mixing','Raven C’s East Face mixes')) where id='az_east_face_4';
update areas set blurb=btrim(replace(blurb,'Grades here run from roughly 5.6 to the 5.10 range. ','')) where id='az_north_face_the';
update areas set blurb=btrim(replace(blurb,'A 3-route trad area, with grades from 5.5 to 5.9.','A small trad area on O''Neill Butte in the Grand Canyon.')) where id='az_o_neill_butte';
update areas set blurb=btrim(replace(blurb,'A 19-route list for The Ravens, with 14 sport climbs and five trad routes. Grades range from 5.7 to 5.13-, with most climbs in the 5.10 to 5.11+ range.','Climbs at The Ravens that are not yet placed on one of its walls.')) where id='az_ravens_the_climbs';
update areas set blurb=btrim(replace(blurb,'There are nine routes from 5.10 to 5.12: seven trad, one sport and one top-rope. ','')) where id='az_south_face_the';
update areas set blurb=btrim(replace(blurb,'A 1-route sport area, with grades from 5.11c to 5.11c.','The west face of Raven A, one of The Ravens on Mount Lemmon.')) where id='az_west_face_2';
update areas set blurb=btrim(replace(blurb,'its monzogranite walls hold nine routes, six of them traditional and three bolted. Most of the climbing sits at 5.10, with one climb in the 5.11 range and a few easier options near 5.4 to 5.8, including some two-pitch lines.','its walls are monzogranite.')) where id='ca_brit_corridor';
update areas set blurb=btrim(replace(blurb,'Around 26 routes here are','The routes here are')) where id='ca_buttress_of_cracks_left_side';
update areas set blurb=btrim(replace(blurb,'Almost all of the twenty climbs here','Almost all of the climbs here')) where id='ca_cap_rock_north_face';
update areas set blurb=btrim(replace(blurb,'with eleven routes, mostly trad plus a few bolted lines. Grades cluster around 5.9 and 5.10, with a handful of easier climbs and one 5.11.','with a handful of routes.')) where id='ca_cool_dome';
update areas set blurb=btrim(replace(blurb,', and the grades run from easy fifth class up to about 5.10, with most lines in the 5.7 range, so it suits parties comfortable on moderate alpine rock','')) where id='ca_east_face_17';
update areas set blurb=btrim(replace(blurb,'Most of the ten routes here are short boulder problems, from VB up to about V4, plus three easy trad lines in the 5.5 to 5.7 range.','The climbs here are short boulder problems, from VB up to about V4.')) where id='ca_larry_flynt_memorial_boulder';
update areas set blurb=btrim(replace(blurb,'It holds 16 climbs, mostly','The climbs are mostly')) where id='ca_lower_flumes_formation';
update areas set blurb=btrim(replace(blurb,', and a handful of bolted lines sit on the Tombstone Buttress','')) where id='ca_main_wall_11';
update areas set blurb=btrim(replace(blurb,'The wall holds 23 routes, a little over half traditional and the rest bolted, most of them one to three pitches.','The wall mixes trad and bolted routes, most of them one to three pitches.')) where id='ca_main_wall_7';
update areas set blurb=btrim(replace(blurb,'It holds fourteen trad lines,','It holds trad lines,')) where id='ca_north_face_the';
update areas set blurb=btrim(replace(blurb,'There are five routes in all: three trad lines, one sport route and one boulder problem. The roped climbs run from 5.8 up into the 5.10 range, and the boulder problem is V2. ','')) where id='ca_tombstone';
update areas set blurb=btrim(replace(blurb,'All 13 routes are sport, and the grades lean hard: one 5.9, nine at 5.11 and three at 5.12.','Every route is sport, and the grades lean hard.')) where id='ca_twin_towers';
update areas set blurb=btrim(replace(blurb,'All twenty-nine climbs are bolted','The climbs are bolted')) where id='ca_upper_tier_5';
update areas set blurb=btrim(replace(blurb,'A 19-entry sandstone climbing area in Broomfield with bouldering and traditional options.','A small climbing area in Broomfield.')) where id='co_broomfield';
update areas set blurb=btrim(replace(blurb,'Of its 17 climbs, most are traditional routes from easy fifth class to the low 5.12s, with a few boulder problems and some top-rope options.','Most of its climbs are traditional routes from easy fifth class to the low 5.12s, with some top-rope options.')) where id='co_diamond_head';
update areas set blurb=btrim(replace(blurb,'A granite climbing area in the Roughneck Area of Staunton State Park, with bouldering, sport, and traditional routes. The sector contains 45 listed entries; parking','The main wall of the Roughneck Area in Staunton State Park, on granite. Parking')) where id='co_main_wall_7';
update areas set blurb=btrim(replace(blurb,'Roughly two thirds of the seventeen routes are sport, and many of them sit at 5.13 and 5.14, with a smaller group from 5.9 to 5.12. ','')) where id='co_seal_rock_climbs';
update areas set blurb=btrim(replace(blurb,'There are nine climbs: seven trad routes, one sport route and one V1 boulder problem. The roped grades','The climbs are nearly all trad, and the roped grades')) where id='co_split_rock';
update areas set blurb=btrim(replace(blurb,'Counting the lines on the neighboring tower, there are nine routes from 5.9 to 5.12, and more than half are 5.11. ','')) where id='co_terra_tower_crag';
update areas set blurb=btrim(replace(blurb,'There are five problems here, ranging from V2 to V5, with most around V3. ','')) where id='ct_lower';
update areas set blurb=btrim(replace(blurb,' There are five problems, running from V2 to V9.','')) where id='md_cave_the';
update areas set blurb=btrim(replace(blurb,'Almost everything is trad, with a single sport route, and the grades','Almost everything is trad, and the grades')) where id='nc_test_pilots_buttress';
update areas set blurb=btrim(replace(blurb,'It holds about fourteen lines, a blend of gear routes, bolted sport climbs and a few boulder problems, so it suits a short session.','It holds a blend of gear routes and bolted sport climbs, so it suits a short session.')) where id='nm_aspen_alley';
update areas set blurb=btrim(replace(blurb,', and the boulder problems run from V2 to V5','')) where id='nm_aspen_alley';
update areas set blurb=btrim(replace(blurb,'It holds nineteen trad routes, mostly','It holds trad routes, mostly')) where id='nv_angel_food_wall';
update areas set blurb=btrim(replace(blurb,'A dozen sport and trad routes are split','Sport and trad routes are split')) where id='nv_little_springs_crag';
update areas set blurb=btrim(replace(blurb,'All fifteen routes are trad','The routes are trad')) where id='nv_seraphim_wall';
update areas set blurb=btrim(replace(blurb,'It has seven climbs, a mix of roped routes and boulder problems.','It has a few roped routes.')) where id='nv_snake_eyes_wall';
update areas set blurb=btrim(replace(blurb,'Nineteen bolted routes of','Bolted routes of')) where id='nv_sunny_and_steep';
update areas set blurb=btrim(replace(blurb,'Eighteen routes mix sport (11) and trad (7), so','The routes mix sport and trad, so')) where id='sd_middle_marker_area';
update areas set blurb=btrim(replace(blurb,'Fourteen bolted lines are split','Bolted lines are split')) where id='ut_ewe_wall';
update areas set blurb=btrim(replace(blurb,', and a scatter of boulder problems sits along the trail below, mostly V1 and V2 with a few much harder ones up to V7','')) where id='ut_moon_lake';
update areas set blurb=btrim(replace(blurb,', with a few boulder problems rounding out the mix','')) where id='ut_diamond_the';
update areas set blurb=btrim(replace(blurb,'An east-facing one-route traditional climbing area','An east-facing traditional climbing area')) where id='wa_black_power';
update areas set blurb=btrim(replace(blurb,'A one-route basalt sport climbing area','A basalt climbing area')) where id='wa_d_dog_house';
update areas set blurb=btrim(replace(blurb,'Of the 18 routes, 16 are sport and two are trad. A few easier','Most of the routes are sport. A few easier')) where id='wa_hen_house';
update areas set blurb=btrim(replace(blurb,'Roughly fifty climbs, mostly','The climbs are mostly')) where id='wa_main_wall_7';
update areas set blurb=btrim(replace(blurb,'The face has a lower and an upper tier and holds 23 problems and routes: a mix of low-grade trad and top-rope lines, plus eight boulder problems running from easy to V7, mostly V1 to V5.','The face mixes low-grade trad and top-rope lines with boulder problems.')) where id='wi_main_cliff_west';
update areas n set blurb=btrim(replace(o.blurb,' and a smaller set of boulder problems from V0 to V5','')) from areas o where n.id='qc_la_source' and o.id='qc_la_source_bouldering';
update areas set blurb='The boulder problems beside the La Source cliff in the Kékéko hills of Abitibi, near Rouyn-Noranda.' where id='qc_la_source_bouldering';
create temp table m(id text primary key, a text, b text) on commit drop;
insert into m values ('ca_bolt_filcher','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_chancroid','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_double_cracks_2','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_enter_sandman_2','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_glob_of_shit','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_rectalphobiac','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_ribbed_for_comfort','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_rigormorris','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_skillsaw_gourmet','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_spung_lick_a_litus','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_summit_rock_climbs_the_bulging_crack','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_the_molar_2','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_the_roof_crack','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_tree_surgeon','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_university_of_santa_clara_practice_climb_1','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_wide_crack_2','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_worm_belly','ca_summit_rock_climbs','ca_lower_tier_10'), ('ca_planetismal','ca_wheelbarrow_rock','ca_disaster_dome'), ('ca_group_campsite_4_climbs_sunnyside_up','ca_group_campsite_4_climbs','ca_sunnyside_face'), ('ca_group_campsite_4_climbs_where_sheep_ran_scared','ca_group_campsite_4_climbs','ca_sunnyside_face'), ('ca_sunnyside_campground','ca_group_campsite_4_climbs','ca_sunnyside_face'), ('ca_tequila_til_sunday','ca_group_campsite_4_climbs','ca_sunnyside_face'), ('ca_incredible_shrinking_nose','ca_candlestein_pass_climbs','ca_laurel_s_nose'), ('wa_cube_traverse','wa_clamshell_cave_climbs','wa_the_cube_2'), ('wa_the_cube','wa_clamshell_cave_climbs','wa_the_cube_2'), ('wa_rubik_s_arete','wa_clamshell_cave_climbs','wa_the_cube_2'), ('wa_shallow','wa_clamshell_cave_climbs','wa_the_cube_2'), ('wa_the_segment','wa_clamshell_cave_climbs','wa_the_cube_2'), ('wa_tron','wa_ice_cube','wa_the_cube_2'), ('ca_main_line','ca_west_wall','ca_tombstone_buttress'), ('ca_magnum_force','ca_west_wall','ca_tombstone_buttress'), ('ca_main_vein_2','ca_west_wall','ca_tombstone_buttress'), ('ca_uncertainty_principle_3','ca_east_wall_north_end_diamond_dogs_area','ca_east_wall_inner_exorcist_area');
do $$ declare n int; begin select count(*) into n from m join routes r on r.id=m.id and r.area_id=m.a; if n<>33 then raise exception '% of 33 in place', n; end if; end $$;
update routes r set area_id=m.b, sort_order=null from m where r.id=m.id and r.area_id=m.a;
update routes set overview='A V0 boulder problem on The Cube at Clamshell Cave in Icicle Creek.', approach='Use established local access to Clamshell Cave; check current trail and road conditions.', location='The Cube, Clamshell Cave, Icicle Creek, Washington' where id='wa_tron';
insert into areas (id,name,parent_id,area_type,region,lat,lng) values
 ('co_panther_point','Panther Point','co_william_s_canyon','crag','Colorado',38.88932,-104.91708),
 ('ut_mexican_mountain','Mexican Mountain','ut_mexican_mountain_road_area','crag','Utah',39.00745,-110.46751);
insert into routes (id,area_id,name,discipline,disciplines,grade,grade_system,grade_num,pitches,length_m,lat,lng,fa,sort_order,auto_generated) values
 ('ca_sea_spray_rock_east_face_right','ca_sea_spray_rock','East Face Right','trad','["trad"]','Easy 5th','yds',5,1,14,33.73876,-118.40293,null,1,false),
 ('ca_sea_spray_rock_west_face','ca_sea_spray_rock','West Face','toprope','["toprope"]','Easy 5th','yds',5,1,11,33.73876,-118.40293,null,2,false),
 ('ut_mexican_mountain_standard_route','ut_mexican_mountain','Standard Route','trad','["trad"]','Easy 5th','yds',5,4,576,39.00745,-110.46751,null,1,false),
 ('ma_bunyan_mountain_bunyan_crack','ma_bunyan_mountain','Bunyan Crack','trad','["trad","toprope"]','5.9','yds',9,1,12,42.13486,-72.32468,'Sam Slater and Mark Bourque, 1979',null,false),
 ('ma_bunyan_mountain_left_hook','ma_bunyan_mountain','Left Hook','trad','["trad","toprope"]','5.7+','yds',7,1,12,42.13486,-72.32468,null,null,false);
commit;
