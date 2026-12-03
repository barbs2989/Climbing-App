-- 0568: Ranks redesign (owner grilling, 2026-12-02).
--
-- 1. SEND POINTS and ONSIGHT POINTS count only BACKED climbs: one a tagged partner confirmed, or one
--    with a recorded GPS track of the climb (log_track_backs_climb, 0208). Both score in full (×1).
--    A self-logged climb, or one backed only by a photo, scores nothing on these two boards: any new
--    photo passes 0208's first-use test, so a photo proves a picture was taken, not that the climb was.
--    Until now every climb counted (partner ×1, photo or GPS ×0.75, self ×0.5), and a climber could
--    reach the top of Send points with climbs nobody saw.
-- 2. The EFFORT boards (Sends 1yr, Days 1yr, Vert 1yr, Peaks, Classic climbs) keep counting every
--    logged climb, as before.
-- 3. The "Backed climbs only" switch is gone from the app, so the 'backed' half of every board is
--    no longer computed: stats carry one set, under 'all' (the key the app already reads).
-- 4. Two boards leave: Logged ('active') and Total sends ('sendsLife'). Their numbers stay in stats.
--
-- 5. rankable_logs() returns one more column, gps: the log's own track is a recording of the climb
--    (log_track_backs_climb, 0208), computed ONCE here for a log no partner confirmed. Its tiers are unchanged
--    ('evidence' is still a photo OR a track), so nothing that reads them changes. But its one-log-per-route-
--    per-day pick now prefers a GPS-backed log over a photo-only one: with 'evidence' as one tier, a photo log
--    made first won the day and its GPS twin, the only log that scores points, was dropped (review #4161).
--    leaderboard() and rank_breakdown() are its only callers (checked in the migrations and in pg_proc).
-- 6. 0565 (merged first) put two rules into rankable_logs(): a log counts only while moderation = 'visible',
--    and only while its author is an active account (private.is_active_user: not banned, not suspended).
--    This file comes AFTER 0565 and redefines rankable_logs, so both rules are restated here. 0565 also handed
--    this redesign the people clause it left out: a banned or suspended climber is on no board (Vouched and
--    Contributions included), and their breakdown is not readable by others.
-- rank_breakdown() repeats leaderboard()'s counting; check:rank-breakdown holds the two equal.

begin;

-- A new result column changes the function's type, so it is dropped and made again (with 0507's grants).
drop function if exists public.rankable_logs(uuid[]);
CREATE FUNCTION public.rankable_logs(p_users uuid[])
 RETURNS TABLE(id uuid, user_id uuid, route_id text, date_climbed date, tick_type text, created_at timestamp with time zone, is_report boolean, tier text, nth_on_route bigint, gps boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with raw as (
    select l.id, l.user_id, l.route_id, l.date_climbed, l.tick_type, l.created_at,
           (coalesce(l.trip_report_visibility, '') in ('public', 'crew', 'friends')
            and (btrim(coalesce(l.notes, '')) <> '' or cardinality(coalesce(l.cond_tags, '{}')) > 0
                 or btrim(coalesce(l.beta, '')) <> '')) as is_report,
           l.partners, l.photo_taken_on, l.photo_near_route, l.photo_hash, l.gpx_track,
           coalesce(ro.lat, ra.lat) as rlat, coalesce(ro.lng, ra.lng) as rlng
      from climb_logs l
      join routes ro on ro.id = l.route_id
      join areas ra on ra.id = ro.area_id
     where l.user_id = any(p_users)
       and l.date_climbed is not null
       and l.date_climbed <= current_date + 1
       and l.moderation = 'visible'
       and private.is_active_user(l.user_id)
       and not exists (select 1 from climb_log_confirmations c
                        where c.log_id = l.id and c.verdict = 'denied' and c.partner_id = any(l.partners))
  ),
  good_conf as (
    select c.log_id, r.user_id as author, c.partner_id, r.date_climbed
      from raw r
      join climb_log_confirmations c on c.log_id = r.id
     where c.verdict = 'confirmed'
       and c.partner_id = any(r.partners) and c.partner_id <> r.user_id
       and exists (select 1 from verification_records v
                    where v.user_id = c.partner_id and v.verification_type = 'email' and v.status = 'verified')
       and exists (select 1 from connections cn where cn.status = 'accepted'
                    and ((cn.requester = r.user_id and cn.addressee = c.partner_id)
                      or (cn.addressee = r.user_id and cn.requester = c.partner_id)))
       and not exists (select 1 from blocked_users b
                        where (b.blocker = r.user_id and b.blocked = c.partner_id)
                           or (b.blocker = c.partner_id and b.blocked = r.user_id))
  ),
  -- Any one partner backs at most 12 of your climbs a calendar year.
  capped_conf as (
    select g.log_id,
           row_number() over (partition by g.author, g.partner_id, extract(year from g.date_climbed)
                              order by g.date_climbed, g.log_id) as nth
      from good_conf g
  ),
  backed as (
    select r.*,
           exists (select 1 from capped_conf cc where cc.log_id = r.id and cc.nth <= 12) as conf,
           (r.photo_taken_on between r.date_climbed - 1 and r.date_climbed + 1
            and r.photo_near_route is not false
            and photo_is_first_use(r.id, r.photo_hash)) as photo_ok
      from raw r
  ),
  tiered as (
    select b.*,
           -- the track test runs once, and only where no partner already backs the log
           (not b.conf and b.gpx_track is not null
            and log_track_backs_climb(b.gpx_track, b.date_climbed, b.rlat, b.rlng)) as gps_ok
      from backed b
  ),
  tiered2 as (
    select t.*,
           case when t.conf then 'confirmed' when t.photo_ok or t.gps_ok then 'evidence' else 'self' end as tier
      from tiered t
  ),
  one_a_day as (
    select t.*,
           row_number() over (partition by t.user_id, t.route_id, t.date_climbed
                              order by case when t.conf then 0 when t.gps_ok then 1 when t.photo_ok then 2 else 3 end,
                                       t.created_at, t.id) as rn_day
      from tiered2 t
  ),
  deduped as (
    select d.*,
           row_number() over (partition by d.user_id, d.date_climbed order by d.created_at, d.id) as rn_cap,
           row_number() over (partition by d.user_id, d.route_id order by d.date_climbed, d.created_at, d.id) as nth
      from one_a_day d where d.rn_day = 1
  )
  select x.id, x.user_id, x.route_id, x.date_climbed, x.tick_type, x.created_at,
         x.is_report, x.tier, x.nth, x.gps_ok
    from deduped x where x.rn_cap <= 30;
$function$;

revoke all on function public.rankable_logs(uuid[]) from public;
revoke all on function public.rankable_logs(uuid[]) from anon;
revoke all on function public.rankable_logs(uuid[]) from authenticated;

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
           coalesce(sum(vl.climb_ft) filter (where vl.recent and vl.sent), 0) as vert_yr
      from counted vl group by vl.user_id
  ),
  -- the same counts per discipline key, so a discipline board never shows a career total
  by_key as (
    select bk.user_id, jsonb_object_agg(bk.k, jsonb_build_object(
             'logged', bk.logged, 'daysYr', bk.days_yr, 'vertYr', bk.vert_yr,
             'classics', bk.classics, 'peaks', jsonb_build_object('life', bk.pk_life, 'yr', bk.pk_yr))) as by
      from (select vk.user_id, vk.k, count(*) as logged,
                   count(distinct vk.date_climbed) filter (where vk.recent) as days_yr,
                   coalesce(sum(vk.climb_ft) filter (where vk.recent and vk.sent), 0) as vert_yr,
                   count(distinct vk.route_id) filter (where vk.sent and vk.classic) as classics,
                   count(distinct vk.area_id) filter (where (vk.tt = 'summit' or vk.summited is true) and vk.raw_disc in ('mountaineering', 'alpine', 'scrambling')) as pk_life,
                   count(distinct vk.area_id) filter (where (vk.tt = 'summit' or vk.summited is true) and vk.raw_disc in ('mountaineering', 'alpine', 'scrambling') and vk.recent) as pk_yr
              from vkeys vk group by vk.user_id, vk.k) bk
     group by bk.user_id
  ),
  stats as (
    select b.user_id, jsonb_build_object('all', jsonb_build_object(
             'logged', b.logged, 'daysYr', b.days_yr, 'vertYr', b.vert_yr,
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
         (select count(distinct vo.from_id)::integer from vouches vo where vo.to_id = s.id and vo.from_id <> s.id) as vouches,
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
                        ('days'), ('classics_b'), ('vouched'), ('contribs')) as b(board)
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
             when 'vouched' then coalesce(m.vouches, 0)
             when 'contribs' then coalesce(m.contribs, 0)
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

-- rank_breakdown: leaderboard()'s counting for one climber (0357/0427). tier now names what backs a
-- climb: 'confirmed' (a partner), 'gps' (a recorded track), 'photo' (a photo only) or 'self'.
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
   order by c.date_climbed desc, c.created_at desc;
end $function$;

commit;
