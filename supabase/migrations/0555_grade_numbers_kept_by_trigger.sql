-- The Route finder's per-scale numbers stay right after 0550's one-off backfill (review of #4053, 2026-12-02).
--
-- 0550 added routes.rock_grade_num (the 5.x free grade beside another headline, "5.7 WI3 Easy Snow") and filled it,
-- with the ~280 Class rows that had no grade_num, from scripts/oneoff/backfill-rock-grade-num.mjs. Nothing kept
-- either number up to date afterwards: a climb added through approve_new_route, or a correction to its grade,
-- left rock_grade_num empty or stale, so a "5.7-5.9" alpine search missed it or matched on the old grade.
--
-- A trigger now derives both on every insert and grade edit, as 0246's does for snow_grade_num:
--   rock_grade_num  on alpine / mountaineering / scrambling / ice / mixed / aid rows whose grade_system is not
--                   'yds': the highest 5.x in `grade`, else in `rock_grade`; null otherwise (grade_num holds a
--                   5.x headline). ALWAYS recomputed: it is derived, and no editor writes it (check:editable-coverage).
--   grade_num       on a 'class' row: the highest class the label names ("Class 2-3", "4th class", "Easy 5th"),
--                   when it is empty or when the grade changed and the write did not set grade_num itself
--                   (picker_grade_num, 0309, still sets it on approval, and that value is kept).
-- yds_max_num and class_grade_num are the SQL twins of lib/grade.js gradeNumFrom(…, 'yds') (ydsMax: RX_YDS and
-- RX_YDS_SLASH, the letters and +/- inside their number, 0464/0466) and of its class branches (RX_CLS, RX_CLS_ORD,
-- RX_ORD). Parity with the JS parser was measured on every live row before this was applied (the PR says how).
--
-- Also: commitment_num reads a split grade at its HIGHER numeral ("IV-III" is 4), as its comment always said.

create or replace function public.yds_max_num(t text) returns numeric
language sql immutable parallel safe set search_path = public, pg_temp as $$
  select greatest(
    (select max(n + coalesce(
              case l when 'a' then 0.25 when 'b' then 0.5 when 'c' then 0.75 when 'd' then 0.9 end,
              case when n >= 10 then case l when '-' then 0.25 when '' then 0.5 when '+' then 0.75 end end,
              0))
       from (select m[1]::numeric as n, coalesce(m[2], '') as l
               from regexp_matches(t, '5\.(\d+)([a-d]|\+|-(?!\s*\d))?', 'g') as m) a),
    (select max(case when m[2]::numeric > m[1]::numeric and m[2]::numeric - m[1]::numeric <= 2 then m[2]::numeric + coalesce(
              case m[3] when 'a' then 0.25 when 'b' then 0.5 when 'c' then 0.75 when 'd' then 0.9 end, 0) end)
       from regexp_matches(t, '5\.(\d+)[a-d]?[+-]?\s*/\s*(\d{1,2})([a-d]?)(?![\d.\w])', 'g') as m))
$$;

create or replace function public.class_grade_num(t text) returns numeric
language sql immutable parallel safe set search_path = public, pg_temp as $$
  select coalesce(
    greatest(
      (select max(greatest(m[1]::int, coalesce(m[2]::int, 0))) from regexp_matches(t, 'class\s*(\d)(?:\s*[-–—]\s*(\d))?', 'gi') as m),
      (select max(m[1]::int) from regexp_matches(t, '(\d)\s*(?:rd|th|nd)?\s*class', 'gi') as m)),
    (select max(m[1]::int) from regexp_matches(t, '\m(\d)(?:st|nd|rd|th)\M', 'gi') as m))::numeric
$$;

create or replace function public.routes_fill_grade_numbers() returns trigger language plpgsql
set search_path = public, pg_temp as $$
begin
  new.rock_grade_num := case
    when new.discipline in ('alpine', 'mountaineering', 'scrambling', 'ice', 'mixed', 'aid')
     and new.grade_system is distinct from 'yds'
    then yds_max_num(case when new.grade ~ '5\.\d' then new.grade when new.rock_grade ~ '5\.\d' then new.rock_grade end)
  end;
  -- A Class row's number follows its label: filled when empty, and re-read when the grade (or the system) changes
  -- while the write left grade_num as it was. A write that sets grade_num itself (picker_grade_num on approval, the
  -- correction applier) is kept.
  if new.grade_system = 'class' and (new.grade_num is null or (tg_op = 'UPDATE'
      and (new.grade is distinct from old.grade or new.grade_system is distinct from old.grade_system)
      and new.grade_num is not distinct from old.grade_num)) then
    new.grade_num := class_grade_num(new.grade);
  end if;
  return new;
end
$$;

drop trigger if exists trg_routes_grade_numbers on public.routes;
create trigger trg_routes_grade_numbers before insert or update of grade, rock_grade, grade_system, discipline, grade_num, rock_grade_num
  on public.routes for each row execute function public.routes_fill_grade_numbers();

-- ONE expression with no FROM, as 0550 wrote it, so the planner can still inline it into route_grade_fits (a body with
-- a FROM and an aggregate cannot be, and would run on every row of every graded search, commitment searched or not).
create or replace function public.commitment_num(t text) returns numeric
language sql immutable parallel safe as $$
  select greatest(
    case upper((regexp_match(t, '^\s*(?:grade\s+)?(VII|VI|IV|V|III|II|I)\M\+?(?:\s*[-/–]\s*(VII|VI|IV|V|III|II|I)\M)?', 'i'))[1])
      when 'I' then 1 when 'II' then 2 when 'III' then 3 when 'IV' then 4 when 'V' then 5 when 'VI' then 6 when 'VII' then 7 end,
    case upper((regexp_match(t, '^\s*(?:grade\s+)?(VII|VI|IV|V|III|II|I)\M\+?(?:\s*[-/–]\s*(VII|VI|IV|V|III|II|I)\M)?', 'i'))[2])
      when 'I' then 1 when 'II' then 2 when 'III' then 3 when 'IV' then 4 when 'V' then 5 when 'VI' then 6 when 'VII' then 7 end)::numeric
$$;
