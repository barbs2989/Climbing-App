-- 0565: Ranks leave out climbs the team took down, and climbers who are banned or suspended.
--
-- WHY (found 2026-12-02): rankable_logs() never read climb_logs.moderation, and nothing on Ranks
-- read account standing. A ban with "remove everything they posted" marks every one of the
-- climber's logs 'removed' (0264), and a team take-down marks a single log removed, yet Send
-- points, Onsight points, Sends, Days, Vert, Peaks and Classic climbs kept counting them: a banned
-- climber kept their board place, and their breakdown (rank_breakdown) kept listing the climbs.
-- Area TOP CONTRIBUTORS cards (and so the profile's Top Contributor badge, which ranks through
-- them) kept a banned climber too: contribution_points() already skips removed logs and topos,
-- but approved edits and photos stay in the ledger.
--
-- WHAT CHANGES (two functions):
--   * rankable_logs(): a log counts only while moderation = 'visible' (the convention
--     contribution_points() and crag_regular() already follow) AND its author is an active account
--     (private.is_active_user, 0441: not banned, not inside a suspension). leaderboard() and
--     rank_breakdown() are its only readers (my_trust_counts was dropped in 0417), so every
--     log-counted board and the breakdown follow, whichever version of those two is live.
--     A suspension ends by itself (until <= now()), and the logs count again then.
--   * area_top_contributors(): a contributor whose account is banned or suspended is left off every
--     area's card; user_top_contributor_areas ranks through it, so the badge follows (0486's note).
-- Bodies are 0507's and 0486's with only those lines added; grants and revokes are restated.
--
-- NOT HERE, ON PURPOSE: leaderboard()'s Vouched and Contributions boards read vouches and
-- contribution_points() directly, so a banned climber with vouches or approved edits can still be
-- listed there. leaderboard() is being rewritten by open PR #4161 (Ranks redesign, 0557); a
-- redefinition here from main's 0434 body would undo that PR in whichever order the two merge, so
-- the people clause (`and private.is_active_user(p.id)` beside show_on_ranks) is handed to #4161.

begin;

-- rankable_logs: 0507's body plus the moderation and standing lines.
CREATE OR REPLACE FUNCTION public.rankable_logs(p_users uuid[])
 RETURNS TABLE(id uuid, user_id uuid, route_id text, date_climbed date, tick_type text, created_at timestamp with time zone, is_report boolean, tier text, nth_on_route bigint)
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
       and l.moderation = 'visible'
       and private.is_active_user(l.user_id)
       and l.date_climbed is not null
       and l.date_climbed <= current_date + 1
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
  -- Any one partner backs at most 12 of your climbs a calendar year. (Until 0504 this also
  -- required two different partners before any confirmation counted.)
  capped_conf as (
    select g.log_id,
           row_number() over (partition by g.author, g.partner_id, extract(year from g.date_climbed)
                              order by g.date_climbed, g.log_id) as nth
      from good_conf g
  ),
  tiered as (
    select r.*,
           case when exists (select 1 from capped_conf cc where cc.log_id = r.id and cc.nth <= 12) then 'confirmed'
                when (r.photo_taken_on between r.date_climbed - 1 and r.date_climbed + 1
                      and r.photo_near_route is not false
                      and photo_is_first_use(r.id, r.photo_hash))
                  or log_track_backs_climb(r.gpx_track, r.date_climbed, r.rlat, r.rlng) then 'evidence'
                else 'self' end as tier
      from raw r
  ),
  one_a_day as (
    select t.*,
           row_number() over (partition by t.user_id, t.route_id, t.date_climbed
                              order by case t.tier when 'confirmed' then 0 when 'evidence' then 1 else 2 end,
                                       t.created_at, t.id) as rn_day
      from tiered t
  ),
  deduped as (
    select d.*,
           row_number() over (partition by d.user_id, d.date_climbed order by d.created_at, d.id) as rn_cap,
           row_number() over (partition by d.user_id, d.route_id order by d.date_climbed, d.created_at, d.id) as nth
      from one_a_day d where d.rn_day = 1
  )
  select x.id, x.user_id, x.route_id, x.date_climbed, x.tick_type, x.created_at,
         x.is_report, x.tier, x.nth
    from deduped x where x.rn_cap <= 30;
$function$;

revoke all on function public.rankable_logs(uuid[]) from public;
revoke all on function public.rankable_logs(uuid[]) from anon;
revoke all on function public.rankable_logs(uuid[]) from authenticated;

-- area_top_contributors: 0486's body plus the standing line.
create or replace function public.area_top_contributors(aid text, lim int default 3)
returns table(contributor text, n bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select cp.contributor, sum(cp.pts)::bigint as n
  from contribution_points() cp
  join areas pa on pa.id = aid
  left join profiles p on p.id::text = cp.contributor
  where cp.area_path <@ pa.path
    and coalesce(p.show_on_ranks, true)
    and (p.id is null or private.is_active_user(p.id))
    and (p.id is null or auth.uid() is null or not exists (
          select 1 from blocked_users b
           where (b.blocker = p.id and b.blocked = auth.uid())
              or (b.blocker = auth.uid() and b.blocked = p.id)))
  group by cp.contributor
  order by n desc, cp.contributor
  limit lim;
$$;

grant execute on function public.area_top_contributors(text, int) to anon, authenticated, service_role;

commit;

-- ---------------------------------------------------------------- confirm (run SEPARATELY)
--
--   select position('moderation' in prosrc) > 0, position('is_active_user' in prosrc) > 0
--     from pg_proc where proname = 'rankable_logs';                 -- expect true, true
--   select position('is_active_user' in prosrc) > 0
--     from pg_proc where proname = 'area_top_contributors';         -- expect true
