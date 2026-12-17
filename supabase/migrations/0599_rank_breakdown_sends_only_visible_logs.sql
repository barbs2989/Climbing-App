-- 0599: "How N points add up" never sends a private log to anyone else (owner, 2026-12-09: "never link private logs").
--
-- 0596 and 0597 tried to count a route or day logged both openly and privately once ON THE SHEET by giving private
-- rows keys or flags. Each review found the rows themselves still linked a private log to an open one (a shared key;
-- then a route_dup flag beside the row's height, discipline and tier), and 0597's "already counted elsewhere" tests,
-- made over all time and across disciplines, made Sends 1yr, Peaks 1yr and a per-type Days sheet add up to LESS than
-- the board.
--
-- Now rank_breakdown() returns ONLY the logs the caller may read (their own, public ones, a friend's friends-only
-- ones, their crew's crew-only ones -- 0427's rule), each scored as if alone. The sheet already holds the board's number
-- for the row it was opened from, so it shows one line, "Climbs they keep private: +X", where X is that number minus
-- what the visible lines add up to. That is exact on every board and every Climbing type by construction, and tells a
-- viewer nothing they could not already work out from the board's number and the visible lines.
-- leaderboard() is unchanged. The result type loses 0597's route_dup column, so the function is dropped and made again
-- with 0357's grants; its columns are 0568's.

begin;

drop function if exists public.rank_breakdown(uuid, text);
CREATE FUNCTION public.rank_breakdown(p_user uuid, p_area_id text DEFAULT NULL::text)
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
         case when c.is_sent then (8 + c.g_style * c.g_style * 0.35) * c.w else 0 end::numeric,
         case when c.tt in ('onsight', 'flash') and c.nth_on_route = 1 and c.disc in ('sport', 'trad', 'bouldering')
              then (10 + c.g * c.g * 0.3) * c.w else 0 end::numeric,
         case when c.visible then c.route_id else md5(salt || c.route_id) end,
         case when c.visible then c.date_climbed::text else md5(salt || c.date_climbed::text) end,
         case when (c.tt = 'summit' or c.summited is true) and c.raw_disc in ('mountaineering', 'alpine', 'scrambling')
              then case when c.visible then c.area_id else md5(salt || c.area_id) end end
    from counted c
   -- 0599: only the logs this viewer may read. A private log never leaves the server, so nothing ties it to an
   -- open one; the sheet shows what private climbs add as the board's number minus what these lines add up to.
   where c.visible
   order by c.date_climbed desc, c.created_at desc;
end $function$;


revoke all on function public.rank_breakdown(uuid, text) from public, anon;
grant execute on function public.rank_breakdown(uuid, text) to authenticated;

commit;
