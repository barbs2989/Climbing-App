-- 0661: a log can say what GRADE the climber thinks the climb is, and ROUTE STATS counts the votes
-- (theCrag audit item 2, owner-approved 2026-12-02).
--
-- WHY: theCrag's community grade and UKC's grade-vote spread are how climbers there learn that a
-- route's book grade is soft or stiff. 0537 asked only how the SHOWN grade felt (soft / right /
-- stiff); a picked grade says by how much.
--
-- WHAT: one nullable column, climb_logs.grade_vote, a grade written exactly as the log form's grade
-- ladder writes it (ADDR_GRADES in ClimbMatchCore.jsx: "5.10b", "V4", "WI3+"). route_stats returns
-- `grade_votes`, a count per grade, ONE vote per climber (their latest log that names one), counts
-- only and no names, like star_counts and grade_feel. The app orders the grades by its own ladder
-- and states the middle vote only from 5 votes. routes.grade is NEVER changed by a vote.
-- No grade_vote_num: lib/grade.js's sort number is too coarse to rank votes (V3-, V3 and V3+ all
-- score 3; "Class 4" scores above "5.0"), and the ladder's own order is right.
--
-- GRANT: 0501 revoked climb_logs from anon and granted every column back by name; a column added
-- after it is invisible signed out until granted (0540 had to do this for 0537's grade_feel).

begin;

alter table public.climb_logs
  add column if not exists grade_vote text
  constraint climb_logs_grade_vote_chk check (grade_vote is null or (length(grade_vote) between 1 and 16 and grade_vote !~ '[\r\n]'));

comment on column public.climb_logs.grade_vote is
  'The grade the climber thinks this climb is, as the log form''s ladder writes it. Null = no vote. Never changes routes.grade.';

grant select (grade_vote) on public.climb_logs to anon;

create or replace function public.route_stats(p_route text)
returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  with logs as (
    select l.user_id, l.date_climbed, l.tick_type, l.summited, l.outcome_reasons,
           l.car_to_car_minutes, l.party_size, l.grade_feel, l.grade_vote, l.created_at,
           (l.trip_report_visibility = 'public') as public,
           (l.tick_type is distinct from 'Conditions') as climb,
           (coalesce(l.tick_type, '') not in ('Attempt', 'Turned around', 'Fell', 'Hung', 'Project', 'Conditions')) as sent
      from climb_logs l
     where l.route_id = p_route and l.moderation = 'visible'
  ), header as (
    select rr.user_id, rr.stars from route_ratings rr where rr.route_id = p_route
  ), logged as (
    select distinct on (cl.user_id) cl.user_id, cl.stars::smallint as stars
      from climb_logs cl
     where cl.route_id = p_route and cl.stars between 1 and 5
       and cl.trip_report_visibility = 'public' and cl.moderation = 'visible'
       and not exists (select 1 from header h where h.user_id = cl.user_id)
     order by cl.user_id, cl.date_climbed desc nulls last, cl.created_at desc
  ), votes as (
    select stars from header union all select stars from logged
  ), views as (
    select count(*) as total,
           count(*) filter (where day > (now() at time zone 'utc')::date - 30) as last30,
           min(day) as since
      from route_views where route_id = p_route
  ), grade_votes as (
    -- ONE vote a climber: their latest log of this climb that names a grade.
    select distinct on (user_id) grade_vote as g
      from logs
     where climb and grade_vote is not null
     order by user_id, date_climbed desc nulls last, created_at desc
  ), c2c as (
    select car_to_car_minutes as m from logs
     where climb and car_to_car_minutes between 10 and 20160
  ), party as (
    select party_size as p from logs where climb and party_size between 1 and 30
  )
  select jsonb_build_object(
    'views_total',     (select total from views),
    'views_30d',       (select last30 from views),
    'views_since',     (select since from views),
    'climbs',          (select count(*) from logs where climb),
    'climbers',        (select count(distinct user_id) from logs where climb),
    'sends',           (select count(*) from logs where sent),
    'senders',         (select count(distinct user_id) from logs where sent),
    'climbers_12m',    (select count(distinct user_id) from logs where climb and date_climbed > current_date - 365),
    'senders_12m',     (select count(distinct user_id) from logs where sent and date_climbed > current_date - 365),
    'last_climbed',    (select max(date_climbed) from logs where climb and public),
    'objectives',      (select count(distinct o.user_id) from objectives o where o.route_id = p_route and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))),
    'star_counts',     (select jsonb_build_array(
                          count(*) filter (where stars = 1), count(*) filter (where stars = 2),
                          count(*) filter (where stars = 3), count(*) filter (where stars = 4),
                          count(*) filter (where stars = 5)) from votes),
    'sends_by_month',  (select jsonb_agg(coalesce(c.n, 0) order by m.m)
                          from generate_series(1, 12) as m(m)
                          left join (select extract(month from date_climbed)::int as m, count(*) as n
                                       from logs where sent and date_climbed is not null group by 1) c
                            on c.m = m.m),
    'tick_counts',     (select coalesce(jsonb_object_agg(t, n), '{}'::jsonb)
                          from (select tick_type as t, count(*) as n from logs
                                 where climb and tick_type is not null and tick_type <> ''
                                 group by 1) x),
    'summit_answers',  (select count(*) from logs where climb and summited is not null),
    'summits',         (select count(*) from logs where climb and summited),
    'turnback_reasons',(select coalesce(jsonb_object_agg(r, n), '{}'::jsonb)
                          from (select r, count(*) as n from logs, unnest(outcome_reasons) as r
                                 where climb and r is not null and r <> '' group by 1) x),
    'c2c_n',           (select count(*) from c2c),
    'c2c_median_min',  (select case when count(*) >= 3
                                    then round(percentile_cont(0.5) within group (order by m))::int end from c2c),
    'party_n',         (select count(*) from party),
    'grade_feel',      (select jsonb_build_object(
                          'soft',  count(*) filter (where grade_feel = 'soft'),
                          'right', count(*) filter (where grade_feel = 'right'),
                          'stiff', count(*) filter (where grade_feel = 'stiff'))
                          from logs where climb),
    'grade_votes',     (select coalesce(jsonb_object_agg(g, n), '{}'::jsonb)
                          from (select g, count(*) as n from grade_votes group by 1) x),
    'party_median',    (select case when count(*) >= 3
                                    then percentile_cont(0.5) within group (order by p) end from party)
  );
$$;


commit;
