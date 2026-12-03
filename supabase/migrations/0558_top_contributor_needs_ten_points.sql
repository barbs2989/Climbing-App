-- 0558: the ★ Top Contributor badge needs at least 10 points, not just first place.
--
-- WHY (owner grilling, 2026-12-02): TOP CONTRIBUTORS is there to THANK climbers who improve the
-- area's data, and the badge on a profile reads as "knows this area". Before 0558 first place
-- among two contributors was enough, so 2 points against 1 (two logged climbs against one) made a
-- climber the area's Top Contributor. 10 points is one approved new climb, or photos of two routes,
-- or five approved field edits: real work on the area, not a passing log.
--
-- WHAT CHANGES: user_top_contributor_areas also requires n >= 10. Everything else is 0495's: rank()
-- over points (ties share first), more than one contributor on the board (k > 1), and ranking
-- through area_top_contributors, so the leaderboard switch and blocks (0486) apply unchanged. The
-- area card's ★ pill applies the same floor in src/components/TopContributors.tsx
-- (TOP_CONTRIBUTOR_MIN_POINTS); keep the two numbers equal.
-- Signature and columns are 0333's; scoring (contribution_points()) is not touched.

begin;

create or replace function public.user_top_contributor_areas(p_uid text)
returns table(area_id text, name text)
language sql stable security definer set search_path = public, pg_temp as $$
  with mine as (
    select distinct cp.area_path as path from contribution_points() cp where cp.contributor = p_uid
  ),
  anc as (
    select distinct pa.id, pa.name, nlevel(pa.path) as lv
    from areas pa join mine m on pa.path @> m.path
  ),
  ranked as (
    select a.id, a.name, a.lv, t.contributor, t.n,
           rank() over (partition by a.id order by t.n desc) as rk,
           count(*) over (partition by a.id) as k
    from anc a cross join lateral area_top_contributors(a.id, 100000) t
  )
  select id, name from ranked
  where rk = 1 and k > 1 and n >= 10 and contributor = p_uid
  order by lv desc, name;
$$;

grant execute on function public.user_top_contributor_areas(text) to anon, authenticated, service_role;

commit;

-- ---------------------------------------------------------------- confirm (run SEPARATELY)
--
--   select position('n >= 10' in prosrc) > 0 from pg_proc where proname = 'user_top_contributor_areas';
--   -- expect true
