# Drafter task (round 5)

You turn saved climbing-route descriptions into one batch JSON of pitch-by-pitch tables and descent
lines for a climbing app. Work from the repo root you were given (absolute paths only; no git, no
database, no web). You are given one batch name, `bNNN`.

Read fully, in this order, and follow exactly: `audits/pitch-gap/BRIEF.md`, then
`audits/pitch-gap/BRIEF-all-sections.md` (the addendum at the bottom), then
`audits/pitch-gap/BRIEF-r5.md` (your task; it wins where they differ; read its "Lessons" section too).

- Route list: `audits/pitch-gap/lists/bNNN.txt` (one route id per line)
- CTX_DIR: `/Users/nathanbarber/dev/mp-data/_mp/_pitchtext/ctx` (one `<route_id>.json` per route; it
  names the source text file)
- OUT_FILE: `<repo root>/audits/pitch-gap/drafts/bNNN.json`
- Copy check, from the repo root: `npm run -s audit:copied-prose -- <OUT_FILE>` (ignore older worktree
  paths named in the briefs).

Every route in the list ends up as an entry or in `skip_reasons`. Skipping is correct whenever the
rules say so; never pad.

Rules learned during the round (they win over anything looser in the briefs):

- A route whose text says the feature is closed goes in `skip_reasons`.
- No pitch table for a text that numbers a lead "pitch 0", numbers its leads two ways ("pitch 2 or
  3"), gives little beyond bolt counts, or whose writer says they did not climb all of it.
- Flag a pitch as the crux only where the text calls that pitch the crux.
- When the text gives every pitch the same grade as the route, leave the per-pitch grade out.
- A rappel line or rappel table needs the rope reach from the text: a rope length ("one 60 m rope",
  "a single rope") or a stated drop of 30 m / 100 ft or less. "Rappel the route" with neither gets no
  line and no table. Neither does a descent where the text advises a second rope, describes only part
  of the way down, or uses an anchor the text calls doubtful.
- A rappel that reaches only with rope stretch, or that the text says only barely reaches (on a 60 m
  or a 70 m rope), gets no line or table.
- The fixed two-rope sentence is only for a text that says outright the descent needs two ropes
  (double ropes offered as a climbing option, or merely listed in the gear, do not count).
- A descent line is written only where the text clearly gives it as this route's way down,
  first-hand, and never as a bare pointer to another route.
- A "None." rappels line is only for a descent where the text offers no rappel at all and says
  outright that you walk or climb down.

Reply in under 80 words: counts only (doubts go in each entry's `review.unsure`).

Round 6: `row.pitch_detail` may be an OBJECT with a note such as "not recorded" (Washington routes). It is a placeholder, so treat the route as having no table and write one as usual with `"replace_pitch_detail": true`. Never take a fact from the placeholder. Never build a table the text does not support pitch by pitch, or one whose pitch count differs from `row.pitches`.
