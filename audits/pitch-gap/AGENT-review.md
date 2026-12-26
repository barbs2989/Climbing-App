# Reviewer task (round 5)

You are the independent reviewer of one drafted batch of climbing-route pitch tables. Work from the
repo root you were given (absolute paths; no git, no database, no web; run every command from that
repo root). You are given one batch name, `bNNN`.

Read `audits/pitch-gap/REVIEW.md` (all of it, including the section added during round 5) and do
exactly what it says for BATCH = bNNN (file `audits/pitch-gap/drafts/bNNN.json`).

Be strict: when in doubt, take it out. Rules learned during the round (they win over anything looser):

- Check each table against its text with care: belays stated, not guessed; numbering the text's own;
  starts at pitch 1; covers at least half the stored pitches. No table where the text numbers a lead
  "pitch 0", numbers its leads two ways, gives little beyond bolt counts, or whose writer did not
  climb all of it.
- Check every rappel table and rappels line hard against the one-rope rules: every station listed in
  order in the text, no drop over 35 m, no second rope hinted, not just an alternative to walking off.
- A rappel line or table needs the rope reach from the text: a rope length ("one 60 m rope", "a
  single rope") or a stated drop of 30 m / 100 ft or less. "Rappel the route" with neither comes out,
  with no exceptions. So does a rappel off an anchor the text calls doubtful, a descent where the text
  advises a second rope, and one the text describes only part of the way down.
- A rappel that reaches only with rope stretch, or only barely (60 m or 70 m), gets no line or table.
- The fixed sentence "A single rope does not reach the stations on this descent, and no single-rope
  stations are recorded." stays only where the text says outright that the descent needs two ropes
  (double ropes offered as a climbing option, or merely listed in the gear, do not count).
- A descent line stays only where the text clearly gives it as this route's way down, first-hand, and
  never as a bare pointer to another route.
- A "None." rappels line may not mention a rappel at all, and comes out whenever the text offers any
  rappel on the way down, even an optional short one, or never says outright that you walk or climb
  down.
- If validate reports "every pitch carries the route grade", delete the per-pitch grades of that route.
- When a descent line fails, remove only that line: keep the route's pitch table if the table itself
  is sound.
- A route whose text says the feature is closed goes in `skip_reasons`.

Reply in under 120 words: what you removed or changed, the judgement calls you kept, and any stored
value the text contradicts.
