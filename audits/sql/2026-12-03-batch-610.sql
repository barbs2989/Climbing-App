-- WA alpine/mountaineering audit — batch 610 (pass 9)
-- Reviewed 2026-12-03. Cross-checked against at least one authoritative source per fix
-- (see audits/wa-alpine-audit-log.md for the summary). PROPOSED fix for a human to review
-- and run -- not yet applied. This session has only the public anon key (read-only); a human
-- with the service key should confirm no research-ledger lock blocks these columns before running.

-- wa_mount_st_helens: elevation_ft (8365) disagrees with the current post-1980 summit elevation.
-- USGS Cascades Volcano Observatory's own information statement (Sept 16, 2025) and Wikipedia's
-- infobox both give 8,363 ft (2,549 m) as the summit height. The DB's own worm_flows route
-- overview already says "8,363 ft crater rim" -- so 8365 was already an internal inconsistency,
-- not just a source mismatch. (A separate USGS FAQ's 8,365 ft figure describes a different point
-- on the southwest side, not the summit, so it does not support 8365 as the summit height.)
update areas set elevation_ft = 8363
  where id = 'wa_mount_st_helens'
  and elevation_ft = 8365;

update routes set high_point_ft = 8363
  where id in ('wa_mount_st_helens_monitor_ridge', 'wa_mount_st_helens_worm_flows')
  and high_point_ft = 8365;

-- verify: should return elevation_ft = 8363 for the area, and high_point_ft = 8363 for both routes
select id, elevation_ft from areas where id = 'wa_mount_st_helens';
select id, high_point_ft from routes where id in ('wa_mount_st_helens_monitor_ridge', 'wa_mount_st_helens_worm_flows');

-- wa_mount_spickard: area elevation_ft (8983) disagrees with both the route's own high_point_ft
-- (8979, stored on both of this peak's routes) and the authoritative sources: Wikipedia's
-- infobox (8,980 ft / 2,737 m, NAVD88) and WTA's hiking guide (8,979 ft) agree with the routes,
-- not the area row. Bringing the area row in line with the routes and the sources.
update areas set elevation_ft = 8979
  where id = 'wa_mount_spickard'
  and elevation_ft = 8983;

-- verify: should return elevation_ft = 8979
select id, elevation_ft from areas where id = 'wa_mount_spickard';

-- wa_mount_spickard_southwest: fa misspells Fred Beckey's brother and regular climbing partner's
-- name as "Helmi Beckey". Every source found (American Alpine Club's 2019 obituary "Helmy Beckey,
-- 1925-2019"; The Mountaineers' "Remembering Helmy Beckey") spells it "Helmy", never "Helmi". The
-- date and sequence (right after the Northwest Mox FA) is independently confirmed by SummitPost's
-- Mount Spickard page and left unchanged.
update routes set fa = 'Fred Beckey and Helmy Beckey, June 21, 1941 (first recorded ascent via the southwest side, made right after their first ascent of Northwest Mox)'
  where id = 'wa_mount_spickard_southwest'
  and fa = 'Fred Beckey and Helmi Beckey, June 21, 1941 (first recorded ascent via the southwest side, made right after their first ascent of Northwest Mox)';

-- verify: should return the corrected fa string
select id, fa from routes where id = 'wa_mount_spickard_southwest';
