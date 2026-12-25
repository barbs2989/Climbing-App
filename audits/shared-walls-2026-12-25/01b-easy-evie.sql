-- the one climb 7 Mile Rock lacked: first from the left on The Kennel. The importer adds only 5.x grades, so it never came in.
begin;
insert into routes (id,area_id,name,discipline,disciplines,grade,grade_system,grade_num,pitches,length_m,lat,lng,stars,fa,sort_order,auto_generated)
values ('wa_the_kennel_easy_evie','wa_the_kennel','Easy Evie','trad','["trad","toprope"]'::jsonb,'Easy 5th','yds',5,1,24,48.46737,-121.96294,1,'Matt Sellick, John Minier',1,false);
update routes set sort_order=2 where id='wa_the_kennel_nappin_tat';
update routes set sort_order=3 where id='wa_the_kennel_django_doghardt';
update areas set blurb='A small amphibolite wall at 7 Mile Rock in the Cumberland Crags, with two easy sport climbs and one easy trad line that can be top-roped. Parking and approach details are not recorded.' where id='wa_the_kennel';
do $$ declare n int; begin select count(*) into n from routes where area_id='wa_the_kennel' and sort_order is not null; if n<>3 then raise exception 'kennel has %',n; end if; end $$;
commit;
