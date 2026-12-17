# Missing mountaineering routes: every state and province (2026-12-16)

The owner asked: "I feel that we don't have all mountaineering routes. What about Everest Ridge on Mt Timpanogos in
Utah? Do a full audit and research online to find more", then "do for all states", then "go through the 141 and try
and find more info about them to add as well".

## Why routes were missing

Most of the catalog came from a crag-oriented crawl. Outside Washington it holds the technical lines on a peak, but
not the walk-ups, scrambles and snow routes most people use to reach the summit. Many peaks are filed as crags that
hold only those technical routes. Counts before this work (mountaineering / scrambling / alpine):

| State | mountaineering | scrambling | alpine |
|---|---|---|---|
| Washington | 240 | 199 | 618 |
| Colorado | 52 | 89 | 738 |
| Utah | 10 | 0 | 173 |
| Wyoming | 3 | 0 | 536 |
| Idaho | 0 | 3 | 114 |
| Montana | 0 | 0 | 140 |

For example, Mount Timpanogos held 6 routes (5 ice and one 5.11) and no trail or Everest Ridge. Lone Peak held 61
technical routes and no walk-up.

## Method

1. **Candidates.** One research pass per state or province (61), each reading the nightly static snapshot
   (network only, no DB) and the web: `candidates.json` (335 routes).
2. **Verification.** Each candidate was checked against the catalog and against at least two independent pages:
   `verified-round1.json`. Results: 153 confirmed, 141 single source, 16 already present, 17 not found, 8 out of
   scope (closed or private land, or a duplicate peak).
3. **Second sources for the 141.** Two more rounds, reading the pages themselves rather than search excerpts:
   114 more confirmed, 27 still single source.
4. **Curation.** Route names were cut to the route itself. Each grade was set to one value at the top of any range
   ("Class 3-4" becomes "Class 4"; snow is "Mod. Snow" / "Steep Snow"; a 5.x is `yds`), or left blank when no
   page stated one. Discipline follows the app's rule:
   - Class 1-2 walk-ups and any snow or glacier route are mountaineering.
   - Class 3-4 is scrambling.
   - A 5.x route is alpine.

   Drive-up summits, flat highpoints, closures and duplicates were dropped (`not-added.json` says why for each).
5. **Placement.** Each route goes in one of three places:
   - The existing peak area, when there is one.
   - A `<Peak> Summit` child, when the peak's area already holds sub-areas, since an area may not hold both.
   - Otherwise a new `peak` area under the nearest range or park region.

   Every new peak's coordinate was compared with Wikipedia's. One research coordinate (Mount Belknap) was another
   peak's and was replaced. Peaks with no readable coordinate were held back.
6. **Write.** `scripts/oneoff/add-missing-mountaineering-routes.mjs` reads `apply.json`. It looks every area and
   route up in the catalog directory first (0214) and leaves the 0216 duplicate triggers on. It writes the facts
   only: name, grade, discipline, summit coordinate, gain, one-way distance and high point. It writes no prose and
   names no source. A rollback file lists every id it wrote.

## Result (written 2026-12-17 UTC)

- **127 new peak areas and 231 routes** written. Every id was read back (127/127 areas, 231/231 routes), and nothing
  was refused. That is 149 mountaineering, 80 scrambling and 2 alpine routes; 8 carry no grade.
- Rollback: `scripts/rollback-add-missing-mountaineering-2026-12-17T04-04-49-492Z.json` (delete the routes first,
  then the areas).
- One name overlap was read: Mount Mitchell's Old Mitchell Trail and Mount Mitchell Trail are two different trails.
- `check:area-duplicates` then paired the new `nv_charleston_peak` (the summit, 2 trails) with the existing
  `nv_mount_charleston` (the climbing region, 626 routes). They are not the same place: one is the summit, the other
  the climbing region named for it. The peak was moved inside that region.
- `check:counts`, `check:area-duplicates` and `check:generic-area-names` all pass afterwards.

Each route in `apply.json` keeps its research (the route name as researched, the trailhead, the sources and the
notes) under `research`, for a later prose pass.

## Files

| File | What it is |
|---|---|
| `candidates.json` | the 335 candidates from the per-state research |
| `verified-round1.json` | verdicts after the first verification |
| `apply.json` | what was written: new peak areas, then routes |
| `not-added.json` | every candidate not written, with the reason |
| `dry-result.json` / `apply-result.json` | refusals and name overlaps from the dry run and the write |

## Not added, and why (104)

- 27 still have only one source.
- 16 were already in the catalog under another name (Kings Peak via Henrys Fork, Longs Peak's Notch Couloir,
  Mount Hood's Old Chute, and others).
- 17 were not found.
- 8 are on closed or private land, or are a duplicate peak.
- 7 new peaks have no coordinate we could read: Heliograph, North Truchas, Lake Peak (NM), Tent Ridge,
  Mount Roberts (AK), King's Throne, Gros Morne.
- 13 are drive-up summits or flat highpoints.
- The rest are duplicates within the research, a wrong route line (the Lotus Flower Tower row is a route on
  Mount Sir James MacBrien), or a grade no page states.

These need a decision rather than more research:
- The Mount Joffre candidates mix two peaks.
- McDonald Peak (MT) is on the Flathead Reservation and closed July 15 to September 30.
- `ca_thompson_peak` sits under Susanville and is a different peak from the Trinity Alps Thompson Peak added here.
- The Reynolds Mountain talus route is present but filed as trad 5.9+.
