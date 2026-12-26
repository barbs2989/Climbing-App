# Climbs listed twice under different names (2026-12-25)

Asked by the owner about Austera Peak. How pairs were found and what settles one:
`docs/guards/database-and-history.md` under `check:catalog-duplicates`.

- `plan-*.json`: the decided pairs, with the names and columns to carry over (`plan-fifty`: three Fifty Classics).
- `merge-*.json`: the same pairs as steps for `scripts/pipeline/merge-or-delete.mjs`, less the first 516, which
  an earlier script merged (`records/undo/merge-duplicate-routes-2026-12-25.json`).
- `merge-empty-walls.json`: walls left with no climbs, folded into the wall that replaced them.
- `merge-last-held.json`: the 82 pairs first held back, settled from the live pages: 34 were one climb (merged, with four
  leftover walls folded in). `after-last-held.json`: names set after it. `settled-separate.json`: the other 48 are two climbs,
  each with its own page (both page ids listed).
- `evidence-of-dropped-rows.json`: research records that went with the first 516.
- `merge-conflicts.json`: 11 pairs where both rows held a research record for one field; `scripts/oneoff/evidence-conflicts-before-merge.mjs`
  saved the twin's (`records/undo/evidence-conflicts-2026-12-25.json`) and cleared them first. `merge-alcove.json`: the wall one of them blocked.
- `grades-raised.json`: 22 of the first 516 that had kept the lower of two grades.

Result: 2,103 climbs merged (Austera and 14 other peak pairs among them) and 96 emptied walls gone. Then
`scripts/oneoff/after-renamed-merges.mjs` carried the old names, unknown first ascents and list tags. The `"grade": "keep"`
and `"base": "longer"` notes in `plan-*.json` were NOT followed: the higher grade stays (standing rule), and the longer
text was mostly old filler.
- `old-names-left-out.json`: 330 real old names the merges had left off *Also called* (offensive ones on purpose, others by
  oversight), added by `scripts/oneoff/carry-left-out-names.mjs`. Owner: "i dont care about it being offensive". Only labels
  ("Unknown 5.8", "Left") and respellings are not carried.
- `titles-restored.json`: 85 climbs titled as their wall ("Supercrack Buttress") given their own name back. The source hides a
  flagged name behind the wall's name and four digits, and our import dropped the digits. `titles-restored-2.json`: the other 41, first held
  back as slurs, then restored too (owner: "do the rest now"). For one of them the original is not known ("Smells like [Redacted]").
