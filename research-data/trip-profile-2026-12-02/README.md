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
