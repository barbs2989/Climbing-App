-- 0663: Ranks gets THIS MONTH boards: Days, Sends and Vert since the 1st of the calendar month (theCrag audit item 5,
-- owner 2026-12-16: "do it for me" -- a reason to log every month, as theCrag's monthly competitions are).
--
-- WHAT CHANGES
--   * leaderboard() (0650's body): each counted log carries this_mo (dated on or after the 1st of the current month,
--     by current_date, the same clock as "recent"); every row's stats, overall and per Climbing type, gain daysMo
--     (different dates with a counted log), vertMo (the Vert height of the climbs sent) and sendsMo (different routes
--     sent); the metric CTE ranks three more boards, daysMo, sendsMo and vertMo, so each one's top 100 is exact.
--   * rank_breakdown() (0601's body): each line carries this_mo, and the summary row holds the three boards' total,
--     vis and priv, so "How N adds up" lists the month's climbs and adds up to the row. The result type gains a
--     column, so the function is dropped and made again with 0601's grants.
-- Like Days and Vert, the month boards count EVERY logged climb, backed or not: a partner's confirmation often lands
-- days later, so a backed-only month board would read low at every month's start. Send points stay all-time.
-- check:rank-breakdown holds both functions to one this_mo rule.

begin;

create or replace function public.leaderboard(p_scope text, p_area_id text DEFAULT NULL::text, p_radius_mi integer DEFAULT 120)
returns table(user_id uuid, is_me boolean, name text, username text, show_name boolean, avatar text, location text, disciplines jsonb, dist_mi integer, no_origin boolean, vouches integer, contribs integer, stats jsonb)
language plpgsql stable security definer set search_path = public, pg_temp as $function$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  r double precision := least(greatest(coalesce(p_radius_mi, 120), 10), 500);
  o_lat double precision; o_lng double precision;
  a_path ltree;
begin
  if me is null then raise exception 'sign in to see rankings'; end if;
  if p_scope is null or p_scope not in ('overall', 'near', 'friends', 'area') then
    raise exception 'unknown scope %', p_scope;
  end if;
  if p_scope = 'near' then
    select z.lat, z.lng into o_lat, o_lng
      from profile_zips pz join zip_centroids z on z.zip = pz.zip where pz.user_id = me;
  end if;
  if p_scope = 'area' then
    select a.path into a_path from areas a where a.id = p_area_id;
    if a_path is null then raise exception 'unknown area %', p_area_id; end if;
  end if;

  return query
  with people as (
    select p.id, (p.id = me) as is_me, case when p.show_name or p.id = me then p.name end as name, p.username, p.show_name, p.avatar, p.location, p.disciplines, coalesce(p.show_on_ranks, true) as ranks_ok,
           case when p_scope = 'near' and o_lat is not null then (
             select 3958.8 * 2 * asin(sqrt(
                      power(sin(radians(z.lat - o_lat) / 2), 2)
                    + cos(radians(o_lat)) * cos(radians(z.lat)) * power(sin(radians(z.lng - o_lng) / 2), 2)))
               from profile_zips pz join zip_centroids z on z.zip = pz.zip where pz.user_id = p.id)
           end as miles
      from profiles p
     where (p.id = me or (coalesce(p.show_on_ranks, true) and private.is_active_user(p.id)))
       and not profile_owner_blocked_me(p.id)
       and not exists (select 1 from blocked_users b where b.blocker = me and b.blocked = p.id)
       and (p_scope <> 'friends' or p.id = me
            or exists (select 1 from connections c where c.status = 'accepted'
                        and ((c.requester = me and c.addressee = p.id) or (c.addressee = me and c.requester = p.id))))
  ),
  scoped as (
    select * from people pe
     where p_scope <> 'near' or pe.is_me or (pe.miles is not null and pe.miles <= r)
  ),
  -- WHICH logs count is rankable_logs (0203). A conditions report is not a climb, so it is dropped
  -- here, before the first-log order. gps: the log's own track is a recording of the climb (rankable_logs).
  counted0 as (
    select rl.id, rl.user_id, rl.route_id, rl.date_climbed, lower(coalesce(rl.tick_type, '')) as tt, rl.tier,
           cl.summited, rl.created_at, coalesce(ro.classic, false) as classic, ro.area_id, ro.discipline as raw_disc,
           case when ro.discipline = 'rock' then 'trad' else ro.discipline end as disc,
           case when coalesce(ro.gain_ft, 0) > 0 then ro.gain_ft
                when coalesce(ro.length_m, 0) > 0 then round(ro.length_m * 3.28084) else 0 end as climb_ft,
           coalesce(rl.gps, false) as gps,
           (rl.date_climbed >= current_date - 365) as recent,
           (rl.date_climbed >= date_trunc('month', current_date)::date) as this_mo,
           rank_grade(ro.grade_system, ro.grade_num) as g
      from rankable_logs(array(select sc.id from scoped sc)) rl
      join climb_logs cl on cl.id = rl.id
      join routes ro on ro.id = rl.route_id
      join areas ra on ra.id = ro.area_id
     where (p_scope <> 'area' or ra.path <@ a_path)
       and lower(coalesce(rl.tick_type, '')) <> 'conditions'
  ),
  -- w: what a climb is worth on Send and Onsight points -- 1 when a partner confirmed it or a GPS
  -- recording backs it, else 0 (0568). The effort boards count every climb and never read w.
  counted as (
    select c.*,
           (c.tt not in ('attempt', 'turned around', 'fell', 'hung', 'project')) as sent,
           row_number() over (partition by c.user_id, c.route_id order by c.date_climbed, c.created_at, c.id) as nth_on_route,
           greatest(0, c.g - case when c.tt in ('top-rope', 'follow') then 0.25 else 0 end) as g_style,
           case when c.tier = 'confirmed' or c.gps then 1.0 else 0 end::numeric as w
      from counted0 c
  ),
  -- every log under each discipline key it ranks on: sport and trad also rank as rock
  vkeys as (
    select vl.*, k from counted vl
    cross join lateral unnest(case when vl.disc in ('sport', 'trad') then array[vl.disc, 'rock'] else array[vl.disc] end) as k
  ),
  per_route as (
    select vl.user_id, vl.route_id, max(vl.disc) as disc,
           max((8 + vl.g_style * vl.g_style * 0.35) * vl.w) as pts,
           bool_or(vl.recent) as recent_any, bool_or(vl.classic) as classic
      from counted vl where vl.sent group by vl.user_id, vl.route_id
  ),
  route_keys as (
    select pr.*, k from per_route pr
    cross join lateral unnest(case when pr.disc in ('sport', 'trad') then array[pr.disc, 'rock'] else array[pr.disc] end) as k
  ),
  sends as (
    select rk.user_id,
           jsonb_object_agg(rk.k, jsonb_build_object('life', rk.life, 'yr', rk.yr)) as sends,
           jsonb_object_agg(rk.k, rk.pts) as points
      from (select user_id, k, count(*) as life, count(*) filter (where recent_any) as yr,
                   round(sum(pts)) as pts
              from route_keys group by user_id, k) rk
     group by rk.user_id
  ),
  totals as (
    select pr.user_id, round(sum(pr.pts)) as pts_all,
           count(*) filter (where pr.classic) as classics
      from per_route pr group by pr.user_id
  ),
  onsights as (
    select o.user_id,
           jsonb_object_agg(o.k, jsonb_build_object('life', o.life, 'yr', o.yr)) as onsights,
           jsonb_object_agg(o.k, o.pts) as onsight_pts
      from (select vl.user_id, k, count(*) as life, count(*) filter (where vl.recent) as yr,
                   round(sum((10 + vl.g * vl.g * 0.3) * vl.w)) as pts
              from counted vl
             cross join lateral unnest(case when vl.disc in ('sport', 'trad') then array[vl.disc, 'rock']
                                            when vl.disc = 'bouldering' then array['bouldering']
                                            else array[]::text[] end) as k
             where vl.tt in ('onsight', 'flash') and vl.nth_on_route = 1 and vl.w > 0
             group by vl.user_id, k) o
     group by o.user_id
  ),
  peaks as (
    select vl.user_id, count(distinct vl.area_id) as life,
           count(distinct vl.area_id) filter (where vl.recent) as yr
      from counted vl
     where (vl.tt = 'summit' or vl.summited is true) and vl.raw_disc in ('mountaineering', 'alpine', 'scrambling')
     group by vl.user_id
  ),
  base as (
    select vl.user_id, count(*) as logged,
           count(distinct vl.date_climbed) filter (where vl.recent) as days_yr,
           coalesce(sum(vl.climb_ft) filter (where vl.recent and vl.sent), 0) as vert_yr,
           count(distinct vl.date_climbed) filter (where vl.this_mo) as days_mo,
           coalesce(sum(vl.climb_ft) filter (where vl.this_mo and vl.sent), 0) as vert_mo,
           count(distinct vl.route_id) filter (where vl.this_mo and vl.sent) as sends_mo
      from counted vl group by vl.user_id
  ),
  -- the same counts per discipline key, so a discipline board never shows a career total
  by_key as (
    select bk.user_id, jsonb_object_agg(bk.k, jsonb_build_object(
             'logged', bk.logged, 'daysYr', bk.days_yr, 'vertYr', bk.vert_yr,
             'daysMo', bk.days_mo, 'vertMo', bk.vert_mo, 'sendsMo', bk.sends_mo,
             'classics', bk.classics, 'peaks', jsonb_build_object('life', bk.pk_life, 'yr', bk.pk_yr))) as by
      from (select vk.user_id, vk.k, count(*) as logged,
                   count(distinct vk.date_climbed) filter (where vk.recent) as days_yr,
                   coalesce(sum(vk.climb_ft) filter (where vk.recent and vk.sent), 0) as vert_yr,
                   count(distinct vk.date_climbed) filter (where vk.this_mo) as days_mo,
                   coalesce(sum(vk.climb_ft) filter (where vk.this_mo and vk.sent), 0) as vert_mo,
                   count(distinct vk.route_id) filter (where vk.this_mo and vk.sent) as sends_mo,
                   count(distinct vk.route_id) filter (where vk.sent and vk.classic) as classics,
                   count(distinct vk.area_id) filter (where (vk.tt = 'summit' or vk.summited is true) and vk.raw_disc in ('mountaineering', 'alpine', 'scrambling')) as pk_life,
                   count(distinct vk.area_id) filter (where (vk.tt = 'summit' or vk.summited is true) and vk.raw_disc in ('mountaineering', 'alpine', 'scrambling') and vk.recent) as pk_yr
              from vkeys vk group by vk.user_id, vk.k) bk
     group by bk.user_id
  ),
  stats as (
    select b.user_id, jsonb_build_object('all', jsonb_build_object(
             'logged', b.logged, 'daysYr', b.days_yr, 'vertYr', b.vert_yr,
             'daysMo', b.days_mo, 'vertMo', b.vert_mo, 'sendsMo', b.sends_mo,
             'classics', coalesce(t.classics, 0),
             'sends', coalesce(s.sends, '{}'::jsonb),
             'points', coalesce(s.points, '{}'::jsonb) || jsonb_build_object('all', coalesce(t.pts_all, 0)),
             'onsights', coalesce(o.onsights, '{}'::jsonb),
             'onsightPts', coalesce(o.onsight_pts, '{}'::jsonb),
             'peaks', jsonb_build_object('life', coalesce(pk.life, 0), 'yr', coalesce(pk.yr, 0)),
             'by', coalesce(bk.by, '{}'::jsonb))) as st
      from base b
      left join sends s on s.user_id = b.user_id
      left join totals t on t.user_id = b.user_id
      left join onsights o on o.user_id = b.user_id
      left join peaks pk on pk.user_id = b.user_id
      left join by_key bk on bk.user_id = b.user_id
  ),
  rows0 as (
  select s.id as uid, s.is_me, s.name, s.username, s.show_name, s.avatar, s.location, s.disciplines,
         case when p_scope = 'near' and not s.is_me and s.miles is not null
              then (greatest(1, ceil(s.miles / 5.0)) * 5)::integer end as dist_mi,
         (p_scope = 'near' and o_lat is null) as no_origin,
         (select count(distinct vo.from_id)::integer from vouches vo where vo.to_id = s.id and vo.from_id <> s.id and private.vouch_shown(vo)) as vouches,
         -- contribution points (0333): the one ledger every contributor board reads; in the By-area
         -- scope, only what was added in that area or a place inside it
         (select coalesce(sum(cp.pts), 0)::integer from contribution_points() cp
           where cp.contributor = s.id::text and (p_scope <> 'area' or cp.area_path <@ a_path)) as contribs,
         st.st as st, s.ranks_ok
    from scoped s
    left join stats st on st.user_id = s.id
   where p_scope <> 'area' or st.st is not null
      or exists (select 1 from contribution_points() cp where cp.contributor = s.id::text and cp.area_path <@ a_path)
  ),
  -- 0379: every board the Ranks tab can show, valued exactly as lib/Leaderboards.jsx values a real row:
  -- d = the Climbing type, b = the Ranking. A climber is returned when they are in the top 100 of ANY
  -- board, so each board's top 100 is exact at any population.
  metric as (
    select r.uid, r.is_me, d.disc, b.board, x.s, x.bd, r.vouches, r.contribs, r.disciplines
      from rows0 r
     cross join (values ('all'), ('sport'), ('trad'), ('toprope'), ('bouldering'), ('alpine'), ('mountaineering'),
                        ('scrambling'), ('ice'), ('mixed'), ('aid')) as d(disc)
     cross join lateral (select coalesce(r.st -> 'all', '{}'::jsonb) as s,
                                case when d.disc = 'all' then null
                                     else coalesce(r.st -> 'all' -> 'by' -> d.disc, '{}'::jsonb) end as bd) x
     cross join (values ('points'), ('onsight'), ('sendsYr'), ('peaksYr'), ('peaksLife'), ('vert'),
                        ('days'), ('classics_b'), ('contribs'), ('daysMo'), ('sendsMo'), ('vertMo')) as b(board)
     where r.ranks_ok
  ),
  scored as (
    select m.uid, m.is_me, 'all|' || m.disc || '|' || m.board as bkey,
           case m.board
             when 'points' then coalesce((m.s -> 'points' ->> m.disc)::numeric, 0)
             when 'onsight' then case when m.disc = 'all'
                  then coalesce((m.s -> 'onsightPts' ->> 'rock')::numeric, 0) + coalesce((m.s -> 'onsightPts' ->> 'bouldering')::numeric, 0)
                  else coalesce((m.s -> 'onsightPts' ->> m.disc)::numeric, 0) end
             when 'sendsYr' then coalesce((m.s -> 'sends' -> m.disc ->> 'yr')::numeric, 0)
             when 'peaksYr' then coalesce((coalesce(m.bd, m.s) -> 'peaks' ->> 'yr')::numeric, 0)
             when 'peaksLife' then coalesce((coalesce(m.bd, m.s) -> 'peaks' ->> 'life')::numeric, 0)
             when 'vert' then coalesce((coalesce(m.bd, m.s) ->> 'vertYr')::numeric, 0)
             when 'days' then coalesce((coalesce(m.bd, m.s) ->> 'daysYr')::numeric, 0)
             when 'classics_b' then coalesce((coalesce(m.bd, m.s) ->> 'classics')::numeric, 0)
             when 'contribs' then coalesce(m.contribs, 0)
             when 'daysMo' then coalesce((coalesce(m.bd, m.s) ->> 'daysMo')::numeric, 0)
             when 'sendsMo' then coalesce((coalesce(m.bd, m.s) ->> 'sendsMo')::numeric, 0)
             when 'vertMo' then coalesce((coalesce(m.bd, m.s) ->> 'vertMo')::numeric, 0)
           end as val,
           -- who a discipline board lists (the app's peopleForBoard): anyone with a log or a send in
           -- that discipline, or who climbs it by their profile
           (m.disc = 'all' or m.is_me
            or coalesce((m.s -> 'sends' -> m.disc ->> 'life')::numeric, 0) > 0
            or coalesce((m.bd ->> 'logged')::numeric, 0) > 0
            or (jsonb_typeof(m.disciplines) = 'array' and m.disciplines ? m.disc)) as eligible
      from metric m
  ),
  -- only a score above 0 is ranked, and equal scores share a rank (1, 2, 2, 4)
  ranked_b as (
    select sc.uid, sc.is_me, sc.bkey, sc.val,
           rank() over (partition by sc.bkey order by sc.val desc) as rnk,
           count(*) over (partition by sc.bkey) as n
      from scored sc where sc.eligible and sc.val > 0
  ),
  keep as (select distinct rb.uid from ranked_b rb where rb.rnk <= 100),
  -- your place and every board's size, so "You're #N of M" holds when you sit outside the top 100
  standing as (
    select jsonb_object_agg(g.bkey, jsonb_build_array(g.r, g.n)) as sd
      from (select rb.bkey, max(rb.n) as n, max(rb.rnk) filter (where rb.is_me) as r
              from ranked_b rb group by rb.bkey) g
  )
  select r.uid, r.is_me, r.name, r.username, r.show_name, r.avatar, r.location, r.disciplines, r.dist_mi, r.no_origin,
         r.vouches, r.contribs,
         case when r.is_me then coalesce(r.st, '{}'::jsonb) || jsonb_build_object('standing', coalesce((select sd.sd from standing sd), '{}'::jsonb))
              else r.st end
    from rows0 r
   where r.is_me or r.uid in (select kp.uid from keep kp)
   order by r.is_me desc, coalesce((r.st -> 'all' ->> 'logged')::integer, 0) desc, r.uid;
end $function$;

drop function if exists public.rank_breakdown(uuid, text);
CREATE FUNCTION public.rank_breakdown(p_user uuid, p_area_id text DEFAULT NULL::text)
 RETURNS TABLE(log_id uuid, hidden boolean, route_id text, route_name text, grade text, area_name text, date_climbed date, tick_type text, tier text, disc text, raw_disc text, sent boolean, recent boolean, this_mo boolean, classic boolean, climb_ft numeric, send_pts numeric, onsight_pts numeric, route_key text, day_key text, peak_key text, summary jsonb)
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
           (rl.date_climbed >= date_trunc('month', current_date)::date) as this_mo,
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
           bool_or(is_sent and classic) as cl, bool_or(is_sent and classic and visible) as cl_vis,
           bool_or(is_sent and this_mo) as s_mo, bool_or(is_sent and this_mo and visible) as s_mo_vis
      from keyed group by k, route_id
  ),
  route_agg as (
    select k,
           round(coalesce(sum(b_all), 0)) as p_total, coalesce(sum(b_vis), 0) as p_vis, coalesce(sum(b_all), 0) as p_exact,
           count(*) filter (where s_rec) as s_total, count(*) filter (where s_rec_vis) as s_vis,
           count(*) filter (where cl) as c_total, count(*) filter (where cl_vis) as c_vis,
           count(*) filter (where s_mo) as sm_total, count(*) filter (where s_mo_vis) as sm_vis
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
           count(distinct area_id) filter (where is_summit and visible) as pl_vis,
           coalesce(sum(climb_ft) filter (where is_sent and this_mo), 0) as vm_total,
           coalesce(sum(climb_ft) filter (where is_sent and this_mo and visible), 0) as vm_vis,
           count(distinct date_climbed) filter (where this_mo) as dm_total,
           count(distinct date_climbed) filter (where this_mo and visible) as dm_vis
      from keyed group by k
  ),
  per_key as (
    select l.k, r.p_total, r.p_vis, r.p_exact, r.s_total, r.s_vis, r.c_total, r.c_vis, r.sm_total, r.sm_vis,
           -- Onsight on All is rock + bouldering, each rounded apart, as leaderboard() scores it
           case when l.k = 'all' then (select coalesce(sum(o.o_total), 0) from log_agg o where o.k in ('rock', 'bouldering')) else l.o_total end as o_total,
           case when l.k = 'all' then (select coalesce(sum(o.o_vis), 0) from log_agg o where o.k in ('rock', 'bouldering')) else l.o_vis end as o_vis,
           case when l.k = 'all' then (select coalesce(sum(o.o_exact), 0) from log_agg o where o.k in ('rock', 'bouldering')) else l.o_exact end as o_exact,
           l.v_total, l.v_vis, l.d_total, l.d_vis, l.py_total, l.py_vis, l.pl_total, l.pl_vis,
           l.vm_total, l.vm_vis, l.dm_total, l.dm_vis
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
             'peaksLife',  jsonb_build_object('total', pk.pl_total, 'vis', pk.pl_vis, 'priv', pk.pl_total > pk.pl_vis),
             'sendsMo',    jsonb_build_object('total', coalesce(pk.sm_total, 0), 'vis', coalesce(pk.sm_vis, 0), 'priv', coalesce(pk.sm_total, 0) > coalesce(pk.sm_vis, 0)),
             'vertMo',     jsonb_build_object('total', pk.vm_total, 'vis', pk.vm_vis, 'priv', pk.vm_total > pk.vm_vis),
             'daysMo',     jsonb_build_object('total', pk.dm_total, 'vis', pk.dm_vis, 'priv', pk.dm_total > pk.dm_vis))) as j
      from per_key pk
  )
  select x.log_id, x.hidden, x.route_id, x.route_name, x.grade, x.area_name, x.date_climbed, x.tick_type, x.tier, x.disc,
         x.raw_disc, x.sent, x.recent, x.this_mo, x.classic, x.climb_ft, x.send_pts, x.onsight_pts, x.route_key, x.day_key, x.peak_key, x.summary
    from (
      -- the lines: only the logs this viewer may read (0599)
      select c.id as log_id, false as hidden, c.route_id, c.rname as route_name, c.rgrade as grade, c.aname as area_name,
             c.date_climbed, c.tick_type,
             case when c.tier = 'confirmed' then 'confirmed' when c.gps then 'gps' when c.tier = 'evidence' then 'photo' else 'self' end as tier,
             c.disc, c.raw_disc, c.is_sent as sent, c.recent, c.this_mo, c.classic, c.climb_ft::numeric as climb_ft,
             c.sp as send_pts, c.op as onsight_pts, c.route_id as route_key, c.date_climbed::text as day_key,
             case when c.is_summit then c.area_id end as peak_key, null::jsonb as summary,
             0 as o0, c.date_climbed as o1, c.created_at as o2
        from scored c where c.visible
      union all
      -- the summary: every board's number and what the visible lines add, from this same snapshot (0601)
      select null::uuid, true, null::text, null::text, null::text, null::text, null::date, null::text, null::text, null::text,
             null::text, null::boolean, null::boolean, null::boolean, null::boolean, null::numeric, null::numeric, null::numeric, null::text,
             null::text, null::text, coalesce((select j from summary), '{}'::jsonb),
             1, null::date, null::timestamptz
    ) x
   order by x.o0, x.o1 desc nulls last, x.o2 desc nulls last;
end $function$;

revoke all on function public.rank_breakdown(uuid, text) from public, anon;
grant execute on function public.rank_breakdown(uuid, text) to authenticated;

commit;
