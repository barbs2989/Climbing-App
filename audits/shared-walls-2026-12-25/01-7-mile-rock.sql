-- 01-7-mile-rock: climbs filed on a wall they are not on go to their own wall. Undo: undo-01-7-mile-rock.json
begin;
set local statement_timeout='110s';
create temp table m(id text primary key, a text not null, b text not null) on commit drop;
insert into m values
  ('wa_main_wall_3_cockroach', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_main_wall_3_harsh_reality', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_main_wall_3_the_idiot_box', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_main_wall_3_pissing_in_the_wind', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_main_wall_3_seam_s_alright', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_main_wall_3_second_dose', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_main_wall_3_sundeck_direct', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_main_wall_3_twitterpated', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_main_wall_3_unemployment_line', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_alimony_blues', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_b_s_knees', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_clay_pigeon', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_eyeliner', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_high_exposure', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_hip_fracture', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_irish_spring', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_join_the_club', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_lipstick', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_nosferatu', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_outsourced', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_phobics_of_tradgedy', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_pickles_for_pod', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_pocket_full_of_dragons', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_ragged_old_flag', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_rainshadow_crack_dallas_memorial_route', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_red_panda', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_right_on', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_scarface_2', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_scrub_tech', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_slippter_crack', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_snugglefuk', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_social_distancing', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_sweet_and_sour', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_the_missing_lynx', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_the_poop_deck', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_worth_the_wait', 'wa_main_wall_3', 'wa_main_wall_15'),
  ('wa_xin', 'wa_main_wall_3', 'wa_main_wall_15');
do $$ declare n int; begin select count(*) into n from m join routes r on r.id=m.id and r.area_id=m.a; if n<>37 then raise exception '% of 37 climbs are where the plan read them', n; end if; end $$;
-- each new wall was read against its Mountain Project page and its would-be twins
set local catalog.allow_duplicate='on';
insert into areas (id,name,parent_id,area_type,region,lat,lng,rock,rock_basis) values
  ('wa_main_wall_15', 'Main Wall', 'wa_7_mile_rock', 'crag', 'Washington', 48.46714, -121.96392, 'amphibolite', 'mapped');
update routes r set area_id=m.b, sort_order=null from m where r.id=m.id and r.area_id=m.a;
update routes set overview='A 5.10c trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_main_wall_3_cockroach';
update routes set overview='A 5.12a trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_main_wall_3_harsh_reality';
update routes set overview='A 5.11d trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_main_wall_3_the_idiot_box';
update routes set overview='A 5.9+ trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_main_wall_3_pissing_in_the_wind';
update routes set overview='A 5.11a trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_main_wall_3_seam_s_alright';
update routes set overview='A 5.11+ trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_main_wall_3_second_dose';
update routes set overview='A 5.9+ trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_main_wall_3_sundeck_direct';
update routes set overview='A 5.9 sport climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_main_wall_3_twitterpated';
update routes set location='Main Wall, 7 Mile Rock, Washington', rock='amphibolite' where id='wa_main_wall_3_unemployment_line';
update routes set overview='A 5.9 sport climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_alimony_blues';
update routes set overview='A 5.10c/d sport climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_b_s_knees';
update routes set overview='A 5.8 trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_clay_pigeon';
update routes set overview='A 5.10d trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_eyeliner';
update routes set overview='A 5.9 trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_high_exposure';
update routes set overview='A 5.9+ PG13 trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_hip_fracture';
update routes set overview='A 5.11a trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_irish_spring';
update routes set overview='A 5.10d trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_join_the_club';
update routes set overview='A 5.11b trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_lipstick';
update routes set overview='A 5.10d trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_nosferatu';
update routes set overview='A 5.12a trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_outsourced';
update routes set overview='A 5.10a PG13 trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_phobics_of_tradgedy';
update routes set overview='A 5.10b trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_pickles_for_pod';
update routes set overview='A 5.9 trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_pocket_full_of_dragons';
update routes set overview='A 5.11c sport climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_ragged_old_flag';
update routes set overview='A 5.10b trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_rainshadow_crack_dallas_memorial_route';
update routes set overview='A 5.11a trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_red_panda';
update routes set overview='A 5.10d PG13 trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_right_on';
update routes set overview='A 5.9 trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_scarface_2';
update routes set overview='A 5.11c trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_scrub_tech';
update routes set overview='A 5.9 trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_slippter_crack';
update routes set overview='A 5.8 sport climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_snugglefuk';
update routes set overview='A 5.10c PG13 trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_social_distancing';
update routes set overview='A 5.11b trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_sweet_and_sour';
update routes set overview='A 5.11c trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_the_missing_lynx';
update routes set overview='A 5.11b/c sport climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_the_poop_deck';
update routes set overview='A 5.12c sport climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_worth_the_wait';
update routes set overview='A 5.11c/d trad climb on the Main Wall at 7 Mile Rock, one of the Cumberland Crags in the Skagit Valley.', rock='amphibolite' where id='wa_xin';
do $$ declare n int; begin select count(*) into n from m join routes r on r.id=m.id and r.area_id=m.b join areas a on a.id=m.b; if n<>37 then raise exception '% of 37 climbs moved', n; end if;
  select count(*) into n from areas a where a.id in (select a from m union select b from m) and a.route_count<>(select count(*) from routes r join areas x on x.id=r.area_id where x.path <@ a.path); if n>0 then raise exception '% areas miscounted', n; end if; end $$;
commit;
