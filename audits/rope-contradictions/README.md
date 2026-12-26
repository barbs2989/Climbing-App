# Rope contradictions: every route, 2026-12-25

Owner note: Goode's Northeast Buttress said "(60m rope barely sufficient)" while every other field said a 60 m
rope works. "Remove or change that text. Audit all routes for contradictions and when you find them research
online to find correct", then, mid-session: "for any rope contradictions".

## What was done

1. **Goode** (`goode.json`, 4 routes that share the Southwest Couloir descent). Nine published pages were
   read: a single 60 m rope reaches every rappel; one rappel uses nearly all of it. Every field now says one
   60 m rope. The Northeast Buttress's `rope_note` (research talk) and its itinerary's "2-5 rappels" were
   rewritten to match the six rappels the other fields give.
2. **Census of all ~317,000 routes** (`census-pull.mjs`, one plain keyset pass): 20,921 mention a rope or
   store a rope length. `census-flag.mjs` flagged 881 whose fields mechanically differ (two lengths, one rope
   against two, "enough" against "not enough", "barely" against "sufficient", a header that differs from the
   text, a measured rappel longer than half the rope).
3. **Every flagged route was read** (18 files). 743 were consistent (an option stated the same way everywhere,
   first-ascent history, a glacier rope next to a rappel rope). **138 really disagreed with themselves**
   (`candidates.json`): 120 contradictions, 18 "barely" hedges.
4. **A header length derived from the route's length** (`derived-header.json`): 188 routes stored
   `rope_length_m = length_m + 10` ("22 m rope" on a 12 m pitch, too short to lower on). The rule in
   `docs/codebase/section-rules.md` already bars a derived rope length, and none of these rows states a rope
   in its text, so the header value was cleared. Three more held 61 m (a 200 ft rope) and now hold 60.
5. **Research** (`research/rNN.json`, one entry per route with the pages opened and a short quote): the other
   125 routes were researched online. Two or more independent publishers, or one with nothing against it,
   settle a route; every field that named the rope was then edited to agree (`plan-01` … `plan-10`).
6. **Routes the pages did not settle** (`resolve/sNN.json`, `plan-07-unsettled`, `plan-09-unsettled`), decided
   by three rules: where sources disagree the page states the conservative rope (the longer one, or the second
   rope) and the lesser option with its limit; a lone statement or header value no page backs is removed; and
   nothing else changes.
7. **Verification**: every write went through `runDataJob` (expect name + area, undo file in `records/undo/`,
   re-read and compared). The catalog was then read a second time and the changed routes that still carried a
   mechanical flag were read again (`reread/`).

## Numbers

| | routes |
|---|---|
| mention a rope or store a rope length | 20,921 |
| mechanically flagged | 881 |
| really contradicted themselves | 138 |
| header length derived from route length, cleared | 188 (+3 set from 61 to 60) |
| rope text or header fixed (research, the three rules, the re-read) | 109 routes, 257 edits |
| left unchanged | 23 (`left-unchanged.json`) |

## Decisions made for the owner

- **"Barely sufficient" against "sufficient"**: when pages confirm the rope reaches, every field says it
  reaches; a true limit is stated as a fact ("uses nearly the full length"), never as doubt.
- **Sources disagree**: the page states the conservative rope. Same spirit as "keep the higher grade".
- **RAPPELS fields describe one rope** (standing rule): where two ropes are truly needed, `rappels` holds the
  house sentence and the two-rope fact lives in gear, rack and descent.
- **No rope length was computed** from a route, pitch or rappel length, and no header length was set to a
  number no page states.
- `rope_type` was left alone except where it held a phrase outside single / double / twin / half.

## Left unchanged (sources dry)

`left-unchanged.json` lists each with the reason. They are routes where no page states the rope and no field
is a clear outlier, or where the stored fields turned out to agree. A guidebook would settle them; another web
pass would not.

## Tools

`scripts/oneoff/rope-contradictions/`: `census-pull.mjs` (read), `census-flag.mjs` (flag), `build-plan.mjs`
(research + `overrides.json` screening -> plan), `plan-locks.mjs` (refuses a field the research ledger locked),
`apply.mjs` (find-once edits through `runDataJob`). To rerun after new enrichment: pull, flag, read only the
routes not in `candidates.json`.
