-- WA alpine/mountaineering audit — batch 663 (pass 10)
-- Reviewed 2026-12-25. Cross-checked against Mountain Project and Cascade
-- Climbers trip reports via web search (mountainproject.com, summitpost.org
-- and cascadeclimbers.com are all DNS-blocked from this session for direct
-- fetch; see audits/wa-alpine-audit-log.md for the full summary). Proposed
-- fix for a human to review and run — not yet applied.

-- wa_dragontail_peak_complete_northeast_buttress: stored `pitches` is 1, but
-- the row's own `overview` text describes "Six pitches of good cracks climb
-- the steep lower section, then eight more [that] stay on or just right of
-- the crest until the line meets the rappel point of the original buttress
-- route" -- i.e. 6 + 8 = 14 pitches by the row's own description. Mountain
-- Project's page for this exact route (complete-northeast-buttress) confirms
-- it as a Grade IV, 2000 ft (606 m) line -- consistent with the stored
-- 610 m length and IV commitment grade, left as stored -- but gives no pitch
-- count in the search snippets available, so the fix below comes from the
-- row's own internal arithmetic, not an external pitch count.
update routes set pitches = 14 where id = 'wa_dragontail_peak_complete_northeast_buttress';
