-- 0557: a line drawn on a topo photo must be for a climb AT THE PLACE the photo was posted from.
--
-- Topo audit, 2026-12-02 (owner: "do everything you recommend"). One photo of a crag wall carries
-- the lines of the climbs beside each other, as Mountain Project's and theCrag's wall topos do, so
-- one climber's upload serves every route they draw on it. 0364 keeps a photo on the route page it
-- was posted from ("it won't make sense to have topo photos if the route is on the other side of
-- the mountain"); from this PR a route page ALSO shows a photo that carries a line FOR THAT ROUTE
-- (useRouteTopos). A photo still never reaches a route that has no line drawn on it.
--
-- Nothing in the database tied a line's route to its photo: topo_lines authed insert checks only
-- WHO is drawing. A line for a route in another state could be drawn on any photo, and would now
-- carry that photo onto the far route's page. This trigger refuses it: the line's route must be the
-- route the photo was posted from, or a route filed in the photo's own area (the wall at a crag,
-- the peak on an alpine route — the same area_id uploadTopoPhoto writes from route.mountainId).
--
-- SECURITY INVOKER: topos and routes are both publicly readable, and a topo the caller cannot read
-- (another climber's held photo) is one the app never offers to draw on; the FK still refuses an
-- id that does not exist. 0 topo_lines existed when this was written, so nothing is grandfathered.

create or replace function topo_line_route_at_topo_place() returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  t_area text;
  t_route text;
  r_area text;
begin
  select area_id, route_id into t_area, t_route from topos where id = new.topo_id;
  if not found then return new; end if;
  if new.route_id is not distinct from t_route then return new; end if;
  select area_id into r_area from routes where id = new.route_id;
  if r_area is distinct from t_area then
    raise exception 'A line on this photo has to be for a climb at the same place the photo was posted from.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

comment on function topo_line_route_at_topo_place() is
  'Trigger (0557): a topo_lines row names the photo''s own route or a route in the photo''s area.';

drop trigger if exists topo_lines_route_at_topo_place on topo_lines;
create trigger topo_lines_route_at_topo_place
  before insert or update of route_id, topo_id on topo_lines
  for each row execute function topo_line_route_at_topo_place();
