-- 0673: a star rating ADDED to a log by editing it counts at once.
-- 0294's trigger re-cached a climb's rating on an edit only when the log ALREADY had stars, or moved to another climb.
-- Adding stars to a log that had none did neither, so routes.stars (the Climbs list, its star filter and its star sort)
-- stayed as it was until somebody else rated the same climb. The route page reads route_star_summary() and was right.
create or replace function climb_logs_refresh_stars() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.stars is not null then perform refresh_route_stars(old.route_id); end if;
  if tg_op = 'INSERT' and new.stars is not null then perform refresh_route_stars(new.route_id); end if;
  if tg_op = 'UPDATE' and new.stars is not null and (old.stars is null or new.route_id is distinct from old.route_id) then
    perform refresh_route_stars(new.route_id);
  end if;
  return null;
end;
$$;

-- Catch up the climbs already missed. refresh_route_stars writes only where the cached value is wrong.
select refresh_route_stars(route_id) from (select distinct route_id from climb_logs where stars is not null and route_id is not null) t;
