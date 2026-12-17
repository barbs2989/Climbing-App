-- Idaho 12ers: the one summit the catalog lacked, Donaldson Peak, with its standard route.
-- The other eight (Borah, Leatherman, Church, Diamond, Breitenbach, Lost River Peak, Mount Idaho,
-- Hyndman) were read with catalog_find_area / by coordinate and already exist with a route.
-- Summit coordinate from OpenStreetMap (agrees with Wikipedia); Class 3 per three published pages.
-- No distance or gain: only one page gave figures. Re-runnable (ON CONFLICT DO NOTHING).
do $replay$ begin
if not exists (select 1 from areas where id = 'id_lost_river_range') then
  raise notice '0668: catalog not loaded, nothing to add'; return;
end if;
insert into areas (id, name, parent_id, area_type, elevation_ft, lat, lng) values
  ('id_donaldson_peak', 'Donaldson Peak', 'id_lost_river_range', 'peak', 12023, 44.06406, -113.70039)
on conflict (id) do nothing;
insert into routes (id, area_id, name, discipline, grade, grade_system, description) values
  ('id_donaldson_peak_jones_creek_route', 'id_donaldson_peak', 'Jones Creek route', 'scrambling', 'Class 3', 'class', 'Up the Jones Creek drainage to the headwall below Mount Church, then Class 3 ground to the summit; usually climbed together with Mount Church. Starts at the Jones Creek trailhead.')
on conflict (id) do nothing;
end $replay$;
