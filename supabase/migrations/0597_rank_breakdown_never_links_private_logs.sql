-- 0597: "How N points add up" stays exact WITHOUT linking a private log to an open one (owner, 2026-12-09).
--
-- 0596 counted a route, day or summit once for a climber who logged it both openly and privately, by giving every
-- log of it ONE key. Its review found two faults:
--   * PRIVACY: a shared key ties a private log to an open one. The Days sheet printed "Nov 20 · Open Slab · and 1 kept
--     private", telling a stranger the climber climbed privately on that date, and a shared route key told them which
--     route a private log was on. The owner chose: never link private logs.
--   * RULE: every private log of a mixed route carried the route's best Send points, whatever its OWN backing, so a
--     self-logged private log could show points that a GPS-backed open log had earned (0568: only backed climbs score).
-- (0596's header dated the bug to 0427; it is as old as rank_breakdown itself, 0357.)
--
-- Now a hidden log NEVER shares a key with a visible one, and the sheet still adds up:
--   * SEND POINTS: open logs score as if alone. A private log of a route that also has an open sent log scores only
--     what it adds over the open best, greatest(0, its own points - the open best): the route's total is then its
--     true best, counted once, and an unbacked private log (its own points are 0) never scores.
--   * route_dup (new column): a private log of a route that also has an open sent log. Sends 1yr and Classic climbs
--     skip it, since the route is already counted on its open line.
--   * DAYS and PEAKS: a private log on a date, or at a summit, that an open log already counts comes back with NO
--     day_key / peak_key, so the sheet skips it rather than listing the date twice. A null key names nothing.
-- What a viewer can still infer: that some private log duplicates some open route or day -- never which, nor when.
-- leaderboard() is unchanged. A new result column changes the type, so the function is dropped and made again with
-- 0357's grants.

begin;

drop function if exists public.rank_breakdown(uuid, text);
CREATE FUNCTION public.rank_breakdown(p_user uuid, p_area_id text DEFAULT NULL::text)
 RETURNS TABLE(log_id uuid, hidden boolean, route_id text, route_name text, grade text, area_name text, date_climbed date, tick_type text, tier text, disc text, raw_disc text, sent boolean, recent boolean, classic boolean, climb_ft numeric, send_pts numeric, onsight_pts numeric, route_key text, day_key text, peak_key text, route_dup boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  a_path ltree;
  salt text := gen_random_uuid()::text;
begin
  if me is null then raise exception 'sign in to see rankings'; end if;
  if p_user is null then raise exception 'which climber?'; end if;
  if p_user <> me and not exists (
       select 1 from profiles p
        where p.id = p_user and coalesce(p.show_on_ranks, true) and private.is_active_user(p.id)
          and not profile_owner_blocked_me(p.id)
          and not exists (select 1 from blocked_users b where b.blocker = me and b.blocked = p.id)) then
    raise exception 'this climber is not on the rankings';
  end if;
  if p_area_id is not null then
    select a.path into a_path from areas a where a.id = p_area_id;
    if a_path is null then raise exception 'unknown area %', p_area_id; end if;
  end if;

  return query
  with counted0 as (
    -- leaderboard()'s counted0, for one climber
    select rl.id, rl.route_id, rl.date_climbed, rl.tick_type, lower(coalesce(rl.tick_type, '')) as tt, rl.tier,
           cl.summited, rl.created_at, coalesce(ro.classic, false) as classic, ro.area_id, ro.name as rname, ro.grade as rgrade,
           ra.name as aname, ro.discipline as raw_disc,
           case when ro.discipline = 'rock' then 'trad' else ro.discipline end as disc,
           case when coalesce(ro.gain_ft, 0) > 0 then ro.gain_ft
                when coalesce(ro.length_m, 0) > 0 then round(ro.length_m * 3.28084) else 0 end as climb_ft,
           coalesce(rl.gps, false) as gps,
           (rl.date_climbed >= current_date - 365) as recent,
           rank_grade(ro.grade_system, ro.grade_num) as g,
           (p_user = me
            or cl.trip_report_visibility = 'public'
            or (cl.trip_report_visibility = 'friends' and are_friends(me, p_user))
            or (cl.trip_report_visibility = 'crew' and cl.crew_id in (
                  select cm.crew_id from crew_members cm where cm.user_id = me and cm.status = 'confirmed'))) as visible
      from rankable_logs(array[p_user]) rl
      join climb_logs cl on cl.id = rl.id
      join routes ro on ro.id = rl.route_id
      join areas ra on ra.id = ro.area_id
     where (a_path is null or ra.path <@ a_path)
       and lower(coalesce(rl.tick_type, '')) <> 'conditions'
  ),
  counted as (
    select c.*,
           (c.tt not in ('attempt', 'turned around', 'fell', 'hung', 'project')) as is_sent,
           row_number() over (partition by c.route_id order by c.date_climbed, c.created_at, c.id) as nth_on_route,
           greatest(0, c.g - case when c.tt in ('top-rope', 'follow') then 0.25 else 0 end) as g_style,
           case when c.tier = 'confirmed' or c.gps then 1.0 else 0 end::numeric as w
      from counted0 c
  ),
  scored as (
    select c.*,
           case when c.is_sent then (8 + c.g_style * c.g_style * 0.35) * c.w else 0 end::numeric as sp,
           ((c.tt = 'summit' or c.summited is true) and c.raw_disc in ('mountaineering', 'alpine', 'scrambling')) as is_summit
      from counted c
  ),
  -- what the viewer's OPEN logs already count, per route, date and summit (computed from real ids; never returned)
  open_counts as (
    select s.*,
           coalesce(max(s.sp) filter (where s.visible and s.is_sent) over (partition by s.route_id), 0) as open_best,
           bool_or(s.visible and s.is_sent) over (partition by s.route_id) as open_route,
           bool_or(s.visible) over (partition by s.date_climbed) as open_day,
           bool_or(s.visible and s.is_summit) over (partition by s.area_id) as open_summit
      from scored s
  )
  select case when c.visible then c.id else md5(salt || ':' || c.id::text)::uuid end,
         not c.visible,
         case when c.visible then c.route_id end,
         case when c.visible then c.rname end,
         case when c.visible then c.rgrade end,
         case when c.visible then c.aname end,
         case when c.visible then c.date_climbed end,
         case when c.visible then c.tick_type end,
         case when c.tier = 'confirmed' then 'confirmed' when c.gps then 'gps' when c.tier = 'evidence' then 'photo' else 'self' end,
         c.disc, c.raw_disc, c.is_sent, c.recent, c.classic, c.climb_ft::numeric,
         -- an open log scores as if alone; a private log of a route with an open send scores only what it adds over it
         case when c.visible or not coalesce(c.open_route, false) then c.sp
              else greatest(0, c.sp - c.open_best) end::numeric,
         case when c.tt in ('onsight', 'flash') and c.nth_on_route = 1 and c.disc in ('sport', 'trad', 'bouldering')
              then (10 + c.g * c.g * 0.3) * c.w else 0 end::numeric,
         case when c.visible then c.route_id else md5(salt || c.route_id) end,
         case when c.visible then c.date_climbed::text
              when coalesce(c.open_day, false) then null
              else md5(salt || c.date_climbed::text) end,
         case when c.is_summit
              then case when c.visible then c.area_id
                        when coalesce(c.open_summit, false) then null
                        else md5(salt || c.area_id) end end,
         (not c.visible and coalesce(c.open_route, false))
    from open_counts c
   order by c.date_climbed desc, c.created_at desc;
end $function$;

revoke all on function public.rank_breakdown(uuid, text) from public, anon;
grant execute on function public.rank_breakdown(uuid, text) to authenticated;

commit;
