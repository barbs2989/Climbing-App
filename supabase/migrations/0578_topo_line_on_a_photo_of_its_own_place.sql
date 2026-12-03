-- 0578: a line drawn on a topo photo must be for a climb AT THE PLACE the photo was posted from.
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
-- carry that photo onto the far route's page. The rule: a line's route is the route the photo was
-- posted from, or a route filed in the photo's own area (the wall at a crag, the peak on an alpine
-- route — the same area_id uploadTopoPhoto writes from route.mountainId).
--
-- Held on BOTH sides of the pair:
--   * topo_lines, when a line is drawn or moved to another route or photo;
--   * topos, when a CLIMBER moves their photo to another area_id (topos own update, 0026), which
--     would otherwise leave the lines already on it filed somewhere else. (A change of route_id
--     alone is the photo's route being deleted or renamed by its FK, and is not checked.)
-- A ROUTE refiled to another area later (a fold or a move) is not re-checked: its lines stay on
-- the photo it was drawn on, where the climber put them.
--
-- The topo_lines trigger is SECURITY DEFINER, search_path pinned: the photo must be read whoever is drawing. Under 0263's
-- restrictive policy another climber's HELD photo is invisible to the caller while the FK still
-- accepts its id, and an invoker read that found nothing used to let the line through unchecked
-- (code review of #4174). The topos trigger is INVOKER so it can tell a climber (authenticated)
-- from a catalog fold (postgres / service_role), which it lets through. Neither function is
-- callable over the API: a trigger function cannot be.
-- 0 topo_lines existed when this was written, so nothing is grandfathered.

create or replace function topo_line_route_at_topo_place() returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  t_area text;
  t_route text;
  r_area text;
begin
  select area_id, route_id into t_area, t_route from public.topos where id = new.topo_id;
  if not found then
    raise exception 'That topo photo does not exist.' using errcode = 'foreign_key_violation';
  end if;
  if new.route_id is not distinct from t_route then return new; end if;
  select area_id into r_area from public.routes where id = new.route_id;
  if not found then
    raise exception 'That climb does not exist.' using errcode = 'foreign_key_violation';
  end if;
  if r_area is distinct from t_area then
    raise exception 'A line on this photo has to be for a climb at the same place the photo was posted from.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

comment on function topo_line_route_at_topo_place() is
  'Trigger (0578): a topo_lines row names the photo''s own route or a route in the photo''s area.';

drop trigger if exists topo_lines_route_at_topo_place on topo_lines;
create trigger topo_lines_route_at_topo_place
  before insert or update of route_id, topo_id on topo_lines
  for each row execute function topo_line_route_at_topo_place();

create or replace function topo_place_keeps_its_lines() returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  -- Only a CLIMBER moving their own photo is checked (topos own update, through the app's keys).
  -- A catalog fold or a moderator's repair runs as postgres / service_role and moves photos with
  -- their area on purpose; aborting it here would stop the fold (code review of #4174). INVOKER, so
  -- current_user is the caller's role, not this function's owner.
  if current_user not in ('authenticated', 'anon') then return new; end if;
  -- Only a change of PLACE is checked. route_id alone changes when the photo's route is deleted
  -- (on delete set null, 0364) or renamed (on update cascade): neither moves the photo.
  if new.area_id is not distinct from old.area_id then return new; end if;
  -- Only lines that are RIGHT where the photo is now: a line whose route was refiled elsewhere
  -- since it was drawn does not hold the photo in place (it is already off its place).
  if exists (
    select 1 from public.topo_lines l
    join public.routes r on r.id = l.route_id
    where l.topo_id = new.id
      and l.route_id is distinct from new.route_id
      and r.area_id = old.area_id
      and r.area_id is distinct from new.area_id
  ) then
    raise exception 'Climbs at the place this photo was posted from are drawn on it, so it cannot move to another place.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

comment on function topo_place_keeps_its_lines() is
  'Trigger (0578): a topo''s area_id cannot change away from the routes drawn on it.';

drop trigger if exists topos_place_keeps_its_lines on topos;
create trigger topos_place_keeps_its_lines
  before update of area_id on topos
  for each row execute function topo_place_keeps_its_lines();
