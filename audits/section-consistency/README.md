# Do routes of one discipline all show the same sections? (2026-12-25)

Owner note: *"we have an approach section for Zig Zag on Mount Erie that looks like an alpine approach. Is this
consistent with other trad routes? ... We need to be consistent with sections for all disciplines ... when we don't
have data ... we still need to show the sections so users can add the missing info ... Are we providing enough info
to help users find the climb?"*

## How it was measured

`node scripts/oneoff/audit-section-consistency.mjs <snapshot dir> OUT.json` reads the nightly static snapshot (no
database; 315,809 climbs on 2026-12-25) and renders the REAL route page on all seven tabs for 120 climbs of each
discipline (crag disciplines split single and multi pitch): half the most filled rows, half picked at random. It
lists every section heading each page draws and reports each heading that some climbs of a group draw and others do
not. `before.json` is the run before this change, `after.json` the run after. 1,560 pages a run, no crash.

## What was inconsistent, and what was done

| Found | Size | Done |
|---|---|---|
| **APPROACH had three looks on a crag.** Zig Zag stores ways in of its own, so it drew the mountain approach card (name, time, the walk step by step, *Finding the base*, hazards). A climb whose crag has a walk-in drew a plain box headed WALK-IN. A climb with a paragraph of its own drew a third, unnamed box. | Ways-in cards: 68 trad, 15 sport, 1 bouldering, 1 top-rope climb. Crag walk-in: 18% of sport, 22% of trad. | The crag walk-in is now the same card: *Walk in to <crag>*, the time on foot, the walk, then the climb's own paragraph inside it under *This climb*. One heading, one card shape, every discipline. |
| **The same paragraph printed twice.** The climb's `approach` was a copy of its crag's walk-in. | 4,654 crag climbs | Printed once (`sameProse`). |
| **A stock sentence stood where the Add prompt belongs.** "Use established local access to X; verify current trail and road conditions.", "Start from X and follow established access to Y." | 8,700 approach rows | Read as nothing on file (`lib/fillerText.js`, applied in `dbRouteToCamel`): the section shows *No approach description · Describe the approach*. |
| **DESCENT appeared on about half of single-pitch climbs.** A single pitch has no DESCENT section unless it stores one, and the stored text was a stock sentence ("Use established anchors or descent paths; verify hardware..."). | 12,500 descent rows. Top-rope pages drawing DESCENT: 47% to 6%. Trad single pitch: 53% to 28%. Sport single pitch: 54% to 40%. | Same rule: a stock sentence is nothing on file. A multi-pitch climb (Zig Zag) then shows *No descent information · Add the descent*. What is left is real text. |
| **BETA had no heading** on a mountain route whose beta is all one-liners: they print as PRO TIPS. | 5% of alpine, 9% of mountaineering, 3% of ice, 2% of scrambling pages | The BETA heading is always drawn, over the tips. |
| **WHAT IT TAKES / PARTNER REQUIREMENTS vanished when empty**, though the edit sheet takes it on every discipline. | 19 to 37% of mountain pages; every crag page with none | An empty card with *Add what you know*. |
| **An approach card showed only what it stored**, so one with no time and no word on finding the start looked complete. | every mountain route | The main card ends with *Not on file yet · + Time · + Finding the base · + Hazards on the way in* for whichever it lacks. |
| **The pencil on Zig Zag's approach cards opened nothing**: ways in were not in a crag's edit scope. | the 84 crag climbs that store them | `approachVariants` is offered where stored. |

## What still differs between two climbs of one discipline, and why (rules, not gaps)

- **DESCENT, ROUTE BREAKDOWN and RAPPELS on a single-pitch crag climb**: only where the climb stores real text
  (owner, 2026-11-18: a single pitch is lowered off). Multi-pitch climbs always draw all three.
- **RACK and ROPEWORK on mountaineering and scrambling**: not on a Class 1 to 3 route (standing rule).
- **Ice and mixed have two layouts**: waterfall ice and crag mixed take the crag page, alpine ice the mountain page
  (`lib/iceKind.js`, owner 2026-12-02).
- **FLOAT PLAN on a crag climb**: only a big one (1,000 ft of climbing or 3,000 ft of gain).
- **CAMPING & BIVY on a crag climb, PEAK, PRO TIPS, HOW YOU GET THERE (the picker), AVALANCHE FORECAST**: drawn when
  there is something to show; each has its add path in the edit sheet or needs a fact the route cannot be asked for.
- **GEAR & SAFETY on a mountain route**: its facts are offered on TECHNICAL STATS' *Not on file yet* line.
- **A crag climb is not asked for ways in of its own.** Its way in is the crag's walk-in, stored once on the area
  (Mountain Project, OpenBeta and theCrag all hold the approach on the area, not the route). Decided here: keep that,
  and make the two look the same, instead of asking 300,000 crag climbs for a per-route approach.

## Are we giving enough to FIND the climb? (whole catalog, share of climbs)

| | climbs | on the map | parking pin | trailhead | way in described | minutes | where it starts | description |
|---|---|---|---|---|---|---|---|---|
| sport | 90,794 | 100% | 35% | 0% | 20% | 4% | 16% | 20% |
| trad | 80,295 | 100% | 34% | 0% | 24% | 5% | 18% | 24% |
| top-rope | 10,061 | 100% | 34% | 0% | 17% | 4% | 5% | 10% |
| bouldering | 121,788 | 100% | 26% | 0% | 8% | 1% | 3% | 10% |
| aid | 600 | 100% | 32% | 0% | 20% | 4% | 7% | 15% |
| alpine | 4,164 | 100% | 6% | 32% | 42% | 1% | 10% | 82% |
| mountaineering | 585 | 100% | 0% | 75% | 88% | 0% | 3% | 98% |
| scrambling | 664 | 100% | 3% | 78% | 79% | 0% | 1% | 86% |
| ice | 5,479 | 100% | 12% | 2% | 27% | 1% | 2% | 24% |
| mixed | 1,322 | 100% | 22% | 3% | 33% | 7% | 3% | 24% |

"Way in described" counts a crag walk-in (its own or the crag above), a real paragraph on the climb, or ways-in
cards; stock sentences are not counted. "Where it starts" leaves out a `location` that only repeats the area path.

**The answer.** Every climb can be found on the map and navigated to (the crag or peak pin, Directions, CRAG MAP).
The mountain routes people plan trips around are well covered. A crag climb is thin: one in three has a parking pin,
one in four or five says how to walk in, one in six says where the line starts. Every one of those gaps now shows on
the page as an empty section with an Add button, on every discipline. Filling them is the parked crag walk-in job
(one walk-in per crag, 8,299 crags with 10 or more climbs; owner 2026-11-04 "add it for later"), not a per-route job.

## One row written (2026-12-25)

Zig Zag (`wa_zig_zag`, Main Wall West, Mount Erie): its approach card's season window read "Year-round; Mount Erie is
open all year and no raptor closure was listed on the city's Community Forest Lands page as of September 26, 2026".
A window is a value and no screen prints text about a source, so it is now "Year-round".
`scripts/oneoff/fix-zig-zag-approach-window.mjs`; the row as it was: `zig-zag-rollback.json`. A census of all 1,133
stored ways in found no other window or note that names the page it was read from.
