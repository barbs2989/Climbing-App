-- 0563: a BANNED or currently SUSPENDED climber is left out of partner search, the partner browse list,
-- name search and the open-crew listings.
--
-- set_account_standing (0264) refuses a banned climber's sign-in and every suspended climber's writes, but
-- nothing that LISTS climbers asked about standing: partners_near, partners_in_area, partners_for_my_areas
-- and partners_by_objective (the route page's Find tab too), the "Everyone" browse read and the name search
-- (both plain selects on profiles), and crew_listings. So a banned climber still showed with their crags,
-- distance and match %, and the requests others sent them went nowhere.
--
--   1. The four partner searches are their LIVE definitions (partners_by_objective and partners_near from
--      0502, partners_for_my_areas and partners_in_area from 0548) with ONE line added after the
--      discoverable test: `and private.is_active_user(p.id)`. They are definers, so they may call it;
--      create or replace keeps their EXECUTE grants.
--   2. The browse list and the name search read profiles directly, and profiles is public-read by policy
--      (0009), so they cannot be filtered without the standing. Two definers return only the IDS to list:
--      partner_browse_ids(limit) and profile_search_ids(term). The client then reads those rows from
--      profiles exactly as before, so which COLUMNS a reader gets stays lib/profileCols.js and its grants
--      (0434). Neither returns standing, only who is listed; the standing itself stays unreadable (0441).
--   3. crew_listings runs with its owner's rights (0376), but a function in a view is called with the
--      READER's rights, and private.is_active_user is not executable by anon or authenticated (0441). So
--      the view tests account_standing inline, the same condition as private.is_active_user, against the
--      crew's ORGANIZER. Otherwise the view is 0518's.
--
-- A suspension that has run out (until <= now()) lists the climber again with no write: the test is the
-- same as is_active_user's.

begin;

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

CREATE OR REPLACE FUNCTION public.partners_for_my_areas(p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_radius_mi integer DEFAULT NULL::integer, p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, name text, username text, avatar text, bio text, location text, disciplines jsonb, sport_grade text, trad_grade text, boulder_grade text, show_name boolean, resume_public boolean, availability text[], avail_week text[], hiking_speed_ft_hr integer, dist_mi integer, listed_area_ids text[], listed_area_names text[], listed_area_paths text[], listed_disciplines text[], free_from date, free_to date, listed_above boolean, shared_count integer, via_area_names text[])
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  n integer := least(greatest(coalesce(p_limit, 50), 1), 50);
  r double precision := least(greatest(coalesce(p_radius_mi, 50), 10), 500);
begin
  if auth.uid() is null then raise exception 'sign in to search for partners'; end if;
  if (p_lat is null) <> (p_lng is null)
     or (p_lat is not null and (p_lat not between -90 and 90 or p_lng not between -180 and 180)) then
    raise exception 'a valid origin is required';
  end if;
  return query
    with my as (
      select la.id as area_id, la.name as area_name, la.path as area_path
      from partner_areas pa join areas la on la.id = pa.area_id where pa.user_id = auth.uid()
    ), lr as (
      select pa.user_id, pa.area_id, la.name as area_name, la.path as area_path, pa.disciplines as discs,
             case when pa.free_to is not null and pa.free_to >= current_date - 1 then pa.free_from end as ff,
             case when pa.free_to is not null and pa.free_to >= current_date - 1 then pa.free_to end as ft,
             (la.path @> my.area_path and la.path <> my.area_path) as above_t,
             my.area_name as via_name
      from partner_areas pa
      join areas la on la.id = pa.area_id
      join my on (la.path <@ my.area_path or (la.path @> my.area_path and la.area_type <> 'state'))
      where pa.user_id <> auth.uid()
    ), m as (
      select lr.user_id,
             (select array_agg(q.area_id order by nlevel(q.area_path) desc, q.area_id) from (select distinct lr2.area_id, lr2.area_path from lr lr2 where lr2.user_id = lr.user_id) q) as ids,
             (select array_agg(q.area_name order by nlevel(q.area_path) desc, q.area_id) from (select distinct lr2.area_id, lr2.area_name, lr2.area_path from lr lr2 where lr2.user_id = lr.user_id) q) as names,
             (select array_agg(q.area_path::text order by nlevel(q.area_path) desc, q.area_id) from (select distinct lr2.area_id, lr2.area_path from lr lr2 where lr2.user_id = lr.user_id) q) as paths,
             (select array_agg(distinct x order by x) from lr lr2, unnest(lr2.discs) x where lr2.user_id = lr.user_id) as discs,
             (array_agg(lr.ff order by (lr.ft >= current_date) desc nulls last, lr.ff nulls last))[1] as ff,
             (array_agg(lr.ft order by (lr.ft >= current_date) desc nulls last, lr.ff nulls last))[1] as ft,
             bool_and(lr.above_t) as above_t,
             count(distinct lr.area_id)::integer as cnt,
             array_agg(distinct lr.via_name) as via
      from lr group by lr.user_id
    ), d as (
      select p.*, m.ids, m.names, m.paths, m.discs, m.ff, m.ft, m.above_t, m.cnt, m.via,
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
           d.ids[1:10], d.names[1:10], d.paths[1:10], coalesce(d.discs, '{}'::text[]), d.ff, d.ft, d.above_t,
           d.cnt, d.via[1:10]
    from d
    where p_lat is null or (d.miles is not null and d.miles <= r)
    order by d.cnt desc, d.above_t asc, d.miles nulls last, d.id
    limit n;
end;
$function$;

CREATE OR REPLACE FUNCTION public.partners_in_area(p_area_id text, p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_radius_mi integer DEFAULT NULL::integer, p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, name text, username text, avatar text, bio text, location text, disciplines jsonb, sport_grade text, trad_grade text, boulder_grade text, show_name boolean, resume_public boolean, availability text[], avail_week text[], hiking_speed_ft_hr integer, dist_mi integer, listed_area_ids text[], listed_area_names text[], listed_area_paths text[], listed_disciplines text[], free_from date, free_to date, listed_above boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  n integer := least(greatest(coalesce(p_limit, 50), 1), 50);
  r double precision := least(greatest(coalesce(p_radius_mi, 50), 10), 500);
  tp ltree;
begin
  if auth.uid() is null then raise exception 'sign in to search for partners'; end if;
  select a.path into tp from areas a where a.id = p_area_id;
  if tp is null then raise exception 'unknown area'; end if;
  if (p_lat is null) <> (p_lng is null)
     or (p_lat is not null and (p_lat not between -90 and 90 or p_lng not between -180 and 180)) then
    raise exception 'a valid origin is required';
  end if;
  return query
    with lr as (
      select pa.user_id, pa.area_id, la.name as area_name, la.path as area_path, pa.disciplines as discs,
             case when pa.free_to is not null and pa.free_to >= current_date - 1 then pa.free_from end as ff,
             case when pa.free_to is not null and pa.free_to >= current_date - 1 then pa.free_to end as ft,
             (la.path @> tp and la.path <> tp) as above_t
      from partner_areas pa join areas la on la.id = pa.area_id
      where pa.user_id <> auth.uid() and (la.path <@ tp or (la.path @> tp and la.area_type <> 'state'))
    ), m as (
      select lr.user_id,
             array_agg(lr.area_id order by nlevel(lr.area_path) desc, lr.area_id) as ids,
             array_agg(lr.area_name order by nlevel(lr.area_path) desc, lr.area_id) as names,
             array_agg(lr.area_path::text order by nlevel(lr.area_path) desc, lr.area_id) as paths,
             (select array_agg(distinct x order by x) from lr lr2, unnest(lr2.discs) x where lr2.user_id = lr.user_id) as discs,
             (array_agg(lr.ff order by (lr.ft >= current_date) desc nulls last, lr.ff nulls last))[1] as ff,
             (array_agg(lr.ft order by (lr.ft >= current_date) desc nulls last, lr.ff nulls last))[1] as ft,
             bool_and(lr.above_t) as above_t
      from lr group by lr.user_id
    ), d as (
      select p.*, m.ids, m.names, m.paths, m.discs, m.ff, m.ft, m.above_t,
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
           d.ids[1:10], d.names[1:10], d.paths[1:10], coalesce(d.discs, '{}'::text[]), d.ff, d.ft, d.above_t
    from d
    where p_lat is null or (d.miles is not null and d.miles <= r)
    order by d.above_t asc, d.miles nulls last, d.id
    limit n;
end;
$function$;

CREATE OR REPLACE FUNCTION public.partners_near(p_lat double precision, p_lng double precision, p_radius_mi integer, p_limit integer DEFAULT 24)
 RETURNS TABLE(id uuid, name text, username text, avatar text, bio text, location text, disciplines jsonb, sport_grade text, trad_grade text, boulder_grade text, show_name boolean, resume_public boolean, availability text[], avail_week text[], hiking_speed_ft_hr integer, free_until date, dist_mi integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  r double precision := least(greatest(coalesce(p_radius_mi, 50), 10), 500);
  n integer := least(greatest(coalesce(p_limit, 24), 1), 50);
begin
  if auth.uid() is null then raise exception 'sign in to search for partners'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'a valid origin is required';
  end if;
  return query
    with d as (
      select p.*, 3958.8 * 2 * asin(sqrt(
               power(sin(radians((round(z.lat::numeric, 1))::double precision - p_lat) / 2), 2)
             + cos(radians(p_lat)) * cos(radians((round(z.lat::numeric, 1))::double precision)) * power(sin(radians((round(z.lng::numeric, 1))::double precision - p_lng) / 2), 2))) as miles
      from profiles p
      join profile_zips pz on pz.user_id = p.id
      join zip_centroids z on z.zip = pz.zip
      where p.discoverable = true and p.id <> auth.uid() and not profile_owner_blocked_me(p.id)
        and private.is_active_user(p.id)
    )
    select d.id, d.public_name, d.username, d.avatar, d.bio, d.location, d.disciplines,
           d.sport_grade, d.trad_grade, d.boulder_grade, d.show_name, d.resume_public,
           d.availability, d.avail_week, d.hiking_speed_ft_hr, d.free_until,
           (greatest(1, ceil(d.miles / 5.0)) * 5)::integer as dist_mi
    from d where d.miles <= r order by d.miles, d.id limit n;
end;
$function$;

-- The Partners tab's "Everyone" list: discoverable climbers other than the caller, in good standing.
create or replace function public.partner_browse_ids(p_limit integer default 24)
returns setof uuid
language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
begin
  if auth.uid() is null then raise exception 'sign in to search for partners'; end if;
  return query
    select p.id from profiles p
     where p.discoverable = true and p.id <> auth.uid()
       and not profile_owner_blocked_me(p.id)
       and private.is_active_user(p.id)
     order by p.id
     limit least(greatest(coalesce(p_limit, 24), 1), 50);
end;
$function$;
revoke all on function public.partner_browse_ids(integer) from public, anon;
grant execute on function public.partner_browse_ids(integer) to authenticated, service_role;

-- Find a climber by @handle, or by name where they show it (public_name is null otherwise, 0434).
-- p_term is matched as a substring; the client strips it to letters, digits, space, _ ' and - first.
create or replace function public.profile_search_ids(p_term text)
returns setof uuid
language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare
  t text := btrim(coalesce(p_term, ''));
begin
  if t = '' or length(t) > 80 then return; end if;
  return query
    select p.id from profiles p
     where (p.public_name ilike '%' || t || '%' or p.username ilike '%' || t || '%')
       and (auth.uid() is null or not profile_owner_blocked_me(p.id))
       and private.is_active_user(p.id)
     order by p.id
     limit 8;
end;
$function$;
revoke all on function public.profile_search_ids(text) from public;
grant execute on function public.profile_search_ids(text) to anon, authenticated, service_role;

create or replace view public.crew_listings as
 select c.id,
        c.route_id,
        c.created_by,
        c.cap,
        c.dates,
        c.created_at,
        k.confirmed_count,
        case when auth.uid() is null then '{}'::uuid[]
             else coalesce((select array_agg(m.user_id order by m.user_id)
                              from public.crew_members m
                             where m.crew_id = c.id and m.status = 'confirmed'
                               and not exists (select 1 from public.blocked_users b
                                                where (b.blocker = m.user_id and b.blocked = auth.uid())
                                                   or (b.blocker = auth.uid() and b.blocked = m.user_id))),
                           '{}'::uuid[])
        end as confirmed_member_ids,
        c.area_id,
        c.discipline,
        k.held_members + (select count(*) from public.crew_email_invites e
                           where e.crew_id = c.id and e.claimed_by is null) as held_count,
        case when auth.uid() is null then null else c.open_note end as open_note,
        case when c.agreed_date ~ '^\d{4}-\d{2}-\d{2}$' then c.agreed_date else null end as agreed_date
   from public.crews c
   cross join lateral (
     select count(*) filter (where m.status = 'confirmed') as confirmed_count,
            count(*) filter (where m.status in ('confirmed', 'invited')) as held_members
       from public.crew_members m
      where m.crew_id = c.id
   ) k
  where not c.dismissed and not c.private
    -- 1: the crew has logged the climb together
    and not exists (select 1 from public.climb_logs l where l.crew_id = c.id)
    -- 2: its locked day has gone by (CASE, not OR: Postgres does not promise to test the shape first)
    and case when c.agreed_date ~ '^\d{4}-\d{2}-\d{2}$'
             then c.agreed_date::date >= current_date - 1
             else true end
    -- 3 (0563): its organizer is banned or currently suspended (private.is_active_user's test, inline)
    and not exists (select 1 from public.account_standing s
                     where s.user_id = c.created_by
                       and (s.status = 'banned' or (s.status = 'suspended' and (s.until is null or s.until > now()))));
grant select on public.crew_listings to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.crew_listings from anon, authenticated;

commit;
