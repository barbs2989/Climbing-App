# Research-batch tooling (Indian Creek batches IC1–IC4)

These are the briefs and scripts that ran the coverage-driven research batches IC1–IC4 (PRs #3861, #3889,
#3897, #3917), saved here because they lived in a job's temporary folder. They are a working snapshot, not
a polished tool: copy this folder to a scratch `BATCH_DIR` per batch, rename `batch-ic4` to the new batch, and
run from the repo root. Rules and their reasons are in `.claude/skills/route-research/` and
`docs/codebase/research-ledger.md`; the coverage measure is `npm run audit:coverage` (notes in
`docs/guards/route-prose.md`).

## Where it stands (updated 2026-12-09, after IC8 and the IC1–IC7 retro re-read)

- **Applied:** Indian Creek’s 1080 most-used routes (IC1 30, IC2–IC8 150 each), every batch owner-approved.
  Coverage after IC8 (`audits/coverage/2026-12-09-after-ic8.json`): Indian Creek 68.8% stored, 31.86% sourced,
  16.88% locked; still the #1 destination (~633 routes left).
- **Learned in IC8 — the writers drop SAFETY and HEDGES.** After IC8 was applied, a full re-read of all 146 written
  routes against their saved page text (3 offline reviewers, one per raw file) found 58 problems on 49 routes:
  24 safety warnings left out (loose/hollow rock, sparse or dubious protection, a rope that only just reaches, a
  deadly landing), 21 hedges ("maybe", "I think") stated as fact, 7 wrong (a rack count, a side), 6 unsupported.
  Cause: hazard facts are often held (numbers spelled as words, soft calls), so the writer never sees them, and
  the WRITE brief does not ask for hedges. Fixed live by `batch-ic8-review-corrections.sql` (routes + ledger, old
  value in every WHERE; rollback beside it). **Make this review a pipeline step before the dry run** (reviewers
  read prose.json against raw<N>.json; their fixes go through the same copy/voice/number checks — 21 of their 58
  first drafts copied 8-word runs or named the first ascent).
- **Done 2026-12-09: the IC1–IC7 safety/hedge retro re-read.** 881 pages re-read (3 paced fetchers), 840 routes
  with live text and a page; 8 offline reviewers found 176 problems, a strict claim-by-claim verify pass reworded
  33 and dropped 3, and 173 were applied on 159 routes (120 safety, 38 hedge, 14 wrong, 1 unsupported) by
  `batch-ic-retro-safety-corrections.sql` (routes + ledger, old value in every WHERE; rollback beside it;
  row-match 346/346, re-read 173/173). Lessons: (1) the verify pass matters — reviewers stated DATED warnings
  ("as of fall '05") in the present tense and twice reversed the page; (2) a reviewer can misreport its own
  count (said 50 of 105; its findings spread across all four quarters), so check the spread, not the claim;
  (3) fetchers sharing one browser tab overwrite each other — give each its own tab, and check every saved page's
  h1 against its url. Not reviewable: 19 routes with live text but no page url, 1 empty page. Found in passing:
  `ut_airwolf` and `ut_sparks_wall_best_in_show_airwolf` are ONE page (a likely duplicate route, not merged);
  `ut_bongo_flake` and `ut_meow_mix` rack text on the row no longer matches the ledger (changed after us).
- **Also IC8:** the database timed out twice mid-enrich (stopped at the last route; finished later), and the
  machine's low-memory reaper killed three queued background DB runs — run slot work in the foreground. Numeric
  re-checks can run OFFLINE against raw<N>.json (no second crawl).
- **Learned in IC7:** a researcher should save the raw section text it read (raw<N>.json) — verifier and
  numeric-recheck evidence was then tested verbatim against it (0 misses where testable); one chunk saved none, so
  its routes rested on the verifier alone. A route held whole (closed, not found) has no ledger rows and is
  re-selected next batch: check the selection against earlier `hold-closed.json` (IC7: none came back; its
  "Dawn of an Age" is a different, open route on Three Tower Buttress). Pass build2/recheck the dated batch
  FOLDER, not the repo root.
- **Rules added in IC6:** `hold-closed.json` — a route Mountain Project marks [Closed] (cultural site, anchors
  removed: Anasazi, Dawn of an Age, Moon Goddess Revenge) gets no beta, owner decides; no RACK card for a
  bouldering row; `retrieved_at` is the date the pages were read (`RETRIEVED_AT`, default today — IC5's ledger
  rows carry a stale hard-coded 2026-11-24). A researcher that truncates sections (IC6 chunk 2 read ~100 chars)
  is re-run, not verified. The copy check is run on the whole batch AFTER rewrites; the ledger dry run before the
  SQL refuses exactly the SQL-owned fields (access, rack, length, pitches) — compare the counts.
- **Done:** the numeric retro re-check for IC1/IC2 (9 published strings corrected, #4151) and IC3 (2, #3917).
- **Rules added in IC5:** pace Mountain Project (`PACED.md`: ≤3 agents, one page per agent at least 4 s apart, stop
  on repeated 429s — 8 parallel agents got rate-limited); verifiers set `rack_complete` and `stage.mjs` holds any
  rack that omits gear the page lists; read the page's Descent section.
- **Next:** IC9 (Indian Creek, ~633 left) or Clear Creek Canyon (#2) — with the safety/hedge review as a
  pipeline step before the dry run.

## Where it stopped earlier (paused by the owner, 2026-11-24)

- **Applied:** Indian Creek's 480 most-used routes (IC1 30, IC2–IC4 150 each), every batch owner-approved
  before apply. Coverage after IC4 (`audits/coverage/2026-11-24-after-ic4.json`): Indian Creek 57.1% stored,
  14.80% sourced, 7.53% locked; it is still the #1 destination (1,239 routes not yet researched).
- **Owed:** the numeric retro re-check (`mknum.mjs collect` → re-check agents → `retro-eval.mjs`) for **IC1 and
  IC2**. It found 2 wrong published racks in IC3 (fixed in #3917). IC2's verifier parts 1 and 3 kept no
  evidence phrases, so those routes need a fresh page check rather than an evidence re-test.
- **Next batch:** IC5 = Indian Creek's next 150 (`select.sql` skips every route that already has ledger rows),
  or Clear Creek Canyon (#2 on the coverage list), which needs its own official access research first.
- **For the owner:** two "Lift Kit" rows on the 4X4 wall (`ut_lift_kit`, `ut_lift_kit_right_side_of_crag`)
  look like a catalog duplicate; both are held in IC4.

## The pipeline (one batch, ~150 routes)

1. `select.sql` (DB slot: `~/dev/db-throttle/dbslot.mjs acquire <name>`), then `split.mjs` → 8 chunks.
2. 8 researcher agents with `BRIEF.md` — Mountain Project only (theCrag blocks automated reads), pages reached
   by crawling the area → wall → route pages (MP search is unusable and its query strings are filtered).
3. `stage.mjs claims` → 4 verifier agents with `VERIFY.md` (STRICT: every "confirmed" quotes its page phrase);
   `checkv.mjs N` rejects any confirmation without evidence; `numcheck.mjs N` lists numeric claims whose numbers
   are not all quoted; `mknum.mjs collect` → re-check agents → `mknum.mjs merge` (a numeric claim is kept only if
   every number is in the evidence). `demote.mjs` holds soft calls. Holds per batch: `hold.json` (identity),
   `hold-rack.json` (partly read), `hold-length.json` (page contradicts itself).
4. `stage.mjs facts` → 3 writer agents with `WRITE.md` (facts only, never the pages) → `stage.mjs prose` →
   `recheck.mjs` (words, numbers, brands).
5. `build2.mjs <dir>` → guarded SQL (old value in every WHERE), the enrich:apply batch, rollback and held lists.
   `recheck.mjs <dir>` writes a check-only copy for `enrich:apply --dry`, whose copy check also covers the rack
   and access text; `mkrewrite.mjs` collects refusals for a rewriter (never "&" for "and").
6. Row-match: every UPDATE's WHERE as a read-only count, each must be exactly 1. Dry-run the enrich-owned rows.
7. Owner approval. Apply SQL (`supabase db query --linked --yes`), `reread.mjs` (jsonb key order ignored),
   then `enrich:apply`, count the ledger rows, `audit:coverage --compare`, PR with auto-merge.
