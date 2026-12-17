-- 0596: "How N points add up" counts a route, day or summit ONCE for a climber who keeps some of its logs private.
--
-- Found 2026-12-09 by the review of the live Ranks probes (and there since 0427): a log the viewer may not read
-- comes back from rank_breakdown() with its route, day and summit keys hashed with a per-call salt, so it never
-- grouped with a visible log of the same route, day or summit. A route logged both openly and privately was listed
-- twice on the sheet -- its own line, and again inside "N more climbs they keep private" -- so the lines added up to
-- more than the Total; a date with one open and one private climb showed as two days, and Sends 1yr and Classic
-- climbs counted such a route twice too.
--
-- Owner, 2026-12-09: count it once, INSIDE the private line. Every log of a mixed route, day or summit now shares
-- one salted key, and a mixed route's Send points sit on its private logs at the route's best, its open logs
-- scoring 0 there. A viewer can at most infer "they also logged this route privately"; nothing names a private
-- climb. leaderboard() is unchanged: the number on the board was always right.
--
-- Body = 0568's rank_breakdown with a `scored` and a `mixed` step before the final select; signature, result
-- columns and grants are unchanged. check:rank-breakdown still holds its scoring rules equal to leaderboard()'s.

begin;

CREATE OR REPLACE FUNCTION public.rank_breakdown(p_user uuid, p_area_id text DEFAULT NULL::text)
 RETURNS TABLE(log_id uuid, hidden boolean, route_id text, route_name text, grade text, area_name text, date_climbed date, tick_type text, tier text, disc text, raw_disc text, sent boolean, recent boolean, classic boolean, climb_ft numeric, send_pts numeric, onsight_pts numeric, route_key text, day_key text, peak_key text)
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
  -- 0596: a ROUTE, DAY or SUMMIT the viewer sees some logs of and not others. Each hidden log's keys are salted per
  -- call, so before this such a route was listed twice on "How N points add up" (its own line, and again inside
  -- "N more climbs they keep private") and the lines added up to more than the Total. Now every log of a mixed
  -- route, day or summit shares ONE salted key, and a mixed route's points sit on its private logs, so the sheet
  -- counts it once, inside the private line (owner, 2026-12-09). The ranking number itself never changed.
  scored as (
    select c.*,
           case when c.is_sent then (8 + c.g_style * c.g_style * 0.35) * c.w else 0 end::numeric as sp,
           ((c.tt = 'summit' or c.summited is true) and c.raw_disc in ('mountaineering', 'alpine', 'scrambling')) as is_summit
      from counted c
  ),
  mixed as (
    select s.*,
           (bool_or(s.visible and s.is_sent) over (partition by s.route_id)
            and bool_or(not s.visible and s.is_sent) over (partition by s.route_id)) as mixed_route,
           max(s.sp) over (partition by s.route_id) as route_sp,
           (bool_or(s.visible) over (partition by s.date_climbed)
            and bool_or(not s.visible) over (partition by s.date_climbed)) as mixed_day,
           (bool_or(s.visible and s.is_summit) over (partition by s.area_id)
            and bool_or(not s.visible and s.is_summit) over (partition by s.area_id)) as mixed_summit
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
         -- a mixed route scores once, on its private logs, at the route's best
         case when not c.mixed_route then c.sp
              when not c.visible and c.is_sent then c.route_sp
              else 0 end::numeric,
         case when c.tt in ('onsight', 'flash') and c.nth_on_route = 1 and c.disc in ('sport', 'trad', 'bouldering')
              then (10 + c.g * c.g * 0.3) * c.w else 0 end::numeric,
         case when c.visible and not c.mixed_route then c.route_id else md5(salt || c.route_id) end,
         case when c.visible and not c.mixed_day then c.date_climbed::text else md5(salt || c.date_climbed::text) end,
         case when c.is_summit
              then case when c.visible and not c.mixed_summit then c.area_id else md5(salt || c.area_id) end end
    from mixed c
   order by c.date_climbed desc, c.created_at desc;
end $function$;

commit;
