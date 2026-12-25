# Numbers written in prose against the stored figures (2026-12-25)

Left open by #4807: `check:trip-figures-match` covers the figures the app computes, not a number written in a
sentence. This pass looked for a route whose text states a WHOLE-ROUTE figure that its stat tile contradicts.

## Method
1. `census.mjs` (run over the nightly catalog snapshot, `SNAP=<folder of states/*.json.gz>`, no database):
   a pitch count, an elevation gain or a car-to-car time written in `overview`, `description`, `beta`,
   `approach` or `descent_text`, compared with `pitches`, `gain_ft` and `timing.totalHrs`.
   315,809 routes; 3,389 state such a figure beside a stored one; **542 hits** (328 pitches, 199 gain, 15 time).
2. Every hit was READ (TRIAGE-BRIEF.md). 486 give a figure for a part of the route, a variation, another start
   or a linked ascent, which is fine. **56 were candidates** (52 pitches, 3 gain, 1 time).
3. Each candidate was researched against the route's own published page(s) (RESEARCH-BRIEF.md).

## Result
- `plan.json`: the writes, each with its evidence and sources. 23 stored figures corrected (21 pitch counts,
  2 elevation gains), 18 sentences given one small edit, 1 car-to-car time.
- `no-change.json`: 13 where both are right on a full reading, 2 unresolved (no page settles them).
- `rollback.json` / `result.json`: written by `scripts/oneoff/prose-numbers-vs-stored-2026-12-25.mjs`.

## Do not re-derive
- The pattern is a net, not a verdict: nine hits in ten are a figure for part of the route. A bulk fix from
  the pattern alone would be wrong on most rows.
- The commonest real error is a catalog pitch count copied from a page HEADER that the same page's own pitch
  list contradicts (and a `pitches` of 1 on a long alpine route).
- Distance in prose was not compared: `dist_km` holds two conventions (see route-identity.md).
