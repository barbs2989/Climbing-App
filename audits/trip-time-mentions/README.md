# A trip time one section gives differently from another (2026-12-25)

Owner note: "Does trip profile section times add up to other trip time mentions in the other sections for each
route? Audit and when there's a difference, do online research to find the correct value."

`check:trip-figures-match` (#4807) already holds TRIP PROFILE, the leg cards and Full trip time to one figure. This
pass covered what it does not read: PUBLISHED TIMES (the stored `timing` hours, printed as tiles), the trip plan's
day hours, each way in's own hours, and times written in sentences. Everything is measured on the nightly catalog
snapshot (no database): 315,809 routes, 128,268 of which print a time.

## 1. PUBLISHED TIMES against Full trip time and TRIP PROFILE (`published-vs-printed.mjs`)
894 routes store a published time. On **422** a tile printed one figure and the estimate under it another for the
same leg:
- 271: the stored summit leg is the summit DAY from camp and back (188) or the climb and the whole way down (83).
  `planTimes()` reads it that way, so the tiles said "Summit 14 hr, Descent 6 hr" above "Climbing 8.3, Descent 11.7".
  Same hours, wrong name. The tiles now name the stretch: *To camp, Summit day, Walk out* / *Summit and down*.
- 105: the descent was "the longer of the stored figure and the walk model", so a second, longer Descent printed
  under the published one, and Total trip was not the published total on 213.
- 27: a stored approach with no summit leg was only a floor under the walk model.
Fix in `lib/planTimes.js`: a published leg is the leg (see the comment there; `check:return-leg` holds the cases).
The 130 routes furthest apart were researched (below). Timed reports backed the STORED figure over the walk model
on most descents, which is why the longer-of-the-two rule went.

After the fix and the writes: 292 still differ, 268 of them the two renamed shapes. The rest, by kind:
- about 16 routes whose published Total is 0.5 to 1.7 hr over approach + summit + descent: PUBLISHED TIMES shows
  that as its own *Stops* tile, and Total trip is moving time. Left as is.
- routes with no source found (`no-change.json`, "unresolved"), a stored approach on a walk-up with no summit leg
  (Windom Peak, Lichtenberg West Face, North Mowich Headwall), and three whose waypoints state a longer walk than
  the stored leg (the TRIP PROFILE floor): Ridge Traverse from East Fury, Smears Jugs and Rock Roll, Ellen Pea.

## 2. Times in sentences, plan hours and way-in hours (`census.mjs`)
A pattern net over every text column, the plan's day hours and each way in's hours, against the figure the page
prints for the same stretch: 268 routes hit (256 in Washington, where the long-form text is). Every hit was READ
(`TRIAGE-BRIEF.md`): 196 give a time for a part of the stretch, another start, a variation or a record, which is
fine; **72 went to research**.

## 3. Research (`RESEARCH-BRIEF.md`, `build-research.mjs`, `build-plan.mjs`)
130 routes (the 72, plus the published-against-printed gaps of 1.3x or more). Each was researched online against
the route's own published pages and timed trip reports. Result:
- `plan.json`: 63 routes, **61 written** and re-read with 0 mismatched (2 skipped, reasons in `result.json`), each with its evidence, sources and what the page printed before and prints
  after. Mostly corrected or completed published times (approach, summit, descent, total); also 8 trip plans' day
  hours, 5 ways in, 4 sentences.
- `no-change.json`: 67. 19 where both figures are right on a full reading; 18 where the stored time holds and only
  the walk model was long (fixed by the code change, nothing to write); 30 unresolved, each with what was found.
- `hand.json`: the proposals changed or dropped on review, with the reason (two Rainier routes whose only evidence
  was a neighbouring route's descent; The Monk; a lone two-day approach).
- `rollback.json` / `result.json`: written by `scripts/oneoff/trip-time-mentions-2026-12-25.mjs`.

## Do not re-derive
- The pattern net is not a verdict: about three hits in four time a PART of the stretch.
- A stored `timing` on a multi-day route is often camp-based (approach = car to camp, summit = the day from camp,
  descent = camp to car). Compare like with like before calling a descent "short".
- A lone stored approach on a walk-up is the walk to camp, not to the summit; it stays a floor there.
- Borrowed times (a neighbouring route's descent) are not evidence for this route; they were dropped.
- To re-measure: `SNAP=<snapshot folder> node audits/trip-time-mentions/published-vs-printed.mjs` and `census.mjs`
  (`PLAN=audits/trip-time-mentions/plan.json` applies the plan to the snapshot first).
