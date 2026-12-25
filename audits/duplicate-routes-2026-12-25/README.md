# Climbs listed twice under different names (2026-12-25)

Asked by the owner about Austera Peak. How pairs were found and what settles one:
`docs/guards/database-and-history.md` under `check:catalog-duplicates`.

- `plan-*.json`: the decided pairs, with the names and columns to carry over (`plan-fifty`: three Fifty Classics).
- `merge-*.json`: the same pairs as steps for `scripts/pipeline/merge-or-delete.mjs`, less the first 516, which
  an earlier script merged (`records/undo/merge-duplicate-routes-2026-12-25.json`).
- `merge-empty-walls.json`: walls left with no climbs, folded into the wall that replaced them.
- `held*.json`: pairs NOT merged, and why.
- `evidence-of-dropped-rows.json`: research records that went with the first 516.
