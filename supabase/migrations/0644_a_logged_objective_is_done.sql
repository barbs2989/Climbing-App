-- 0644: an objective you have CLIMBED is done (owner, 2026-12-09: "logged means done").
--
-- An objective is an intent: the app finds partners for it, warns about it and says when somebody else climbs it.
-- Logging the climb did not end any of that. The row gained a Logged pill in the Logbook and nothing else changed,
-- so a climber who summited last month was still offered to others as wanting the route, still counted in
-- "N want this" and still got fire and "someone climbed your objective" alerts for it.
--
-- Now an objective is LIVE until its owner logs a completed climb of that route. Completed is the rule route_stats
-- already uses for a send: any tick except Attempt, Turned around, Fell, Hung, Project and Conditions, so a bail
-- keeps the objective live. So does a report with no tick and no stars: that is an older conditions-only (scout)
-- report, the rule lib/tripReportRow.js isScoutRow reads, not a climb. The row stays in the list; nothing is deleted.
--
--   * objectives.revived_at: "Still want it" (revive_objective) stamps it, and only a completed log made AFTER that
--     moment ends the objective again. A climber who means to repeat a route is one tap from being matched on it.
--     A log FILED before the climb was saved does not end it either: saving a route you already logged says you
--     want it again. So the test is "a completed log filed (climb_logs.created_at) after
--     coalesce(revived_at, created_at)". It is the filing time on purpose, not date_climbed and not updated_at:
--     a climb from years ago logged today is still the climber saying they have done it, and updated_at moves
--     on any edit (changing who may read a report would end an objective). The known cost: an Attempt logged
--     before the save and later edited into a send does not end the objective; the climber removes it by hand.
--   * private.objective_live() is the one test. Every reader that acts on an objective for somebody now asks it:
--     partners_by_objective, match_objectives_of_users, objective_counts, route_stats ('objectives'),
--     objective_private_logs, push_on_climb_log, push_fire_targets and objectives_of_user (a profile). Each body below is its latest definition
--     (the migration named above it) with that one condition added; signatures and grants are unchanged.
--   * my_done_objectives(): the caller's objectives that are done, so the app shows what the server decided
--     and keeps no second copy of the rule.
--
-- The climber's OWN reads of their list (the table, under the owner-only policy of 0615) are untouched.

begin;

alter table public.objectives add column if not exists revived_at timestamptz;

create or replace function private.objective_live(p_user uuid, p_route text, p_since timestamptz) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select not exists (
    select 1 from climb_logs l
     where l.user_id = p_user and l.route_id = p_route
       and coalesce(l.tick_type, '') not in ('Attempt', 'Turned around', 'Fell', 'Hung', 'Project', 'Conditions')
       and not (coalesce(l.tick_type, '') = '' and l.stars is null)
       and l.created_at > coalesce(p_since, '-infinity'::timestamptz));
$$;
revoke all on function private.objective_live(uuid, text, timestamptz) from public, anon, authenticated;

create or replace function public.my_done_objectives() returns setof text
language sql stable security definer set search_path = public, pg_temp as $$
  select o.route_id from objectives o
   where auth.uid() is not null and o.user_id = auth.uid()
     and not private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at));
$$;
revoke all on function public.my_done_objectives() from public, anon;
grant execute on function public.my_done_objectives() to authenticated, service_role;

-- "Still want it": the server's clock, not the phone's, so a phone running slow cannot stamp a moment
-- before the log it is meant to outlast. True when the caller holds that objective.
create or replace function public.revive_objective(p_route text) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_n integer;
begin
  if auth.uid() is null then raise exception 'sign in to change your objectives'; end if;
  update objectives set revived_at = now() where user_id = auth.uid() and route_id = p_route;
  get diagnostics v_n = row_count;
  return v_n = 1;
end;
$$;
revoke all on function public.revive_objective(text) from public, anon;
grant execute on function public.revive_objective(text) to authenticated, service_role;

