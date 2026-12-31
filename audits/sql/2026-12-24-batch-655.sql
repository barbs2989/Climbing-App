-- WA alpine/mountaineering audit — batch 655 (pass 10)
-- Reviewed 2026-12-24. Cross-checked against SummitPost, Mountain Project, the
-- American Alpine Club journal/publications archive, Wikipedia, CountryHighPoints
-- and WTA (see audits/wa-alpine-audit-log.md for the full summary). Proposed fix
-- for a human to review and run — not yet applied.

-- Chianti Spire's three routes all store highPointFt = 8459, but the area's own
-- row (wa_chianti_spire) already stores elevationFt = 8400, and two independent
-- outside sources agree with the area row, not the routes: SummitPost's Chianti
-- Spire page and Mountain Project both give 8,400 ft (USGS-map resolution). No
-- source found gives 8,459 ft for this peak. Correcting the three routes to match
-- the area and the external sources.
update routes set high_point_ft = 8400 where id = 'wa_chianti_spire_east_face';
update routes set high_point_ft = 8400 where id = 'wa_chianti_spire_lichen_bouquet';
update routes set high_point_ft = 8400 where id = 'wa_chianti_spire_north_face';
