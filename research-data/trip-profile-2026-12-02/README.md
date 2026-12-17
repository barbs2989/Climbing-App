# Trip profile research, round 2 (owner, 2026-12-02)

"Start with the most-climbed peaks ... for all states that you haven't done ... you can use other sources
too ... for the ones you skipped."

Round 1 (`../trip-profile-2026-11-26/`) filled distances on routes that already had waypoints. Two
things were left: 4,300 mountain routes with NO waypoints (every state and province), and the routes
round 1 searched without finding anything.

## What is here
- `AGENT-BRIEF.md`: the brief the Sonnet research agents followed.
- `results4/`: NEW waypoint lists for routes with none, ranked by Mountain Project votes (the
  most-climbed first; 374 routes with 20+ votes in 36 batches, grouped by formation so a shared approach
  is researched once). Written by `scripts/oneoff/apply-trip-profile-new-waypoints.mjs`.
- `results5/`: RETRY of the 200 mountain routes whose waypoints still drew no profile. Written by
  `scripts/oneoff/apply-trip-profile-distances.mjs` (fills blanks; may add a missing Summit or Trailhead).
- `REJECTED.json`: results reviewed and not applied, with the reason.

The worklists themselves quote Mountain Project text (licensed, cached in `~/dev/mp-fresh`), so they are
kept outside the repo in `~/dev/research-archive/2026-12-02-trip-profile/`.

## What the research found
Sources for a technical classic state the walk to a lake, saddle, camp or the base of the climb, and
almost never a distance to the summit. So the app now draws a PARTIAL profile: the legs run to the
farthest waypoint with a stated distance when the route has no summit distance and no one-way figure of
its own (`lib/tripProfile.js`, `check:trip-profile` section 9).

## Review rules applied
- A user-recorded GPS track's length is not a published figure (the Incredible Hulk routes were rejected).
- A rough reading of a vague approach ("the whole cirque is about 6 mi") is not one either.
- A place shared by several routes gets ONE figure: Conrad Kain Hut 2.8 mi, Applebee 3.4, The Loch 3.0,
  Sky Pond 4.6 (`results4` notes carry "reviewer:" where a figure was aligned).
- A figure that contradicts distances the route already stores is not applied (Fury, Booker).
- A place whose sources disagree by more than ~5-10% is left out on EVERY route that passes it (Big Sandy
  Lake, Jackass Pass, Black Lake, Amphitheater Lake, Sam Mack Meadow ...), as is a figure got by subtracting
  totals, borrowed from another route, or read from "about N mi". Each dropped point is named in that
  route's `unresolved`.

## To apply (from a worktree with .env/.env.local symlinked)
```bash
node ~/dev/db-throttle/dbslot.mjs acquire <session-id>; node ~/dev/db-throttle/dbslot.mjs check
node scripts/oneoff/apply-trip-profile-new-waypoints.mjs --dry --reject research-data/trip-profile-2026-12-02/REJECTED.json research-data/trip-profile-2026-12-02/results4/*.json
node scripts/oneoff/apply-trip-profile-distances.mjs --dry --reject research-data/trip-profile-2026-12-02/REJECTED.json research-data/trip-profile-2026-12-02/results5/*.json
# then the same two without --dry, and release the slot
```

## Round 3 (lower-vote tier, 5-19 MP votes; mid-route points)
- `results6/`: 62 batches of mountain routes with no waypoints and 5-19 Mountain Project votes
  (`AGENT-BRIEF-ROUND3.md` adds to the brief). Most came back empty or partial: the sources for these
  climbs rarely state a distance, and "about N mi" readings were refused (REJECTED.json, "(round 3)").
- `apply-trip-profile-distances.mjs` now also INSERTS a missing Junction, Water, Campsite or Base between
  two stored waypoints that both carry distances, when the order, spacing and heights agree (`results5`).
- `CORRECTIONS.json`: the round-3 cross-check of every figure for one place from one trailhead found stored
  figures that disagree with the published one (Longs Peak 7.5 by the Keyhole, Iceberg Lake 3.2 from Whitney
  Portal, the Crest Spur junction 0.6, Sacagawea Peak 2.0) and one disputed point stored alone (Blue Lake from
  Mitchell Lake, cleared). Applied by `scripts/oneoff/apply-trip-profile-corrections.mjs` (rollback JSON,
  one write at a time, re-read).
```bash
node scripts/oneoff/apply-trip-profile-new-waypoints.mjs --dry --reject research-data/trip-profile-2026-12-02/REJECTED.json research-data/trip-profile-2026-12-02/results6/*.json
node scripts/oneoff/apply-trip-profile-corrections.mjs --dry research-data/trip-profile-2026-12-02/CORRECTIONS.json
```
## Browser pass (owner allowed reading through Chrome, 2026-12-02)
`AGENT-BRIEF-CHROME.md`, `results7/`. Covered the 6 most-climbed batches of routes still short of the summit (68 routes)
and 6 batches of retry routes, mostly Washington (70 routes). SummitPost and The Mountaineers loaded fine; Peakbagger
shows a Cloudflare bot check and was skipped, not worked around. Yield: no summit or base distance on any technical
route (those pages give times, not miles), and one new figure on a retry route (Jack Mountain's May Creek Camp,
8 mi). The pass's objections to stored figures were checked and overruled where the stored figure comes from a park
or trail-guide page and the objection from a GPS track, a trip report or an "about" reading (Lower Saddle 7.0,
Emerald Lake 1.8, the Chasm Lake junction 3.4). The remaining 37 batches of `worklist7` were not run: at this yield
they would not repay the time. `apply-trip-profile-new-waypoints.mjs --extend` can lengthen a list this research
wrote, keeping every stored point.

## Written to the database (2026-12-09)
Round 3 is applied: 210 routes got new waypoint lists (results6), 3 routes got mid-route points
(results5; 45 already matched, 46 refused by the script's own rules), and all 7 CORRECTIONS.json
values were written. `rollback/` holds the before-image of every write in rounds 2 and 3; each file
restores the stored `waypoints` of the routes it lists.
