# Trip profile, round 4: a sibling route's approach (owner, 2026-12-16)

"Is trip profile on every applicable route? Even if we don't have the data for it? Audit and then try to fill
out missing routes."

## The audit (nightly snapshot, 2026-12-16; `scripts/oneoff/measure-trip-profile-coverage.mjs --snapshot`)
- 12,101 routes mount the Plan tab's TRIP PROFILE slot; 1,175 draw it (253 from a recorded track, 922 from
  waypoint distances), up from 128 on 2026-11-26.
- Every PERTINENT route shows it: the 4,150 alpine / mountaineering / scrambling / walk-up routes with no legs draw
  the empty section with its editor (`tripProfilePertinent`, `check:trip-profile`). Ice and mixed lines with no
  trailhead waypoint (6,774, nearly all with no waypoints) show nothing, by design: most are roadside.
- Two Classy Cliff (CO) routes have no discipline and so show nothing; they are crag lines.
- Left empty: 3,862 pertinent routes with NO waypoints (CA 1,136, CO 684, WY 456, AK 358 ...), and about 290 with
  waypoints that miss one piece (128 not an out-and-back, ~95 with no summit distance, ~60 with no trailhead).
  Rounds 1-3 already researched every one of them with 5+ Mountain Project votes on the web.

## The fill: no web research
675 of the 3,862 sit on a peak or formation where a sibling route already draws a profile; 544 of those have a
sibling whose every point carries a cited source in the earlier rounds' results files (the other siblings' figures
came from earlier enrichment with no recoverable URL, so they were not reused). Sonnet agents (`AGENT-BRIEF-SIBLINGS.md`)
read each route's own text and Mountain Project's (licensed; the worklist quoting it is kept outside the repo, in
`~/dev/research-archive/2026-12-16-trip-profile-siblings/`) and copied a sibling's points only where the route
plainly walks the same approach, stopping at the last shared point, never copying a Summit or Topout.

- `results8/`: what the agents returned (222 filled, 322 left empty with a reason).
- `reviewed/`: after `scripts/oneoff/review-trip-profile-siblings.mjs`, which refuses any point that is not an exact
  copy of the named sibling's stored point, out of its order, uncited, or stated two ways by the area's siblings
  (4 dropped), then a hand read of all 218. Copied heights a sibling states differently were removed (the Stuart
  Lake Trailhead, 3,400 vs 3,540 ft, on 8 Dragontail routes).
- Simulated through the shipped `tripProfile()` before writing: all 218 draw a PARTIAL profile (legs to the last
  shared point; the card says the climb is not in them).

## Written to the database (2026-12-16)
`apply-trip-profile-new-waypoints.mjs`: 217 routes written and re-read; 1 refused by the script (Sasquatch's Breath,
a sibling point typed `waypoint`). `rollback/` restores the stored (empty) `waypoints` of every route written.
Coverage: 1,175 -> 1,392 routes draw a profile.

## Loops and traverses (#4493)
`tripProfile()` now draws legs UP on a route that does not come back the way it goes (measured, not split; the way
down stays in DESCENT); 18 more routes draw.

## Round 5: web research on the never-researched rest (2026-12-16)
2,966 no-waypoint mountain routes that no earlier round had searched, grouped into 1,379 places (one approach
researched once for every route on it), 106 batches (worklist outside the repo, it quotes licensed MP text).
Sonnet agents followed `AGENT-BRIEF-ROUND5.md`; batches 069-079 came back thin and were run again.
- `results9/`: what the agents returned (stated figures only: no "about"/"~", no GPS track, no subtraction).
- `reviewed9/`: after `scripts/oneoff/review-trip-profile-round5.mjs` (drops the disputed places, estimate wording, and
  any place two routes state more than 5% apart against earlier rounds too; 140 emptied, 168 points dropped), then a
  hand read of every kept point, recorded in `scripts/oneoff/handfix-trip-profile-round5.py` (59 edits: loose or
  conflicting figures emptied, an assumed base and "about" heights dropped, one second Summit filed as a Junction,
  routes researched twice kept once).
- Simulated through the shipped `tripProfile()`: 396 of 407 draw (the other 11 are loops with no summit distance).

## Written to the database (2026-12-16, round 5)
407 routes written and re-read, every one verified (two runs; the first stopped itself on a slow read).
`rollback/rollback-trip-profile-new-waypoints-179748*.json` restore their stored (empty) `waypoints`.
Coverage: about 1,410 -> 1,806 routes draw a profile.

## Not done
- About 2,560 routes that round 5 searched and found no stated distance for: fly-in and glacier approaches, crags
  whose walk-in no page states, and places whose sources disagree or give only "about" figures. Batches 057-068 and
  080-106 had one pass each (the reruns of 069-079 lifted yield only from about 1 in 30 to about 1 in 6).
