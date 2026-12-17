-- WA alpine audit, batch 633 (pass 9)

-- Both Tenpeak Mountain routes store an identical access.closures string that opens
-- "Closed right now: Okanogan-Wenatchee closure order 06-17-07-2026-40 (Little Giant
-- Fire), effective 3 September 2026 through 31 October 2026 unless rescinded sooner".
-- Today is 2026-12-17 -- 47 days past the stored end date, so "Closed right now" is
-- stale on the row's OWN stated date range, independent of any outside source (and
-- WebFetch could not reach fs.usda.gov this run to check whether a newer order
-- superseded it). Reworded to past tense and flagged as unconfirmed-current rather than
-- asserted active; the fire name/order number/date range are kept as historical record.

-- routes.wa_tenpeak_mountain_north_couloir (Tenpeak Mountain, North Couloir)
UPDATE routes SET access = jsonb_set(
  access,
  '{closures}',
  '"A previously issued Okanogan-Wenatchee closure order 06-17-07-2026-40 (Little Giant Fire) closed FSR 6400 to the end of the road, including the White River Trailhead, from 3 September 2026 through a stated end date of 31 October 2026 -- which has now passed. Current status unconfirmed; check the Okanogan-Wenatchee NF alerts page before driving in. White River Road (FS 6400) has also had storm-damage closures in past winters."'::jsonb
)
WHERE id = 'wa_tenpeak_mountain_north_couloir'
  AND access->>'closures' LIKE 'Closed right now: Okanogan-Wenatchee closure order 06-17-07-2026-40%';

-- routes.wa_tenpeak_mountain_southeast (Tenpeak Mountain, Southeast Route / Standard)
UPDATE routes SET access = jsonb_set(
  access,
  '{closures}',
  '"A previously issued Okanogan-Wenatchee closure order 06-17-07-2026-40 (Little Giant Fire) closed FSR 6400 to the end of the road, including the White River Trailhead, from 3 September 2026 through a stated end date of 31 October 2026 -- which has now passed. Current status unconfirmed; check the Okanogan-Wenatchee NF current-conditions page before driving in. White River Road (FR 6400) has a history of flash-flood and winter-storm washout closures (e.g. a 2023 flash flood, repeated winter-storm repairs). The sheep-trail approach beyond the White River Trail is not an official, maintained trail and is frequently choked with brush and blowdown after heavy-snow winters."'::jsonb
)
WHERE id = 'wa_tenpeak_mountain_southeast'
  AND access->>'closures' LIKE 'Closed right now: Okanogan-Wenatchee closure order 06-17-07-2026-40%';

-- verify
--   expect: neither closures string still opens with "Closed right now" for this
--   already-lapsed order
select id, access->>'closures' as closures
from routes
where id in ('wa_tenpeak_mountain_north_couloir', 'wa_tenpeak_mountain_southeast');
