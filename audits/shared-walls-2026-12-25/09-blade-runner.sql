-- two climbs share a name: the V7 boulder problem stays on Uncle Sam Boulder, the 5.10 trad line is on Bunyan Mountain
begin;
set local catalog.allow_duplicate='on';
update routes set area_id='ma_uncle_sam_boulder', sort_order=null where id='ma_blade_runner' and area_id='ma_bunyan_mountain';
insert into routes (id,area_id,name,discipline,disciplines,grade,grade_system,grade_num,pitches,lat,lng,auto_generated)
 values ('ma_bunyan_mountain_blade_runner','ma_bunyan_mountain','Blade Runner','trad','["trad","toprope"]','5.10','yds',10,1,42.13452,-72.32229,false);
do $$ declare n int; begin select count(*) into n from routes where (id,area_id) in (('ma_blade_runner','ma_uncle_sam_boulder'),('ma_bunyan_mountain_blade_runner','ma_bunyan_mountain')); if n<>2 then raise exception '% of 2', n; end if; end $$;
commit;
