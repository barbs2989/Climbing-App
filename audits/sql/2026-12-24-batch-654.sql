-- WA alpine/mountaineering audit — batch 654 (pass 10)
-- Reviewed 2026-12-24. Cross-checked against Mountain Project, SummitPost, OpenBeta,
-- Cascade Climbers trip reports and the American Alpine Club journal (see
-- audits/wa-alpine-audit-log.md for the full summary). Proposed fix for a human to
-- review and run — not yet applied.

-- wa_chair_peak_east_face: `fa` holds "Don Blair and Art Winder, September 30, 1933",
-- which does not belong to this route. OpenBeta's own East Face entry for Chair Peak
-- lists the FA as unknown, and no source found ties a "Don Blair" to Chair Peak at all.
-- "Art Winder" is a real climber, but the only matching FA record for an "East Face"
-- with that name is Mountain Project's Chimney Rock East Face (Forest Farr, Art Winder,
-- Laurence Byington, 1930) — a different peak, different party, different year. This
-- reads as the same cross-route contamination pattern already fixed elsewhere in this
-- audit (e.g. batch 8's Bear Mountain/Dome Peak fixes): nulling rather than guessing a
-- replacement, since no source gives a real FA for Chair Peak's standard East Face.
update routes set fa = null where id = 'wa_chair_peak_east_face';
