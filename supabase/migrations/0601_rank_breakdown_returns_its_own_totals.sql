-- 0601 (merged as 0600 beside the push migration's 0600, which production recorded; renumbered, and safe to replay): "How N points add up" gets what private climbs add FROM THE SERVER, in the same query as its lines (owner,
-- 2026-12-09: "move it to the server").
--
-- Since 0599 rank_breakdown() sends only the logs the viewer may read, and the phone worked out what private climbs add
-- as the board's number minus the visible lines. Four reviews in a row then found edge cases in that subtraction, all
-- from its two sides being fetched and cached apart and rounded differently: a stale board number, a stale set of rows,
-- a request sent before the sheet opened, JavaScript float sums against Postgres' exact numerics, Onsight on All rounding
-- rock and bouldering apart.
--
-- Now the function also returns ONE summary row (hidden = true, every log column null) whose `summary` holds, per
-- Climbing-type key (all, sport, trad, rock, toprope, bouldering, alpine, mountaineering, scrambling, ice, mixed, aid) and
-- per board (points, onsight, sendsYr, classics_b, vert, days, peaksYr, peaksLife):
--   total  the board's number, counted exactly as leaderboard() counts it (rounded where it rounds);
--   vis    what the visible lines add, exactly as the sheet sums them;
--   priv   whether private logs add anything (the counting over ALL logs exceeds the counting over the visible ones).
-- One snapshot, exact numerics: the sheet shows total as its Total and total - vis as the private line, and they add up.
-- Nothing new is revealed: total is the board's own number, and vis is what the sent lines already show.
-- The result type gains `summary`, so the function is dropped and made again with 0357's grants.

begin;

