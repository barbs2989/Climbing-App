-- WA alpine/mountaineering audit — batch 609 (pass 9)
-- Reviewed 2026-12-03. Cross-checked against at least one authoritative source per fix
-- (see audits/wa-alpine-audit-log.md for the summary). PROPOSED fix for a human to review
-- and run -- not yet applied.

-- Six more Mount Rainier routes carry the same stale permit sentence batch 608 already
-- corrected on seven others (it understates when a Wilderness Permit is required -- NPS's
-- own climbing page says a permit is required even for a single-push climb with no overnight
-- camp). Bringing these six in line with the wording already applied in batch 608.
update routes set permit = 'Mount Rainier: climbing on glaciers or above 10,000 ft requires the park''s climbing registration, and a wilderness permit is required too -- even for a single-push climb with no overnight camp.'
  where id in (
    'wa_mount_rainier_mowich_face',
    'wa_mount_rainier_nisqually_icefall',
    'wa_mount_rainier_ptarmigan_ridge',
    'wa_mount_rainier_sunset_ridge',
    'wa_mount_rainier_tahoma_glacier',
    'wa_mount_rainier_willis_wall'
  )
  and permit = 'Mount Rainier: climbing on glaciers or above 10,000 ft requires the park''s climbing registration; overnight high camps also need a wilderness permit.';

-- verify: should return the 6 ids above, all with the new wording
select id, permit from routes where id in (
  'wa_mount_rainier_mowich_face',
  'wa_mount_rainier_nisqually_icefall',
  'wa_mount_rainier_ptarmigan_ridge',
  'wa_mount_rainier_sunset_ridge',
  'wa_mount_rainier_tahoma_glacier',
  'wa_mount_rainier_willis_wall'
);

-- wa_mount_rainier_tahoma_glacier: fa invents a third climber, "Alfred Drewry," who appears in
-- no source found. Every independent source for this 1891 climb -- NPS Nature Notes ("1891 -
-- Van Trump and Riley. Via North Tahoma Glacier."), an NPS elk-study compilation quoting the
-- original 1891 Olympia Tribune account ("Van Trump and Dr. W. Riley of Olympia"), and a 1920
-- Mountaineer annual's annotation on Van Trump's own route map -- names exactly two climbers,
-- never a third. The stored "Warren Riley" is also replaced with the name every source actually
-- gives, "Dr. W. Riley"; no source spells out a first name, so "Warren" isn't confirmed and isn't
-- carried forward. The "with a dog" detail is independently corroborated (a Spokesman-Review
-- historical-records list credits Rainier's "first ascent by a dog" to 1891) and is kept.
update routes set fa = 'Philemon Van Trump and Dr. W. Riley of Olympia, with a dog, 1891'
  where id = 'wa_mount_rainier_tahoma_glacier'
  and fa = 'Philemon Van Trump, Alfred Drewry, and Warren Riley (with a dog), 1891';

-- verify: should return fa = 'Philemon Van Trump and Dr. W. Riley of Olympia, with a dog, 1891'
select id, fa from routes where id = 'wa_mount_rainier_tahoma_glacier';