-- partners_by_objective: as 0563, counting only objectives still live.
CREATE OR REPLACE FUNCTION public.partners_by_objective(p_route_ids text[] DEFAULT NULL::text[], p_area_id text DEFAULT NULL::text, p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_radius_mi integer DEFAULT NULL::integer, p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, name text, username text, avatar text, bio text, location text, disciplines jsonb, sport_grade text, trad_grade text, boulder_grade text, show_name boolean, resume_public boolean, availability text[], avail_week text[], hiking_speed_ft_hr integer, dist_mi integer, shared_route_ids text[], shared_count integer, listed boolean, listing_note text, free_from date, free_to date, saved boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  n integer := least(greatest(coalesce(p_limit, 50), 1), 50);
  r double precision := least(greatest(coalesce(p_radius_mi, 50), 10), 500);
  apath ltree;
begin
  if auth.uid() is null then raise exception 'sign in to search for partners'; end if;
  if p_route_ids is null and p_area_id is null then raise exception 'a route or an area is required'; end if;
  if coalesce(array_length(p_route_ids, 1), 0) > 500 then raise exception 'too many routes'; end if;
  if p_area_id is not null then
    select a.path into apath from areas a where a.id = p_area_id;
    if apath is null then raise exception 'unknown area'; end if;
  end if;
  if (p_lat is null) <> (p_lng is null)
     or (p_lat is not null and (p_lat not between -90 and 90 or p_lng not between -180 and 180)) then
    raise exception 'a valid origin is required';
  end if;
  return query
    with src as (
      select o.user_id, o.route_id, o.created_at, false as is_listed, null::text as note, null::date as ff, null::date as ft
      from objectives o
      where private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))
      union all
      select l.user_id, l.route_id, l.created_at, true, l.note,
             case when l.free_to is not null and l.free_to >= current_date - 1 then l.free_from end,
             case when l.free_to is not null and l.free_to >= current_date - 1 then l.free_to end
      from route_partner_listings l
    ), u as (
      -- one row per (climber, route): a route both saved and listed counts once, as listed
      select s.user_id, s.route_id, max(s.created_at) as at, bool_or(s.is_listed) as is_listed, bool_or(not s.is_listed) as is_saved,
             max(s.note) as note, max(s.ff) as ff, max(s.ft) as ft
      from src s
      join routes rt on rt.id = s.route_id
      join areas a on a.id = rt.area_id
      where s.user_id <> auth.uid()
        and (p_route_ids is null or s.route_id = any(p_route_ids))
        and (rt.discipline not in ('trad','sport','toprope','aid','bouldering') or a.area_type = 'peak')
        and (apath is null or a.path <@ apath)
      group by s.user_id, s.route_id
    ), m as (
      select u.user_id, array_agg(u.route_id order by u.is_listed desc, u.at desc) as ids, count(*)::integer as cnt,
             bool_or(u.is_listed) as is_listed, bool_or(u.is_saved) as is_saved,
             (array_agg(u.note order by u.at desc) filter (where u.is_listed))[1] as note,
             (array_agg(u.ff order by u.at desc) filter (where u.is_listed))[1] as ff,
             (array_agg(u.ft order by u.at desc) filter (where u.is_listed))[1] as ft
      from u
      group by u.user_id
    ), d as (
      select p.*, m.ids, m.cnt, m.is_listed, m.is_saved, m.note as l_note, m.ff, m.ft,
             case when p_lat is null or (round(z.lat::numeric, 1))::double precision is null then null else 3958.8 * 2 * asin(sqrt(
                 power(sin(radians((round(z.lat::numeric, 1))::double precision - p_lat) / 2), 2)
               + cos(radians(p_lat)) * cos(radians((round(z.lat::numeric, 1))::double precision)) * power(sin(radians((round(z.lng::numeric, 1))::double precision - p_lng) / 2), 2))) end as miles
      from m
      join profiles p on p.id = m.user_id
      left join profile_zips pz on pz.user_id = p.id
      left join zip_centroids z on z.zip = pz.zip
      where p.discoverable = true and not profile_owner_blocked_me(p.id)
        and private.is_active_user(p.id)
    )
    select d.id, d.public_name, d.username, d.avatar, d.bio, d.location, d.disciplines,
           d.sport_grade, d.trad_grade, d.boulder_grade, d.show_name, d.resume_public,
           d.availability, d.avail_week, d.hiking_speed_ft_hr,
           case when d.miles is null then null else (greatest(1, ceil(d.miles / 5.0)) * 5)::integer end,
           d.ids[1:20], d.cnt, d.is_listed, d.l_note, d.ff, d.ft, d.is_saved
    from d
    where p_lat is null or (d.miles is not null and d.miles <= r)
    order by d.is_listed desc, d.cnt desc, d.miles nulls last, d.id
    limit n;
end;
$function$;

-- match_objectives_of_users: as 0300, counting only objectives still live.
create or replace function public.match_objectives_of_users(p_ids uuid[])
returns table(user_id uuid, route_id text)
language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null then raise exception 'sign in to see objectives'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 200 then raise exception 'too many climbers'; end if;
  return query
    select o.user_id, o.route_id
    from objectives o
    join routes rt on rt.id = o.route_id
    join areas a on a.id = rt.area_id
    join profiles p on p.id = o.user_id
    where o.user_id = any(p_ids)
      and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))
      and (rt.discipline not in ('trad','sport','toprope','aid','bouldering') or a.area_type = 'peak')
      and (p.id = auth.uid() or (p.discoverable = true and not profile_owner_blocked_me(p.id)))
    order by o.user_id, o.created_at desc;
end;
$function$;

-- route_stats: as 0537, counting only objectives still live.
create or replace function public.route_stats(p_route text)
returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  with logs as (
    select l.user_id, l.date_climbed, l.tick_type, l.summited, l.outcome_reasons,
           l.car_to_car_minutes, l.party_size, l.grade_feel,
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
    'party_median',    (select case when count(*) >= 3
                                    then percentile_cont(0.5) within group (order by p) end from party)
  );
