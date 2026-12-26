-- WA alpine/mountaineering audit — batch 658 (pass 10)
-- Reviewed 2026-12-25. Cross-checked against Mountain Project, SummitPost, the
-- American Alpine Club journal/publications archive and Wikipedia (see
-- audits/wa-alpine-audit-log.md for the full summary). Proposed fix for a human
-- to review and run — not yet applied.

-- wa_colchuck_peak_south_face: `fa` holds "Ed Cooper and Ron Niccoli on August 7,
-- 1958", which does not belong to this route. No source found names a "South
-- Face" route on Colchuck Peak at all, let alone this party/date; the only
-- confirmed Ed Cooper + Ron Niccoli first ascent found anywhere is Squaretop
-- Mountain's North Buttress (III 5.7, 1960) — a different peak and a different
-- year. Reads as the same cross-route/cross-peak contamination pattern fixed in
-- earlier batches (e.g. batch 654's Chair Peak East Face); nulling rather than
-- guessing a replacement. The route's own identity (whether "South Face" is a
-- real, separately documented line on Colchuck Peak) is flagged separately for
-- human review in the log — not something this fix resolves.
update routes set fa = null where id = 'wa_colchuck_peak_south_face';
