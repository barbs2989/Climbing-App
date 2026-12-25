-- Old County, CA (follow-up): the first fix's guard compared the old coordinate exactly and matched nothing.
begin;
update areas set lat = 39.206965, lng = -120.10752
 where id = 'ca_old_county' and abs(lat - 38.97952848) < 0.0001 and abs(lng - (-120.11828625)) < 0.0001;
do $$ begin
  if not exists (select 1 from areas where id = 'ca_old_county' and lat = 39.206965) then raise exception 'ca_old_county not updated'; end if;
end $$;
commit;
select id, lat, lng from areas where id = 'ca_old_county';
