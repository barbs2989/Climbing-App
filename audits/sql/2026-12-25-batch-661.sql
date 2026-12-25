-- WA alpine/mountaineering audit — batch 661 (pass 10)
-- Reviewed 2026-12-25. Cross-checked against Mountain Project, SummitPost, the
-- American Alpine Club journal/publications archive, PeakVisor, ListsOfJohn and
-- a CascadeClimbers.com first-ascent trip report (see
-- audits/wa-alpine-audit-log.md for the full summary). Proposed fix for a human
-- to review and run — not yet applied.

-- wa_diamond_in_the_rough (Sloan Peak, Southwest Face): stored grade/rock_grade
-- is "5.11-" (grade_num 11.25), but the route's own first-ascent trip report
-- (Rad Roberts, CascadeClimbers.com, 9/11/2011 -- the FA party's own account)
-- gives the route as "5.10", consistently across independent search results.
-- No source found anywhere gives 5.11- for this route; the row's own
-- `corrections` field already admits this grade was inferred from a secondary
-- listing after the FA report itself returned a blocked fetch, not read
-- directly. Length (1100 ft / 335 m) and pitch count (9) already match the
-- trip report and are left as stored.
update routes set grade = '5.10', rock_grade = '5.10', grade_num = 10 where id = 'wa_diamond_in_the_rough';
