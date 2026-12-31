-- WA alpine/mountaineering audit — batch 608 (pass 9)
-- Reviewed 2026-12-03. Cross-checked against at least one authoritative source per fix
-- (see audits/wa-alpine-audit-log.md for the summary). PROPOSED fix for a human to review
-- and run -- not yet applied.

-- Six Mount Rainier routes share the identical permit sentence, which understates when a
-- Wilderness Permit is required. NPS's own climbing page (nps.gov/mora/planyourvisit/climbing.htm)
-- states: "Because we are managing not only our camp sites, but climbing use along the whole
-- climbing route, even if you are not camping, or 'single pushing', you are still required to
-- obtain a Wilderness Permit." The stored text instead implies the wilderness permit is only
-- needed for "overnight high camps" -- which could lead a single-push climber to skip a permit
-- they actually need. This route's own sibling in the same batch, wa_mount_rainier_liberty_ridge,
-- already carries corrected wording ("...even for a single-push climb"); bringing these six in
-- line with it and with the NPS page.
update routes set permit = 'Mount Rainier: climbing on glaciers or above 10,000 ft requires the park''s climbing registration, and a wilderness permit is required too -- even for a single-push climb with no overnight camp.'
  where id in (
    'wa_mount_rainier_emmons_glacier',
    'wa_mount_rainier_fuhrer_finger',
    'wa_mount_rainier_fuhrer_thumb',
    'wa_mount_rainier_gibraltar_ledges',
    'wa_mount_rainier_ingraham_direct',
    'wa_mount_rainier_kautz_glacier',
    'wa_mount_rainier_kautz_headwall'
  )
  and permit = 'Mount Rainier: climbing on glaciers or above 10,000 ft requires the park''s climbing registration; overnight high camps also need a wilderness permit.';

-- verify: should return the 6 ids above, all with the new wording
select id, permit from routes where id in (
  'wa_mount_rainier_emmons_glacier',
  'wa_mount_rainier_fuhrer_finger',
  'wa_mount_rainier_fuhrer_thumb',
  'wa_mount_rainier_gibraltar_ledges',
  'wa_mount_rainier_ingraham_direct',
  'wa_mount_rainier_kautz_glacier',
  'wa_mount_rainier_kautz_headwall'
);

-- wa_mount_rainier_kautz_headwall: fa misspells the first climber's name "Patrik Callis" --
-- every source found (AAC Publications' 1964 report "Mount Rainier, Kautz Glacier Headwall",
-- crediting Pat Callis, Don Gordon and Dan Davis on a July 8 climb; the MSU Exponent profile
-- "Patrick Callis -- professor by day, climbing legend by night"; outsidebozeman.com's "My First
-- Time: Pat Callis") spells his name "Patrick"/"Pat", never "Patrik". The rest of the stored fa
-- (Dan Davis, Don Gordon, July 8, 1963) matches the AAC report and is left unchanged.
update routes set fa = 'Patrick Callis, Dan Davis and Don Gordon, July 8, 1963'
  where id = 'wa_mount_rainier_kautz_headwall'
  and fa = 'Patrik Callis, Dan Davis and Don Gordon, July 8, 1963';

-- verify: should return fa = 'Patrick Callis, Dan Davis and Don Gordon, July 8, 1963'
select id, fa from routes where id = 'wa_mount_rainier_kautz_headwall';
