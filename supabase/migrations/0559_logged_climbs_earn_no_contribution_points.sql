-- 0559: a logged climb no longer earns contribution points; a trip report still does.
--
-- WHY (owner, 2026-12-02 grilling of TOP CONTRIBUTORS, reversing 0338's "reward all" for plain logs):
-- the contribution boards THANK climbers who improve an area's information. A logged climb with no
-- write-up, conditions or beta adds nothing a reader can use, and it already counts on the climbing
-- boards on Ranks. At 1 point per route it let a climber who only logs top an area's TOP
-- CONTRIBUTORS and Ranks > Contributions. A trip report (a write-up, conditions tags, beta, or a
-- Conditions-only report) still earns 2, once per route per month, public only.
--
-- WHAT CHANGES: contribution_points() loses its 'log|' branch. Everything else is 0485's body,
-- verbatim (checked against the live pg_proc 2026-12-02). It is the one scorer behind
-- area_top_contributors, user_top_contributor_areas and leaderboard().contribs, so all three follow.

begin;

create or replace function contribution_points()
returns table(contributor text, k text, pts int, area_path ltree)
language sql stable security definer set search_path = public, pg_temp as $$
  select distinct on (x.contributor, x.k) x.contributor, x.k, x.pts, a.path
  from (
    select c.contributor, coalesce(c.area_id, r.area_id) as aid,
           case
             when c.kind = 'field' then 'f|' || coalesce(c.route_id, 'a:' || c.area_id, '') || '|' || coalesce(c.field, '')
             when c.kind = 'new_route' then 'n|' || c.id::text
             when c.kind = 'new_area' then 'na|' || c.id::text
             when c.kind = 'photo' then 'p|' || coalesce(c.route_id, 'a:' || c.area_id, '')
             when c.kind = 'pair' then 'pair|' || coalesce(c.route_id, '') || '|' || coalesce(c.value ->> 'with', c.id::text)
             else c.kind || '|' || coalesce(c.route_id, 'a:' || c.area_id, '')
           end as k,
           case c.kind when 'new_route' then 10 when 'photo' then 5 when 'field' then 2 when 'new_area' then 2 else 1 end as pts
      from contributions c
      left join routes r on r.id = c.route_id
     where c.contributor is not null and c.contributor not in ('anon', '')
       and case when c.kind in ('field', 'new_route', 'new_area', 'wall_order') then c.status = 'approved'
                else c.status is distinct from 'rejected' end
    union all
    select t.created_by::text, t.area_id, 't|' || t.area_id, 5
      from topos t
     where t.created_by is not null and t.moderation = 'visible'
    union all
    select l.created_by::text, coalesce(r.area_id, t.area_id), 'l|' || coalesce(l.route_id, l.id::text), 2
      from topo_lines l
      join topos t on t.id = l.topo_id and t.moderation = 'visible'
      left join routes r on r.id = l.route_id
     where l.created_by is not null
    union all
    -- a trip report: once per route per month
    select cl.user_id::text, r.area_id,
           'rep|' || cl.route_id || '|' || to_char(coalesce(cl.date_climbed, cl.created_at::date), 'YYYY-MM'), 2
      from climb_logs cl
      join routes r on r.id = cl.route_id
     where cl.trip_report_visibility = 'public' and cl.moderation = 'visible'
       and (cl.tick_type = 'Conditions'
            or btrim(coalesce(cl.notes, '')) <> ''
            or cardinality(coalesce(cl.cond_tags, '{}')) > 0
            or btrim(coalesce(cl.beta, '')) <> '')
  ) x
  join areas a on a.id = x.aid
  order by x.contributor, x.k, x.pts desc;
$$;

commit;

-- ---------------------------------------------------------------- confirm (run SEPARATELY)
--
--   select position('''log|''' in prosrc) = 0 from pg_proc where proname = 'contribution_points';
--   -- expect true
