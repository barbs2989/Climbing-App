-- ca_uphill_boulder_2: all eight climbs are on the Uphill Boulder of the Nature Boulders (source wall 113754016, read
-- 2026-12-26), 1.1 km from the Muffins, where the area was filed and pinned. The other Uphill Boulder
-- (ca_uphill_boulder_3, source wall 118208775) really is at the Muffins. Two boulders, so the same-name refusal is
-- lifted for this one transaction. Undo: undo-uphill-boulder.json.
begin;
set local statement_timeout = '60s';
set local catalog.allow_duplicate = 'on';
update areas set parent_id = 'ca_nature_boulders_area', lat = 37.23139, lng = -122.0944,
  blurb = 'Uphill Boulder is a tucked-away sandstone boulder above the Nature Boulders, on the Indian Rock side of Sanborn County Park. Eight problems run from V0 to V4, most of them at the easy end.'
 where id = 'ca_uphill_boulder_2' and name = 'Uphill boulder' and parent_id = 'ca_muffins_the';
do $$ begin
  if not exists (select 1 from areas where id = 'ca_uphill_boulder_2' and parent_id = 'ca_nature_boulders_area' and route_count = 8) then raise exception 'the area did not move, or does not hold the eight climbs read'; end if;
end $$;
commit;
