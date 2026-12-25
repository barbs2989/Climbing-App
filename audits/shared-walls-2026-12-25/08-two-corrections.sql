-- Planetismal goes back: the live source page now lists it on Wheelbarrow Rock, where it was. High Country Lover joins The Fantasy.
begin;
set local catalog.allow_duplicate='on';
update routes set area_id='ca_wheelbarrow_rock', sort_order=null where id='ca_planetismal' and area_id='ca_disaster_dome';
update routes set area_id='ca_the_fantasy', sort_order=null where id='ca_high_country_lover' and area_id='ca_mungie_gully_climbs';
do $$ declare n int; begin select count(*) into n from routes where (id,area_id) in (('ca_planetismal','ca_wheelbarrow_rock'),('ca_high_country_lover','ca_the_fantasy')); if n<>2 then raise exception '% of 2', n; end if; end $$;
commit;
