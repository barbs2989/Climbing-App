-- 0685 (privacy audit, 2026-12-25): three places where what the app says about privacy was not what the API did.
--
--   1. hazard_votes and route_difficulty_ratings were readable by anyone with the public key, WITH the voter's
--      account id and the time. The screens only ever draw a count and an average. So a visitor could list every
--      climb a climber voted on, and when; and since a climber votes on a hazard while they log, the time could name
--      the author of a report they keep to themselves, which 0329 publishes without a name. The rows are now their
--      owner's alone, and two functions return the votes with no id on them: only which one is the caller's own.
--   2. objectives_of_user() answered a signed-out caller. The Privacy Policy says objectives are seen by SIGNED-IN
--      climbers, and every other reader of them (0300, 0644) already refuses a guest.
--   3. data_requests ("answered by a person", Settings -> Your data) had no reader anywhere: no screen, no email, no
--      count. data_request_queue() is the Review desk's list, as accessibility_report_queue() (0354) is for reports.

begin;

-- 1 ---------------------------------------------------------------------------------------------------
drop policy if exists "hazard votes public read" on public.hazard_votes;
drop policy if exists "hazard votes read own" on public.hazard_votes;
create policy "hazard votes read own" on public.hazard_votes for select
  using ((select auth.uid()) = user_id);

drop policy if exists "difficulty ratings public read" on public.route_difficulty_ratings;
drop policy if exists "difficulty ratings read own" on public.route_difficulty_ratings;
create policy "difficulty ratings read own" on public.route_difficulty_ratings for select
  using ((select auth.uid()) = user_id);

create or replace function public.route_hazard_votes(p_route text)
returns table (hazard_label text, still integer, gone integer, mine text)
language sql stable security definer set search_path = public, pg_temp as $$
  select v.hazard_label,
         (count(*) filter (where v.vote = 'still'))::integer,
         (count(*) filter (where v.vote = 'gone'))::integer,
         max(v.vote) filter (where v.user_id = auth.uid())
    from hazard_votes v
   where v.route_id = p_route
   group by v.hazard_label;
$$;
revoke all on function public.route_hazard_votes(text) from public;
grant execute on function public.route_hazard_votes(text) to anon, authenticated;
comment on function public.route_hazard_votes(text) is
  'Still there / gone now counts per hazard on one climb, and the caller''s own vote. Never who voted or when (0685).';

create or replace function public.route_difficulty_votes(p_route text)
returns table (axis text, rating smallint, n integer, mine boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.axis, r.rating, count(*)::integer, (auth.uid() is not null and r.user_id = auth.uid()) as mine
    from route_difficulty_ratings r
   where r.route_id = p_route
   group by 1, 2, 4;
$$;
revoke all on function public.route_difficulty_votes(text) from public;
grant execute on function public.route_difficulty_votes(text) to anon, authenticated;
comment on function public.route_difficulty_votes(text) is
  'How many climbers gave each 1-5 read on each difficulty axis of one climb, with the caller''s own marked. Never who (0685).';

-- 2 ---------------------------------------------------------------------------------------------------
revoke all on function public.objectives_of_user(uuid) from public, anon;
grant execute on function public.objectives_of_user(uuid) to authenticated;

-- 3 ---------------------------------------------------------------------------------------------------
create or replace function public.data_request_queue(p_status text default 'open')
returns table (id uuid, created_at timestamptz, status text, kind text, note text, reply_to text, requester_name text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not is_admin(auth.uid()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query
    select r.id, r.created_at, r.status, r.kind, r.note, u.email::text, p.name
      from data_requests r
      left join auth.users u on u.id = r.user_id
      left join profiles p on p.id = r.user_id
     where p_status is null or r.status = p_status
     order by r.created_at asc
     limit 200;
end;
$$;
revoke all on function public.data_request_queue(text) from public, anon;
grant execute on function public.data_request_queue(text) to authenticated;
comment on function public.data_request_queue(text) is
  'Admin-only list of data requests (Settings -> Your data) with the address to answer, oldest first (0685).';

commit;