drop function if exists public.rank_breakdown(uuid, text);
CREATE FUNCTION public.rank_breakdown(p_user uuid, p_area_id text DEFAULT NULL::text)
 RETURNS TABLE(log_id uuid, hidden boolean, route_id text, route_name text, grade text, area_name text, date_climbed date, tick_type text, tier text, disc text, raw_disc text, sent boolean, recent boolean, classic boolean, climb_ft numeric, send_pts numeric, onsight_pts numeric, route_key text, day_key text, peak_key text, summary jsonb)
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
           case when c.tt in ('onsight', 'flash') and c.nth_on_route = 1 and c.disc in ('sport', 'trad', 'bouldering')
                then (10 + c.g * c.g * 0.3) * c.w else 0 end::numeric as op,
           ((c.tt = 'summit' or c.summited is true) and c.raw_disc in ('mountaineering', 'alpine', 'scrambling')) as is_summit
      from counted c
  ),
  -- every log under each key a board reads it by: 'all', its discipline, and rock for sport and trad (leaderboard()'s vkeys)
  keyed as (
    select s.*, k from scored s
    cross join lateral unnest(array['all'] || case when s.disc in ('sport', 'trad') then array[s.disc, 'rock'] else array[s.disc] end) as k
  ),
  -- per route: its best Send points over all logs and over the visible ones; whether it was sent this year, a classic
  route_best as (
    select k, route_id,
           max(sp) filter (where is_sent) as b_all, max(sp) filter (where is_sent and visible) as b_vis,
           bool_or(is_sent and recent) as s_rec, bool_or(is_sent and recent and visible) as s_rec_vis,
           bool_or(is_sent and classic) as cl, bool_or(is_sent and classic and visible) as cl_vis
      from keyed group by k, route_id
  ),
  route_agg as (
    select k,
           round(coalesce(sum(b_all), 0)) as p_total, coalesce(sum(b_vis), 0) as p_vis, coalesce(sum(b_all), 0) as p_exact,
           count(*) filter (where s_rec) as s_total, count(*) filter (where s_rec_vis) as s_vis,
           count(*) filter (where cl) as c_total, count(*) filter (where cl_vis) as c_vis
      from route_best group by k
  ),
  log_agg as (
    select k,
           round(coalesce(sum(op), 0)) as o_total, coalesce(sum(op) filter (where visible), 0) as o_vis, coalesce(sum(op), 0) as o_exact,
           coalesce(sum(climb_ft) filter (where is_sent and recent), 0) as v_total,
           coalesce(sum(climb_ft) filter (where is_sent and recent and visible), 0) as v_vis,
           count(distinct date_climbed) filter (where recent) as d_total,
           count(distinct date_climbed) filter (where recent and visible) as d_vis,
           count(distinct area_id) filter (where is_summit and recent) as py_total,
           count(distinct area_id) filter (where is_summit and recent and visible) as py_vis,
           count(distinct area_id) filter (where is_summit) as pl_total,
           count(distinct area_id) filter (where is_summit and visible) as pl_vis
      from keyed group by k
  ),
  per_key as (
    select l.k, r.p_total, r.p_vis, r.p_exact, r.s_total, r.s_vis, r.c_total, r.c_vis,
           -- Onsight on All is rock + bouldering, each rounded apart, as leaderboard() scores it
           case when l.k = 'all' then (select coalesce(sum(o.o_total), 0) from log_agg o where o.k in ('rock', 'bouldering')) else l.o_total end as o_total,
           case when l.k = 'all' then (select coalesce(sum(o.o_vis), 0) from log_agg o where o.k in ('rock', 'bouldering')) else l.o_vis end as o_vis,
           case when l.k = 'all' then (select coalesce(sum(o.o_exact), 0) from log_agg o where o.k in ('rock', 'bouldering')) else l.o_exact end as o_exact,
           l.v_total, l.v_vis, l.d_total, l.d_vis, l.py_total, l.py_vis, l.pl_total, l.pl_vis
      from log_agg l left join route_agg r on r.k = l.k
  ),
  summary as (
    select jsonb_object_agg(pk.k, jsonb_build_object(
             'points',     jsonb_build_object('total', coalesce(pk.p_total, 0), 'vis', coalesce(pk.p_vis, 0), 'priv', coalesce(pk.p_exact, 0) > coalesce(pk.p_vis, 0)),
             'onsight',    jsonb_build_object('total', pk.o_total, 'vis', pk.o_vis, 'priv', pk.o_exact > pk.o_vis),
             'sendsYr',    jsonb_build_object('total', coalesce(pk.s_total, 0), 'vis', coalesce(pk.s_vis, 0), 'priv', coalesce(pk.s_total, 0) > coalesce(pk.s_vis, 0)),
             'classics_b', jsonb_build_object('total', coalesce(pk.c_total, 0), 'vis', coalesce(pk.c_vis, 0), 'priv', coalesce(pk.c_total, 0) > coalesce(pk.c_vis, 0)),
             'vert',       jsonb_build_object('total', pk.v_total, 'vis', pk.v_vis, 'priv', pk.v_total > pk.v_vis),
             'days',       jsonb_build_object('total', pk.d_total, 'vis', pk.d_vis, 'priv', pk.d_total > pk.d_vis),
             'peaksYr',    jsonb_build_object('total', pk.py_total, 'vis', pk.py_vis, 'priv', pk.py_total > pk.py_vis),
             'peaksLife',  jsonb_build_object('total', pk.pl_total, 'vis', pk.pl_vis, 'priv', pk.pl_total > pk.pl_vis))) as j
      from per_key pk
  )
  select x.log_id, x.hidden, x.route_id, x.route_name, x.grade, x.area_name, x.date_climbed, x.tick_type, x.tier, x.disc,
         x.raw_disc, x.sent, x.recent, x.classic, x.climb_ft, x.send_pts, x.onsight_pts, x.route_key, x.day_key, x.peak_key, x.summary
    from (
      -- the lines: only the logs this viewer may read (0599)
      select c.id as log_id, false as hidden, c.route_id, c.rname as route_name, c.rgrade as grade, c.aname as area_name,
             c.date_climbed, c.tick_type,
             case when c.tier = 'confirmed' then 'confirmed' when c.gps then 'gps' when c.tier = 'evidence' then 'photo' else 'self' end as tier,
             c.disc, c.raw_disc, c.is_sent as sent, c.recent, c.classic, c.climb_ft::numeric as climb_ft,
             c.sp as send_pts, c.op as onsight_pts, c.route_id as route_key, c.date_climbed::text as day_key,
             case when c.is_summit then c.area_id end as peak_key, null::jsonb as summary,
             0 as o0, c.date_climbed as o1, c.created_at as o2
        from scored c where c.visible
      union all
      -- the summary: every board's number and what the visible lines add, from this same snapshot (0600)
      select null::uuid, true, null::text, null::text, null::text, null::text, null::date, null::text, null::text, null::text,
             null::text, null::boolean, null::boolean, null::boolean, null::numeric, null::numeric, null::numeric, null::text,
             null::text, null::text, coalesce((select j from summary), '{}'::jsonb),
             1, null::date, null::timestamptz
    ) x
   order by x.o0, x.o1 desc nulls last, x.o2 desc nulls last;
end $function$;

revoke all on function public.rank_breakdown(uuid, text) from public, anon;
grant execute on function public.rank_breakdown(uuid, text) to authenticated;

commit;
