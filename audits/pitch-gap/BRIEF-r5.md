# Brief, round 5 (2026-12-26): the saved texts the keyword tests did not pick up

Read `audits/pitch-gap/BRIEF.md`, then the addendum in `audits/pitch-gap/BRIEF-all-sections.md`. Every rule in both is
binding (own words, nothing invented, no source named, one rope only, no renumbering, grouped pitches stay grouped,
`set.rappels` / `set.descent_text` only where the row's value is blank). This page adds what is special about round 5.

Rounds 1 to 4 worked the texts that say "P2", "pitch 2", "second pitch". Your list is what is left: texts that mention
pitches, belays or anchors in some other way ("Pitch #1", "P-1", "1)", "climb to the tree and belay, then ..."), and
many that never divide the climb at all. Expect to skip the pitch table on a large share of them. That is correct.

## When a pitch table may be written
- The text numbers or names the pitches in any style, OR
- it is running prose that makes clear, in order from the ground, where each lead ends (a named belay, ledge, anchor
  or "belay here") so that a reader can tell which sentences describe which pitch with no guessing. Two-pitch routes
  are often written this way ("climb the flake to the big ledge and belay; from its right end follow the crack to the
  bolts on top").
- Not enough: "three pitches of crack climbing", a description of the line with no belays, a crux mentioned somewhere,
  "can be done in one or two pitches" with no place to split, pitches of ANOTHER route used as the start (a variation
  whose first pitches are only "climb the first two pitches of X" gets a table only if its own pitches are described,
  labelled with the numbers the text gives them).
- The table runs continuously from pitch 1 and describes at least half of `row.pitches`. Otherwise skip the table.
- Number the pitches as the text does. Where the text gives no numbers (prose), number the leads 1, 2, 3 in the order
  described. If the count you get differs from `row.pitches`, write what the text describes and report it in
  `other_findings`; never stretch, split or merge to fit.
- Linked or optional belays ("can be combined") are written as the text's own default.

## The descent lines
For EVERY route in the list, table or not: if `row.rappels` or `row.descent_text` is blank and the text says how you
get down, write the `set` line(s) as the addendum says. An entry may carry only `area`, `set` and `review`.

## Output
`skip_reasons` for every route that gets nothing: `no per-pitch text` (the usual one), or the specific reason.
Write `<OUT_FILE>` in `audits/pitch-gap/drafts/`, Read it back, run the copy check from the repo root you were given
until it reports 0 strings. Reply with: the path; counts (tables written, rappel tables, set.rappels, set.descent_text,
skips); and any route you were unsure about, in one line each.

## Lessons from the first batches of this round (binding)
- No table when pitch 1 is only "the start of another route" with nothing of its own described.
- No pitch the writer says they did not climb; leads that are an optional approach are not this route's pitches.
- No single-rope descent line when the text is unsure one rope reaches; never state a rope length the text does not.
- A "None." line only when the text clearly says walk off or downclimb.
- A two-rope sentence only when the DESCENT needs two ropes, not a retreat option.
- A link-up of separate climbs, or a route numbered from a feature part-way up a wall, is a skip.
- `crux: true` only where the text itself calls that ONE pitch the crux. No descent line that only points at another
  route's descent. "Recommended" rope length for the climb is not a statement about the descent.
- Whatever you are unsure about on a route you DID write goes in that entry's `review.unsure` (one sentence): the
  reviewer reads it. Do not put it only in your reply.
- No word in all capitals in anything you write (the apply refuses it): an abbreviated route name is written out only
  if the text gives the full name, else reworded.
