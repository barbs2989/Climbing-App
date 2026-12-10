-- WA alpine/mountaineering audit — batch 606 (pass 9)
-- Reviewed 2026-12-02. Cross-checked against at least one authoritative source per fix
-- (see audits/wa-alpine-audit-log.md for the summary). PROPOSED fix for a human to review
-- and run -- not yet applied.

-- Mount Meany (area wa_mount_meany): stored elevation_ft 6702 and prominence_ft 1935 match
-- no source found. This route's own row (wa_mount_meany_standard.high_point_ft = 6695)
-- already carries the correct figure. Two independent sources -- Wikipedia (citing
-- Peakbagger.com) and PeakVisor -- agree on 6,695 ft elevation / 1,895 ft prominence; no
-- source (including listsofjohn.com's LiDAR-based lists, searched directly) supports 6702/1935.
-- Aligning the area row with the already-correct route figure and the corroborated sources.
update areas set elevation_ft = 6695, prominence_ft = 1895
  where id = 'wa_mount_meany';

-- verify: should return elevation_ft 6695, prominence_ft 1895
select id, elevation_ft, prominence_ft from areas where id = 'wa_mount_meany';
