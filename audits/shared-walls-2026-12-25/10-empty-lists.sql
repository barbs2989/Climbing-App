-- catch-all "<Crag> Routes" lists this run emptied. Deleted only if nothing at all points at them.
begin;
create temp table e on commit drop as select a.id, a.name, a.parent_id from areas a where a.id in ('ca_group_campsite_4_climbs','ca_candlestein_pass_climbs','ca_mungie_gully_climbs','wa_clamshell_cave_climbs')
 and not exists (select 1 from routes where area_id=a.id) and not exists (select 1 from areas s where s.parent_id=a.id)
 and not exists (select 1 from contributions where area_id=a.id) and not exists (select 1 from topos where area_id=a.id) and not exists (select 1 from saved_areas where area_id=a.id)
 and not exists (select 1 from crews where area_id=a.id) and not exists (select 1 from groups where area_id=a.id) and not exists (select 1 from group_events where area_id=a.id)
 and not exists (select 1 from partner_areas where area_id=a.id) and not exists (select 1 from gps_submissions where area_id=a.id) and not exists (select 1 from review_worklist where area_id=a.id) and not exists (select 1 from review_ai_verdicts where area_id=a.id);
delete from areas a using e where a.id=e.id;
select * from e;
commit;
