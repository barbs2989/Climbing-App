-- Area data fixes found while researching tier 5-9 region blurbs (2026-12-24). Before-values: before-2026-12-24.json.
-- 1. Lander, WY: "Louis Lake Loop Granite" is the same place as "Loop Road Granite"; its page lists
--    A Green Place, South Source, Tombstone and Worthen Reservoir (12 climbs). Move the two crags back, give the
--    region its page coordinate, delete the emptied copy only if nothing references it.
-- 2. Old County, CA: the region held its parent's (West Shore) coordinate; its two boulders are on the North Shore.
-- 3. Blue Hole Falls, TN: the import copied "best guess" sub-area coordinates 70-90 km west of the falls.
--    The falls page and Lower Blue Hole agree on 36.4336,-82.0764 (TN 91 / Panhandle Rd, 5-minute approaches),
--    so every row more than 2 km from it is moved to it. Playground Across the Water is already there.
begin;

update areas set parent_id = 'wy_loop_road_granite'
 where id in ('wy_south_source','wy_tombstone') and parent_id = 'wy_louis_lake_loop_granite';
update areas set lat = 42.69676, lng = -108.88979 where id = 'wy_loop_road_granite' and lat is null;

do $$
declare c record; n bigint; total bigint := 0;
begin
  for c in select conrelid::regclass::text t, a.attname col
             from pg_constraint k join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any(k.conkey)
            where k.contype = 'f' and k.confrelid = 'public.areas'::regclass loop
    execute format('select count(*) from %s where %I = %L', c.t, c.col, 'wy_louis_lake_loop_granite') into n;
    if n > 0 then raise notice '% .% -> % rows', c.t, c.col, n; end if;
    total := total + n;
  end loop;
  if total > 0 then raise exception 'wy_louis_lake_loop_granite still referenced (% rows); not deleting', total; end if;
end $$;
delete from areas where id = 'wy_louis_lake_loop_granite'
   and not exists (select 1 from areas c where c.parent_id = 'wy_louis_lake_loop_granite')
   and not exists (select 1 from routes r where r.area_id = 'wy_louis_lake_loop_granite');

-- (matched 0 rows on 2026-12-24: exact float compare; applied by fix-2026-12-24-old-county.sql)
update areas set lat = 39.206965, lng = -120.10752 where id = 'ca_old_county' and lat = 38.9795284821429;

update areas set lat = 36.43362, lng = -82.07639
 where path <@ (select path from areas where id = 'tn_blue_hole_falls')
   and (abs(lat - 36.43362) > 0.02 or abs(lng - (-82.07639)) > 0.02);

do $$
declare bad int; lr int;
begin
  select count(*) into bad from areas where path <@ (select path from areas where id = 'tn_blue_hole_falls')
     and (abs(lat - 36.43362) > 0.02 or abs(lng - (-82.07639)) > 0.02);
  if bad > 0 then raise exception 'Blue Hole rows still off: %', bad; end if;
  select route_count into lr from areas where id = 'wy_loop_road_granite';
  if lr <> 12 then raise exception 'Loop Road Granite route_count % (expected 12)', lr; end if;
  if exists (select 1 from areas a join areas p on p.id = a.parent_id
              where a.id in ('wy_south_source','wy_tombstone') and a.path <> p.path || subpath(a.path, nlevel(a.path) - 1))
    then raise exception 'moved crag paths did not follow'; end if;
end $$;

commit;

select id, parent_id, lat, lng, route_count, path::text from areas
 where id in ('wy_loop_road_granite','wy_south_source','wy_tombstone','wy_louis_lake_loop_granite','ca_old_county','tn_blue_hole_falls','tn_upper_blue_hole','tn_trash_garden_area','tn_speakeasy_boulder','wy_lander_area')
 order by id;
