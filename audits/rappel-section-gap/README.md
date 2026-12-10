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

Also refused: a source's name, markup, all-caps text, anything over 240 characters.

## Files

- `batch-NNN.json`: the lines as written, in the `enrich:apply --from` shape
  (`{ "<route id>": { "area": "<area id>", "set": { "rappels": "..." } } }`).
- `skips-NNN.json`: the routes left alone, each with its reason. Most say the text mentions a rappel
  anchor in passing (on the way up, or on a neighbouring climb) and describes no descent by rappel.

## Not done here

Station-by-station tables (`rappel_detail`). The standing decision is that RAPPELS speaks of one
rope only, and the research for single-rope stations ran dry in 2026-11.
