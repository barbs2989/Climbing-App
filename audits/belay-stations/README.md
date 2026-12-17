# Belay stations, pitch by pitch (owner's note, 2026-10-25)

"For pitch by pitch, we need to give more detail about where to find the place to belay, ie belay
stations. Do online research." Each `routes.pitch_detail` entry may carry `belay`: one sentence, in
our own words, saying where the belayer stands at the END of that pitch and how to find it. It shows
as *Belay station* in the pitch's Pitch gear card (PR #2851) and is editable in the pitch editor.

## Pipeline (one batch = 5 routes)
1. **Research** (Sonnet subagent, `DEEP-BRIEF.md`): reads full pages with WebSearch/WebFetch only.
   Never curl or a spoofed user agent (bot-check circumvention is refused). Writes
   `{ id: { review: { sources }, belay: { label: sentence } } }`.
2. **Verify** (a second Sonnet subagent, `VERIFY-BRIEF.md`): rereads each source and must QUOTE the
   passage that puts the belay at the END of the stored pitch. Unsupported detail is cut, a belay
   under a different pitch number is dropped. Stock-phrase verdicts are not accepted: batch 01's first
   verifier gave them, so it was re-verified strictly (`batch-01.reverify.json`) and corrected
   (`batch-01-fix.json`).
3. **Apply** (`scripts/oneoff/apply-belay-stations.mjs`): dry run by default. Refuses a label that is
   not exactly one stored entry, an existing belay (unless `--fix`), > 220 chars, a source name, ALL
   CAPS, and any 8-word run shared with a listed source. Sources are fetched with a PLAIN request, and
   a route with any unreadable source is refused. Writes one row at a time, >= 1 s apart, a minute's
   back-off on a 5xx/timeout, stop on a second; rollback file first; every row re-read.

## Files
`batch-NN.json` = what was applied · `batch-NN.verify.json` = the verdicts behind it ·
`rollback-*.json` = each route's table before the write.

## Coverage (measured on the live table, 2026-10-28)
Target set: the 424 routes that store per-pitch detail (2,275 entries). **449 pitches on 162 routes
now carry a belay station**, every one researched, independently verified and copy-checked.
- Every route with 2+ numbered (roped) pitches had a deep pass. What is left blank is blank because
  no readable source places the belay, sources disagree, or the source numbers pitches differently.
- Routes whose table is travel legs (approach, snowfield, glacier, walk-off) were not researched: a
  leg has no belay station unless a source names a stance there.
- Second pass (`SECOND-PASS.md`, batches 51–57): extended search, trip reports, journal articles and
  blogs on the 303 routes still holding 2+ open numbered pitches, partly filled routes first. 30 routes
  researched → 34 more pitches (S3+S4, partly filled routes, gave most; T1–T6 gave 2 after
  verification). Stopped there: the sources that place belays plainly are used up, and what remains
  fails on pitch numbering or inference. Reading SummitPost/CascadeClimbers/SuperTopo in a browser was
  refused as working around their block on automated reads, and archive.org guidebook search is
  loan-gated, so neither is an option.
- `batch-10.json` is a peer session's checked set (818a462c verify-out), re-checked by this script.
  Its rows on routes already written here were skipped, so two sources never mix on one route.
- Refused by the apply checks (not written): 8-word copies of a source (~8 sentences) and routes
  whose source would not load with a plain request (~6 routes). Listed in the apply output per batch.

## Resuming
To add more: research a batch with `DEEP-BRIEF.md`, verify it with `VERIFY-BRIEF.md`, build
`{id: {review:{sources}, belay:{label: text}}}` from the kept verdicts, dry-run, then `--apply`.
Climbers can also add or fix a belay station themselves in the pitch editor.

## Round 3 (2026-12-16): the pitch tables added since October
Since October the number of routes storing `pitch_detail` grew from 424 to 1,852 (mostly #4039, pitch tables
built from the owner's licensed Mountain Project text). On 2026-12-16, 1,154 routes had 2+ numbered pitches
and at least one blank belay (5,245 open pitches; `round3/pool.json`, `round3/export-pool.mjs`).
- **Source:** the owner's licensed Mountain Project route text, saved locally (`~/dev/mp-data/_mp/`). That
  text is kept OUT of this public repo: `round3/build-batches.mjs` writes each route's text to
  `~/dev/mp-data/_mp/_belaytext/<id>.txt`, and the batches name only that path. 1,018 of the 1,154 routes
  have saved text; 955 mention a belay, ledge, stance or anchor (48 batches of 20, `round3/in/`).
- **Write** (`round3/WRITER-BRIEF.md`) → **verify** (`round3/VERIFY-BRIEF.md`; the verifier must quote the
  text verbatim) → **combine** (`round3/combine.mjs`, which drops a verdict whose quote is not in the text)
  → **apply** (`round3/apply-loop.sh`: `apply-belay-stations.mjs` per batch under the DB gate). The apply
  script now accepts `review.source_text_paths` (local texts) beside URLs, with the same 8-word copy check.
  The verdicts (`round3/verify/`) quote licensed text, so they are gitignored.
- **Web pilot** (`round3/web/`): the 199 routes with no usable saved text (152 of them in WA, already
  researched online in October) were sampled with the 47 outside WA. The first 10 gave 5 pitches on 2
  routes; the pass stopped there because the yield is too low.
- **Applied 2026-12-16** (`round3/apply-loop.sh`, all 48 batches plus the web pilot, under the DB gate): **2,603
  pitches written** on 846 routes, every row re-read. 104 sentences were refused by the apply checks, mostly 8-word
  overlaps with the source text, and left blank. Live census after the run: 1,852 routes store pitch detail,
  5,671 numbered pitches, **3,052 carry a belay station on 957 routes** (449 / 162 before). 954 routes still have
  2+ numbered pitches with at least one open belay: the text does not place the belay for those pitches.

## Resuming round 3
A rollback file per route set sits beside each batch (`round3/apply/rollback-*.json`). To redo a batch, delete
its `.done` marker and re-run `bash audits/belay-stations/round3/apply-loop.sh`; existing belays are refused
unless `--fix` is passed.
