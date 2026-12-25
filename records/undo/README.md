# Undo files

Every job that changes production data saves the old values here before its first write, one file per run:
`<job>-<UTC time>.json`. They are kept as the record of data work and are never overwritten.

- Written by `scripts/lib/undo-file.mjs`; a new job gets one for free from `scripts/lib/data-job.mjs`.
- From `data-job`: `rows[]` of `{ id, before, wrote }`. From `scripts/pipeline/merge-or-delete.mjs`: `steps[]`
  with both full catalog rows and the KEYS (never the contents) of the rows that pointed at them.
- This repository is public. Never save a climber's own row here, only its key.
- Files from before 2026-12-24 are where their job put them, mostly `rollback-*.json` in `scripts/`; the notes
  that name them are still right.