$$;

-- objective_private_logs: as 0425, counting only objectives still live.
create or replace function public.objective_private_logs(p_days integer default 30)
returns table(id uuid, route_id text, date_climbed date, tick_type text, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select private.opaque_log_id(l.id), l.route_id, l.date_climbed, l.tick_type, l.created_at
    from climb_logs l
   where auth.uid() is not null
     and l.route_id in (select o.route_id from objectives o where o.user_id = auth.uid() and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at)))
     and l.user_id <> auth.uid()
     and l.date_climbed >= current_date - least(greatest(coalesce(p_days, 30), 1), 90)
     and l.trip_report_visibility is distinct from 'public'
     and l.moderation = 'visible'
     and not (l.trip_report_visibility = 'friends' and is_my_friend(l.user_id))
     and not (l.trip_report_visibility = 'crew' and l.crew_id in (
           select cm.crew_id from crew_members cm where cm.user_id = auth.uid() and cm.status = 'confirmed'))
     and not exists (select 1 from blocked_users b
                      where (b.blocker = l.user_id and b.blocked = auth.uid())
                         or (b.blocker = auth.uid() and b.blocked = l.user_id))
   order by l.date_climbed desc, l.created_at desc
   limit 40;
$$;

-- push_on_climb_log: as 0598, counting only objectives still live.
create or replace function public.push_on_climb_log() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_route text;
  r       record;
  v_named boolean;
begin
  if new.moderation <> 'visible' or new.date_climbed < current_date - 14 or new.date_climbed > current_date + 1 then return null; end if;
  select name into v_route from routes where id = new.route_id;
  if v_route is null then return null; end if;
  for r in select o.user_id as uid from objectives o where o.route_id = new.route_id and o.user_id <> new.user_id and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at)) limit 200
  loop
    begin
      v_named := new.trip_report_visibility = 'public'
              or (new.trip_report_visibility = 'friends' and exists (
                    select 1 from connections c where c.status = 'accepted'
                       and ((c.requester = new.user_id and c.addressee = r.uid) or (c.requester = r.uid and c.addressee = new.user_id))))
              or (new.trip_report_visibility = 'crew' and new.crew_id is not null and exists (
                    select 1 from crew_members cm where cm.crew_id = new.crew_id and cm.user_id = r.uid and cm.status = 'confirmed'));
      perform push_enqueue(r.uid, 'objectives', new.user_id, v_route,
                           case when v_named then push_name(new.user_id) else 'A climber' end || ' logged it. It’s on your objectives.',
                           '?route=' || new.route_id, 'objlog-' || new.route_id);
    exception when others then
      raise notice 'push_on_climb_log skipped one climber: %', sqlerrm;
    end;
  end loop;
  return null;
exception when others then
  raise notice 'push_on_climb_log skipped: %', sqlerrm;
  return null;
end;
$$;

-- push_fire_targets: as 0598, counting only objectives still live.
create or replace function public.push_fire_targets()
returns table (user_id uuid, route_id text, route_name text, lat double precision, lng double precision)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if to_regclass('public.push_subscriptions') is null then return; end if;
  return query
    select o.user_id, r.id, r.name, a.lat::double precision, a.lng::double precision
      from objectives o
      join routes r on r.id = o.route_id
      join areas a on a.id = r.area_id
     where a.lat is not null and a.lng is not null
       and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))
       and push_allowed(o.user_id)
       and exists (select 1 from push_subscriptions s where s.user_id = o.user_id)
       and not exists (select 1 from notification_state ns where ns.user_id = o.user_id and ns.prefs -> 'objectives' = 'false'::jsonb)
     order by o.user_id, o.created_at nulls last, r.id;
end;
$$;

-- objective_counts: as 0615, counting only objectives still live.
create or replace function public.objective_counts(p_route_ids text[])
returns table(route_id text, n integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if coalesce(array_length(p_route_ids, 1), 0) > 500 then raise exception 'too many climbs'; end if;
  return query
    select o.route_id, count(*)::integer
      from objectives o
     where o.route_id = any(p_route_ids)
       and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))
     group by o.route_id;
end;
$$;

-- objectives_of_user: as 0615, and another climber's profile lists only the objectives still live.
-- Your own list comes back whole: the Logbook shows what you have done, the profile says what you want.
create or replace function public.objectives_of_user(p_user uuid)
returns table(route_id text, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select o.route_id, o.created_at
    from objectives o
    join profiles p on p.id = o.user_id
   where o.user_id = p_user
     and (p_user = auth.uid()
          or (not profile_owner_blocked_me(p.id)
              and (p.discoverable = true or (auth.uid() is not null and is_my_friend(p.id)))
              and private.objective_live(o.user_id, o.route_id, coalesce(o.revived_at, o.created_at))))
   order by o.created_at desc;
$$;

commit;
