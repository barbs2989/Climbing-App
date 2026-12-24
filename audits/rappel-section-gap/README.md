# Rappel section gap: the 2026-12 fill

The owner's note: a route's page described rappelling in its descent notes while the RAPPELS
section held nothing ("there's no main rappel section. Audit all routes for this gap").

## What was measured

`npm run audit:rappel-section-gap` reads the nightly catalog snapshot (no database) and lists every
route whose OWN text uses a rappel word while `rappels` is blank and `rappel_detail` is empty.
Single-pitch crag lines and boulders are out of scope: their page has no descent section at all.

Snapshot of 2026-12-08: 2,570 routes in scope. 1,412 mention rappelling in the descent notes, 1,158
only in the overview, pitch notes, approach or gear text.

## What was written

One short `rappels` line per route, written from that route's own text and nothing else. No outside
research: a line states only what the route's page already said somewhere else.

Every line passed these mechanical checks before it was written (a line that failed was NOT
written, and its route stays in the audit's list):

1. Every number in the line appears in the route's own text, as digits or as a word. A count the
   writer added up from a list of steps is dropped, and the description kept.
2. One rope only. No two-rope wording (`TWO_ROPE_TEXT` in `scripts/audit-rappel-one-rope.mjs`), and
   no stated drop past a single 70 m rope's reach (37 m / 121 ft). Where the route's text describes
   a two-rope descent, the line says so in one fixed sentence: "A single rope does not reach the
   stations on this descent, and no single-rope stations are recorded."
3. A line that starts "None" must read as no-rappel to `rappelsAreNone` (`lib/rappelText.js`), and
   any other line must not.

Also refused: a source's name, markup, all-caps text, anything over 240 characters. Two
exceptions keep rule 2 from refusing true lines: a height after "at/to/near" above 400 is an
elevation, not a drop, and "a single 60 m rope" names the rope, not a drop. A line also may not
leave out an 80 m rope the route's text calls for. The checks are `scripts/oneoff/rappel-gap-validate.mjs`
(`--selftest` runs its cases).

## Review, then write

Two reviewers read every line against its route's text, looking for a fact that was not in it, a
wrong "None", a rappel that belongs to another climb, the approach or a bail, and garbled text.
They flagged 10 lines out of about 2,000, all of one kind: the fixed two-rope sentence on a route
whose text gives a one-rope option for part of the descent (or an approach rappel-in read as the
descent). A sweep for that pattern across every batch found 14 more. All of these were taken out
of the batches and recorded in `skips-NNN.json` with a `review:` reason. One was already written
(Resignation Arete), and it was corrected in place (`fix-001-resignation.json`). The flags are in
`review/`.

Before each batch was written, `scripts/oneoff/rappel-gap-live-filter.mjs` re-read the live rows
and dropped any route that had gained a `rappels` line or a `rappel_detail` since the snapshot
(`enrich:apply` would otherwise overwrite it). What it wrote is in `batch-NNN.live.json`. Writes were
paced at 1 s each, and each batch was confirmed by reading it back.

## Where it stands (2026-12-24)

- DONE. Written and verified on re-read: batches 001-024, **1,987 routes** (batches 018-024 on 2026-12-17: 86 + 88 + 86 + 68 + 92 + 82 + 55; batch 021 lost one route whose area changed, so it was dropped by the live filter). Each row's prior state is in `rollback/rollback-<ms>.json`.

- DONE. Second pass, batches 025-043, **811 routes**, all written and verified on re-read on 2026-12-24
  (none dropped by the live filter). Batch 044 added one route the 2026-12-24
  snapshot turned up. In all: **2,799 routes**. Batch 031 ran in two parts
  (28 + 15) after a one-off HTTP 520 on a read.

## Second pass (2026-12-24): batches 025-043

Later catalog fills put rappel wording on routes the first pass never saw: the snapshot of 2026-12-23
listed 1,852 routes in no batch and no skips file. Same method, with two changes:

- Reviewers could offer a corrected line as well as a flag (`review/flags-NNN.json`, `why` and `fix`).
  They flagged 40 of 861 lines; 34 were corrected and 6 dropped.
- A sweep after the review dropped vague lines ("Rappel the route") where a pitch is longer than one
  rope reaches on rappel and the text gives no drop length, plus routes whose text gives two
  different descents.

**811 lines** passed. At least 330 of the skips were one stock sentence ("verify hardware and rope length
before lowering or rappelling"), which describes no descent; `audit:rappel-section-gap` now ignores
it, and counts routes already listed in a `skips-NNN.json` apart from routes nobody has read.

## Files

- `batch-NNN.json`: the lines as written, in the `enrich:apply --from` shape
  (`{ "<route id>": { "area": "<area id>", "set": { "rappels": "..." } } }`).
- `skips-NNN.json`: the routes left alone, each with its reason. Most say the text mentions a rappel
  anchor in passing (on the way up, or on a neighbouring climb) and describes no descent by rappel.

## Not done here

Station-by-station tables (`rappel_detail`). The standing decision is that RAPPELS speaks of one
rope only, and the research for single-rope stations ran dry in 2026-11.
