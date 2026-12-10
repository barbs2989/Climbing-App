-- 0583: 0578's two topo-place triggers, made to agree (review after merge of #4174).
--
-- 0578 holds a topo line to the photo's place (topo_line_route_at_topo_place) and a photo to the
-- place of the lines on it (topo_place_keeps_its_lines). Two gaps the post-merge review found:
--
--   1. Only the PHOTO trigger let a catalog job through. A fold run as postgres that re-points
--      topo_lines.route_id at the route it keeps (filed in another area) hit the LINE trigger and
--      rolled back the whole fold. Both now skip the same callers: anything that is not a climber.
--   2. The photo trigger was SECURITY INVOKER (so current_user could tell a climber from a job),
--      and so read topo_lines under 0492's restrictive policy: another climber's HELD line was
--      invisible, and the uploader could move the photo out from under it. Both are now SECURITY
--      DEFINER and tell the caller by the session's ROLE setting instead, which SET ROLE (how
--      PostgREST becomes `authenticated` / `anon`) writes and a definer function does not change.
--
-- A climber is current_setting('role') in ('authenticated', 'anon'). postgres, service_role and a
-- migration run see 'none' or their own role and are let through, as 0578 already did for photos.
-- Proven by scripts/oneoff/verify-0578-topo-line-place-pglite.mjs (cases 12-14 added here).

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
  -- A catalog job (a fold re-pointing lines at the route it keeps) is not a climber drawing.
  if coalesce(current_setting('role', true), 'none') not in ('authenticated', 'anon') then return new; end if;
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

create or replace function topo_place_keeps_its_lines() returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Only a CLIMBER moving their own photo (topos own update) is checked; a fold moves photos with
  -- their area on purpose.
  if coalesce(current_setting('role', true), 'none') not in ('authenticated', 'anon') then return new; end if;
  -- Only a change of PLACE: route_id alone changes when the photo's route is deleted or renamed.
  if new.area_id is not distinct from old.area_id then return new; end if;
  -- Every line at the photo's place now, HELD ones included (definer: 0492's policy does not hide them).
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
