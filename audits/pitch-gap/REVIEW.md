# Reviewer brief (round 5): check one drafted batch against its texts, fix it in place

You did not write this draft. Your job is to find what is wrong with it and fix the file. You touch only
`audits/pitch-gap/drafts/<BATCH>.json`. No database, no apply, no git, no web.

1. Read `audits/pitch-gap/BRIEF.md`, the addendum in `BRIEF-all-sections.md`, and `BRIEF-r5.md`: those are the rules
   the draft had to follow.
2. From the repo root run, and read the output of:
   `node audits/pitch-gap/scan-sources.mjs audits/pitch-gap/drafts/<BATCH>.json`
   `node audits/pitch-gap/validate.mjs audits/pitch-gap/drafts/<BATCH>.json`
   `node audits/pitch-gap/check-facts.mjs audits/pitch-gap/drafts/<BATCH>.json`
   `node audits/pitch-gap/stored-diff.mjs audits/pitch-gap/drafts/<BATCH>.json`
3. For EVERY entry, open the route's context file (`~/dev/mp-data/_mp/_pitchtext/ctx/<id>.json`) and its text, and check
   each line of the entry against the text. Fix or remove:
   - a pitch whose notes the text does not support, or that belongs to another pitch; an invented or guessed belay;
   - a table that does not run continuously from pitch 1, whose numbering was shifted or made to fit `row.pitches`,
     that splits a lead the text describes as one, or that describes fewer than half of `row.pitches`: remove the
     table (keep `set` lines if they stand), and add the id to `skip_reasons` if nothing is left;
   - prose with no clear place where each lead ends, turned into a table by guesswork: remove the table;
   - a grade, length, bolt count or anchor the text does not state for THAT pitch (delete the field; a range or
     "about" goes in the notes); the route grade copied onto pitches; a midpoint of a range; a joke grade;
   - `crux: true` anywhere the text does not use the word crux for that one pitch (or more than one crux): delete it;
   - an unfinished project, a text by someone who did not climb the pitches, a text about a different route: remove;
   - a rappel table when the text does not list every station in order, when any drop is over 35 m, when a second
     rope or tag line is mentioned or hinted, or when the rappel is only an alternative to walking off: remove it.
     A 31 to 35 m drop must say in its notes that a 70 m rope is needed;
   - `set.rappels` / `set.descent_text`: only where the row's value is blank; every number is in the text; one rope
     only (two ropes needed -> exactly the fixed sentence in `rappels`, and no `descent_text`); a "None." line only
     when the text clearly says walk off or downclimb; remove a line where the text is unsure or silent, or that only
     points at another route; no pitch list in `descent_text`;
   - anything that names a source, a person, a website or a book; first person; all-caps words; history or praise;
   - a string that tracks a source sentence closely (reword it; then `npm run -s audit:copied-prose -- <file>` must
     report 0).
   When in doubt, take it out. Record what you changed in that entry's `review.changed` (append "Review: ...").
4. Re-run the four scripts and the copy check; fix until validate says OK, the copy check says 0, and every remaining
   check-facts flag is one you have read and can explain.
5. Reply in under 250 words: entries kept (tables / rappel tables / set lines), entries removed and why (one line
   each), remaining check-facts flags with your explanation, and stored values the texts contradict (id: what).

## Added during round 5 (binding)
- Never state a rope length, or "a 70 m rope is needed", that the text does not state as needed for the descent
  ("70 m recommended" for the climb is not that). If one rope's reach is not clear from the text, remove the line.
- A two-rope sentence only when the DESCENT needs two ropes: a retreat option or a tag line merely advised is not
  that (remove the line).
- A "None." walk-off line when the text ALSO gives a rappel as the normal way down is wrong: remove it.
- A link-up of separate climbs is a skip. A table built from prose is removed if any belay is the drafter's reading.
- Look hardest at whatever the entry's own `review.changed` / `other_findings` admits to being unsure about.
- An entry's `review.unsure` is the drafter's own doubt: settle each one against the text (fix, remove, or keep and
  say why in `review.changed`).
- No word in all capitals may remain in any note or line (the apply refuses it): an abbreviated route name is written
  out in full only if the text gives the full name, otherwise reworded ("the neighbouring route").
- Confirm every id in the batch's list file is an entry or in `skip_reasons`, and no id outside the list is in the file.
- A descent line that states drops of 31 to 35 m says a 70 m rope is needed (that much is arithmetic, not inference);
  one with any drop over 35 m is replaced by the fixed sentence.
