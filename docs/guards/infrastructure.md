# Guard infrastructure

How the guard chain runs and what every guard must establish before it believes itself: build-chain cost and concurrency, CI cancellation, deploy drift, render settling, source coverage, the DB preflight, the quiet-box gate, and checking `main` itself.

Part of the guard notes — see [README.md](README.md) for the full index.

**WHAT THE GUARD CHAIN COSTS, measured 2026-09-02 rather than guessed.** `npm run build` runs
**71 guards for ~161s of CPU** before vite starts, and the shape of that number matters more than
the total when deciding where a new guard belongs.
- **THE COUNT IS STALE — 81 GUARDS TODAY, NOT 71 — AND THE TOOL THAT REFRESHES IT HAD BEEN BROKEN
  BY #1546, WHICH IS WHY NOBODY NOTICED.** That change moved the `&&` chain to `build:guards` so
  the concurrent runner could read it, leaving `build` as `node scripts/run-build-guards.mjs &&
  vite build`. `measure-build-gate-cost.mjs` parsed `pkg.scripts.build`, so it found **one** guard
  and **failed closed on every run** — correct behaviour, and invisible, because nothing runs
  `scripts/oneoff/`. `check:guard-wiring` was taught to read both keys in the same PR; the
  measurer was not. It reads both now. *A verification nobody runs is not a verification* — here
  the un-run thing was the instrument that keeps a documented number true.
- **DO NOT QUOTE A TOTAL TAKEN ON A LOADED BOX, and there is now direct evidence of the factor.**
  A run at load ~110 reported **320s across 81 guards**, which is not comparable to the 161s above:
  `check:offline-claims` measures **3.7s CPU at load 3.8** and **12.06s** in that same run, on
  identical code — about **3x inflation from contention alone**. CPU time is more load-robust than
  wall clock, which is why this script reports it, but it is not load-*proof*: the same work costs
  more cycles when the caches are being thrashed. **The RANKING survives a loaded run; the TOTAL
  does not.** Re-measure on a genuinely quiet box before writing a new figure here.
- **The top of the list is FLAT, and that is the finding.** The 14 most expensive guards all sit
  between 6.5s and 10.4s — not because they do proportionally more work, but because each pays the
  same fixed cost: a node start (~0.8s) plus a Babel parse of the app (**2.10s** for all three
  files, 2.0 MB of JSX). Those 14 are ~104s, **65% of the chain**, and at least **41s of it is
  per-process overhead** that one shared runner would pay once.
- **That is a real prize and it is NOT free to collect.** Merging 14 guards into one process means
  merging 14 fail-closed contracts and 14 injection suites, and this file records what happens when
  a guard's traversal is refactored without re-running its cases — `check:dead-props` had three
  defects that each made it report a clean sweep. Recorded as a measured opportunity, not a task.
- **MOST OF THE WALL-CLOCK WIN WAS TAKEN WITHOUT THAT REFACTOR: the guards now run CONCURRENTLY.**
  `npm run build` calls `scripts/run-build-guards.mjs`, which reads the same `&&` chain — moved
  verbatim to `build:guards`, so there is no second list to rot — and runs it with bounded
  concurrency. **Nothing about any guard changes**: each still runs in its own process with its own
  contract, its own fail-closed paths and its own injection suite. Only the orchestration moved.
  - **Safe to parallelise, measured before it was written.** On a normal run no guard writes a
    fixed path — all six `BASELINE` writes sit behind `--update`, which the chain never passes —
    every temp file is pid- or `mkdtemp`-scoped, and none mutates cwd or `process.env`. **Re-check
    that before adding a guard that writes anything.**
  - **It reports MORE than the chain did.** `a && b && c` stops at the first failure, so a tree with
    three broken guards showed one. The runner runs them all and lists every failure — strictly more
    information for the same work.
  - **The dangerous direction is a runner that passes while a guard fails**, so it fails closed four
    ways: fewer than 20 guards parsed out of the chain, a child exiting non-zero, a child killed by
    a SIGNAL (where `code` is null and a naive check reads it as a pass), and a child that could not
    be spawned. Injection-tested 3/3 — one failing guard, TWO failing guards with both listed, and a
    gutted guard list — each judged on the message as well as the exit code.
  - `check:guard-wiring` reads **both** `build` and `build:guards`, and fails closed if the latter
    goes missing or names fewer than 20 guards. Without that, moving the chain would have made
    every guard read as running nowhere.
  - Output is printed in **chain order**, not completion order, so two runs of one tree produce the
    same log and a CI diff stays readable.
  - What this does NOT do is remove the duplicated Babel parses; those 14 guards still each parse
    the app. The shared-runner refactor above is still the way to collect that, and is still not
    free.
- **The cheap version has already been taken three times**, and is what to try first on any new
  guard: `check:waypoint-placement` went 37s → 20s by parsing each file **once** for two visitors
  instead of twice; `check:overlay-absence` was kept out of the build chain entirely (a CI job
  instead) once its ~10s proved to be almost all Babel; and `check:wp-styles` — the most expensive
  guard in the chain — had the identical double-parse and now parses **3 times instead of 6**.
  - **That was the LAST one, measured rather than assumed.** Every build-chain guard was scanned
    for a second `parse()` of the same source and `check:wp-styles` was the only genuine hit. The
    other three the scan reported are false positives of its own regex — two are `JSON.parse` of a
    baseline file and one is `Date.parse` quoted inside a comment. So there is no remaining
    free saving of this kind; what is left is the shared-runner refactor above, which is not free.
  - **Verify such a change by OUTPUT, and by the PARSE COUNT — not by the clock.** The before/after
    timing was attempted at load average 227 and read 110s against the 10.4s the same guard measures
    on a quiet box, which is useless in both directions. What is load-independent is that the
    guard's own counter goes 6 → 3 and its output is byte-identical.
- **Measure it with `scripts/oneoff/measure-build-gate-cost.mjs`, on a quiet machine.** The number
  above is CPU-ish rather than wall clock deliberately: this box routinely runs several sessions at
  once, and a wall-clock profile taken at load average ~450 was off by 4x — recorded under
  `check:waypoint-placement`, where it also blamed the wrong two suspects.
- **Not every expensive guard is wasteful.** `check:flex-scroll` costs 7.4s with no Babel parse at
  all: it resolves real JSX ancestry through `scripts/lib/jsx-ancestors.mjs`, because a fixed
  character window missed 28 of 50 panes. Cost bought coverage there. Read what a guard is doing
  before treating its position in this list as a defect.
- **`check:drift`** asks whether the live site is actually serving the current tip
  of `main`, and runs on a schedule (`.github/workflows/deploy-drift.yml`), not in
  the build. It exists because on 2026-08-06 production sat **8 commits behind for
  five hours** and nothing said so: `cancel-in-progress: true` had merges killing
  each other's builds (fixed in #616), and during a GitHub Actions outage nine
  merges produced **no deploy run at all**. A workflow cannot report on a run that
  never existed, so the question has to be asked from outside. Two traps it encodes:
  the newest deployment record is **not** necessarily the live one — a stale run can
  put a `failure` record on top of a healthy site, so it walks back to the most
  recent deployment whose status is actually `success`; and it holds a 45-minute
  grace window, because a commit that landed two minutes ago is lag, not drift.
  It reports rather than self-heals: a `workflow_dispatch` made with the built-in
  `GITHUB_TOKEN` does not start a new run, so an auto-redeploy step would look like
  it worked and do nothing. The fix is `gh workflow run deploy.yml --ref main`.
  - **THE GRACE CLOCK WAS TIED TO THE WRONG COMMIT, AND THAT MADE THIS GUARD STRUCTURALLY
    UNABLE TO REPORT THE THING IT EXISTS FOR.** It excused any gap where the **newest** commit
    on main was younger than the grace — and in a repo where several sessions merge every few
    minutes, there is ALWAYS a commit younger than 45 minutes, so **the grace never expired**.
    Measured 2026-09-02: production sat **17 commits and ~80 minutes behind** while this printed
    *"ok — a deploy is probably still in flight"* on every run. Same shape as
    `check:field-renders` reporting `NO DATA` during an outage: a green that is a statement
    about the guard rather than about production.
  - The clock is now **how long the OLDEST unpublished commit has waited**, from
    `compare/<published>...<main>`, whose `commits` are oldest-first. That number is unaffected
    by later merges, so a busy repo can no longer excuse itself, and the run also prints **how
    many commits behind** production is — which the old output never said.
  - **It fails SOFT, not closed, if the comparison cannot be made**, and that is deliberate: the
    answer is still *"production is behind"*, and refusing to report that would be worse than
    reporting it on the weaker clock. The output names which clock it used.
  - **WHAT WAS STARVING THE DEPLOYS is now cause 1 in the failure message**, because it is the
    one that actually happened and it is invisible from the run list: `deploy.yml` gates every
    step on the SHA still being the tip of main (`tip_early`/`tip_final`), so a merge landing
    during the ~1 minute build makes the **deploy job SKIP while the run still reports
    `success`**. Over 25 consecutive runs: **10 skipped, 10 cancelled while queued**, and the
    last run that actually published was 5 runs earlier. **Read the JOB, never the run** —
    `gh run view <id> --json jobs --jq '.jobs[] | "\(.name) \(.conclusion)"'`.
  - It resolved itself when the merge rate dropped and one build finished before the next merge,
    which is exactly why nobody notices it: the failure is intermittent and load-driven.
  - `SIMULATE_PUBLISHED=<sha>` is the injection hook, and it exists because the healthy state of
    this guard is *"in sync"* — which is also what a broken clock prints, so the stale path
    cannot be exercised without pretending production is behind. Verified against the REAL stall
    (`published=700f125a`): **19 commits behind, oldest unpublished waited 284 min**. The A/B
    that proves the fix is `GRACE_MINUTES=240` — the old clock (newest commit, 191 min) would
    have **passed**, the new clock (285 min) **fails** — with `GRACE_MINUTES=400` passing, so
    the guard is not simply always red.
- **`check:ci-cancel`** asks whether a guard running on `main` can be **cancelled by the next
  merge**. It exists because the comment that promised it could not be was wrong, and stayed
  believed until somebody measured a run. `render-guards.yml` and `zero-state.yml` both said
  *"Superseded PR runs are cancellable; a main run is not"* above
  `cancel-in-progress: ${{ github.event_name == 'pull_request' }}` — the flag is right and
  the claim is false. **`cancel-in-progress: false` only protects a run that is already IN
  PROGRESS; GitHub cancels a still-PENDING run unconditionally when a newer run joins its
  concurrency group, and no flag disables that.** Static, so it sits in `npm run build`.
  - Measured on run `31644233526` (event `push`, sha `7fb4e65`): `18e6265`'s run sat pending
    for **15 minutes** (created 21:33:48, started 21:48:44), `7fb4e65`'s was created 21:48:58
    and correctly went pending *behind* it, then `9d441d3`'s was created 21:50:48 and
    `7fb4e65`'s was **cancelled two seconds later**. A cancelled run reports **no failure**,
    so **#835's merge read as checked by a guard that never ran on it** — precisely the
    outcome #616's note said was impossible here.
  - **The fix is structural, not a stricter flag**: group by `github.sha` on a push
    (`github.head_ref || github.sha`) so main runs never share a group and so never queue
    behind one another. Sharing one group across main pushes is what *built* the queue that
    made a run cancellable. The cost is that main pushes now run in parallel — the right
    trade, since a skipped check is worth less than a runner minute.
  - **`deploy.yml` is the one exemption, and it is checked rather than trusted.** A superseded
    *deploy* is harmless (deploying a newer tip includes the older commits) and `check:drift`
    asks from outside whether the live site serves the current tip. A superseded *check* is
    different: nothing ever asks that question again. The exemption is keyed to
    `group: pages`, so if that group changes the run **fails as stale bookkeeping** — the same
    standard as `NEEDS_EXTRA_STATE`.
  - It also pins the **#795** invariant it depends on: both browser guards must still walk
    main, on a push to main OR a `schedule:` cron. Since #3289 (owner, 2026-11-13) both walk
    main every 4 hours instead of on every merge: per-merge walks were 16 jobs that gated
    nothing and kept PR builds and the deploy waiting 25–40 min for a runner. A workflow with
    neither trigger would otherwise drop out of the scan silently, which is the invisible-coverage-hole shape `check:overlay-discovery`
    exists for. And it **fails closed** — finding no push-triggered workflow is reported as a
    broken scan, never as safe CI.
  - **The walk workflows SKIP a PR or merge that touches only files no walk reads**
    (`paths-ignore` in `render-guards.yml` and `zero-state.yml`, one identical list on both
    events: `audits/`, `research-data/`, `research/`, `catalog/`, `enrichment-wip/`,
    `gear-research/`, `docs/`, `*.md`, `scripts/oneoff|pipeline|enrich/`, `scripts/audit-*.mjs`).
    A skipped run is not a missing check: nothing it walks changed, and the run stays absent
    rather than pending, so it cannot be confused with the cancellation above.
    - **Why (2026-11-05):** the production DB was stalling, and the load was CI. In a 3.6 h
      `pg_stat_statements` window the signed-in boot RPCs (`my_trust_counts` 157 ms,
      `people_you_may_know` 91 ms, …) each ran ~1,760 times, all from walks; render-guards had
      5–13 runs in flight most of 2026-11-04 (16 jobs each). About a third of that day's PRs
      were data/audit/doc-only.
    - **Queueing runs does NOT reduce the load**, which is why this skips rather than queues:
      GitHub Free already caps the account at 20 concurrent jobs, so a run-level queue only
      reorders the same ~20 browser jobs, and a shared concurrency group would CANCEL pending
      runs (above).
    - **Verified when added:** no walk script, nor anything under `scripts/lib/` it imports,
      reads those paths or any `.md`; app code names them only in comments. **A walk that starts
      reading one of them must take it off the list.** Data written to the DB by those PRs'
      scripts was never tested by the PR's walk anyway (it lands out of band).
  - **TWO MORE WAYS A RUN GOES MISSING WITHOUT REPORTING A FAILURE, both met on #1229 and both
    the same shape as the cancellation above: `gh pr checks` can only report on runs that
    EXIST.** Neither is a flake to re-run past — each needs a different action.
    - **A PR opened while CONFLICTING gets NO checks at all**, because GitHub cannot build the
      merge ref, and resolving the conflict later does **not** retroactively trigger them —
      only a fresh `synchronize` (a push) does. `gh pr checks` prints *"no checks reported"*
      and **exits 0**, which a waiter loop reads as "nothing pending, therefore done". Wait for
      checks to **appear** before waiting for them to finish, and treat none-ever-appearing as
      its own failure.
    - **A `startup_failure` run has ZERO jobs, so it contributes zero checks** — the PR showed
      **4 passing of the 15 every other PR gets**, with nothing red. `Render guards` had failed
      to start; the workflow file was byte-identical to main's and parsed with all six jobs, so
      it was transient rather than a bad file on the branch. It **cannot be re-run**
      (`This workflow run cannot be retried`), so it also needs a new push.
    - The tell in both cases is the **count**, never the colour. Compare the number of checks
      against a sibling PR before reading green as green, and `gh run list --branch <b>` to see
      whether a workflow ran **at all** — a run that never existed is invisible from the PR.
  - **Comments are stripped before anything is matched**, and that is load-bearing here: both
    workflows now explain this rule in prose that *names* `github.sha` and `github.ref`, so a
    scan that read comments would pass on the strength of an explanation. Same trap
    `check:schema-drift` records from the other side, where prose naming a column failed the
    build.
  - Injection-tested 6/6, listed at the bottom of the script. Case 6 must **pass**: a comment
    mentioning the forbidden `group: ${{ github.ref }}` is documentation, not a regression.
**When is a screen finished rendering?** Every browser guard has to answer that before it
reads the DOM, and `scripts/lib/render-settle.mjs` is the single answer they share
(`check:ui`, `check:zero`, `check:signed-in`). It settles on the text having **stopped
changing** — `stable` consecutive identical samples, with digits masked so the ASPECT & SUN
clock and a `CountUp` do not prevent settling — rather than on spotting a spinner.
  - The three guards previously each decided this by hand, and two decided it wrong. They
    polled for the literal strings `Loading climbs` and `Loading…`, which are **2 of the 13
    user-visible spinners in the app** — `Loading dashboard…`, `Loading forecast…`,
    `Loading topo photos…` and eight more were invisible to them. Worse, nothing waited at
    all for a screen that was merely *slow* rather than spinning.
  - That was not theoretical. `check:signed-in` read the Inbox as **`No friend chats yet` on
    an account that has a friend**, intermittently — measured at 48/117/48/117 chars over
    four runs, passing every time. A guard whose whole purpose is real data under a uuid was
    sometimes asserting against the empty state, and the `undefined`/`NaN` scan is only as
    good as the completeness of the text it scans. Now 48 four runs out of four.
    - **48 is the healthy number and 117 is the broken one** — the counts run backwards from
      the intuition, so check which is which before re-investigating. Populated is
      `← Back / Messages / Friends / Crews / START A CHAT / Robin`, just a name. The EMPTY
      state is longer because it carries explanatory copy: `No friend chats yet` plus
      "Message a partner from their profile and your chats will live here." Read
      `--dump`'s text, never the char count, when deciding whether a screen has data.
  - **Deciding from motion, not vocabulary, is the point.** Widening the regex to every "…"
    verb is wrong: `Analyzing…` is a *terminal* crew-readiness state, and `Working…` and
    `Downloading…` are button labels gated on `busy` — a guard waiting for those to clear
    would burn its timeout on a finished screen. `SPINNER_RE` survives only to label a short
    screen "still fetching" rather than "blank", where a miss costs a clear message, not a
    verdict.
  - `spinnerCoverage()` is deliberately modest about what it proves: it **cannot** prove
    coverage of a future spinner worded `Fetching photos…` (it searches for `Loading`, so
    testing those hits against a `Loading` pattern would be circular). It proves `SPINNER_RE`
    has not been *narrowed* until it matches nothing, and that the scan read some files at
    all. Injection-tested: narrowing it to `/\bLoading\b\s/` fails `check:ui` naming
    `"Loading…"`.
**Did the guard actually read the app?** Every static guard has to answer that before it
prints `ok`, and until 2026-08-09 none of them asked. `scripts/lib/guard-sources.mjs` is the
shared answer, used by the nine guards that scan source: `appSources()` for the ones that
name their inputs, `assertCovered()` for the ones that walk the tree.
  - **#547 is the case on record**, and the point is that its *fix* preserved the failure.
    The three-way split (#497/#508) moved most of the app into `ClimbMatchCore.jsx` and
    `RouteDetail.jsx` while `check:refs`/`check:hooks` still named only the entry files, so
    for a week the guard that exists to stop production blank screens read **24% of the app**.
    The repair added the names and then filtered the list with
    `.filter(f => fs.existsSync(...))` — so a renamed file still did not fail the guard, it
    dropped out of the list and the run went green on what was left. A missing required
    source is now **fatal**, never a quietly shorter list.
  - Walking the tree is the safer design and every newer guard does it, but it fails open in
    the other direction: a `SKIP` list that grows, a moved root, or an extension filter that
    stops matching yields `[]`, and every "no findings" check then passes **vacuously**.
  - `check:writes` had a second, closer instance. Its write vocabulary is derived at runtime
    from `export async function <name>` in `lib/db.js` — good design, because a new write is
    covered without editing the guard — but every check begins "is this a known write?", so an
    **empty** set makes each one return early. Measured, not argued: with the vocabulary
    emptied it printed `ok — no write failure is swallowed` and exited **0**. Only a style
    change in `db.js` (to `export const x = async () =>`) is needed to cause that.
  - Same family as the retired `check:dead-flag-gates` printing **ok** having loaded no files, and
    `check:overlay-scroll`'s anchor-lost case exiting 0 having verified nothing: a guard you
    believe you have and do not.
  - Injection-tested: adding a bogus name to `REQUIRED` fails **all nine** guards, each naming
    the missing file and its own file count; breaking the `db.js` vocabulary regex fails
    `check:writes`. The file counts differ legitimately (15 for the `.jsx`-only walkers, 65 for
    `check:zindex`) because the guards have different `SKIP` sets — do not "normalise" them.
  - **Components live in TWO folders since 2026-10-15** — `lib/` (the 2026-09 lazy-load moves) and
    `src/components/` (the single-job TypeScript extractions, `docs/refactor-progress.md`) — and
    the #547 shape was one directory away from recurring: **11 guards enumerated `lib/` by hand**
    and **19 filtered on `.jsx`**, so a `.tsx` in the new folder was invisible to all of them, and
    **44 parsed with Babel `plugins:["jsx"]`**, which THROWS on a `.tsx` (loud, at least). Now one
    list, `componentFiles(root, { js })`, feeds `appSources()` and every hand-rolled walker, every
    parse carries the `typescript` plugin, and `MOVED` is keyed by parent file so a component
    extracted from `ClimbMatch.jsx` or `RouteDetail.jsx` is stitched back like one from core
    (`readParentSource()`; `readCoreSource()`/`MOVED_FROM_CORE` kept as aliases for 21 importers).
    Measured before the plugin went in: parsing every existing `.js/.jsx` with and without
    `typescript` gives **identical ASTs** apart from `importKind`/`exportKind: "value"` on
    import/export nodes, which no guard reads. `check:refs` skips identifiers in TS *type*
    positions (`Record<K,V>`, `: Props`) — erased before anything runs — but not inside `x as T`,
    which wraps a value.
  - **The data layer is `lib/db-*.js` since 2026-11-25; `lib/db.js` only re-exports it.** The 8,000-line
    file was cut into 18 domain files (`scripts/oneoff/split-db-by-domain.mjs`, maintainability audit). The
    files are FLAT in `lib/`, on purpose: `componentFiles()` and every hand-rolled `lib/` walker read `lib/`
    without recursing, so a `lib/db/` subfolder would have been invisible to all of them. A guard that wants the
    data layer as ONE text reads `readDbSource(root)` (guard-sources): every domain file in the barrel's
    order, imports merged so it parses as one module, a `// ── lib/db-<domain>.js ──` line where each begins
    (a line number it reports is in that joined text — search for the marker). `readAppFile("lib/db.js")`
    returns the same. 17 guards read it that way; per-file walkers (`check:read-failures`,
    `check:write-readers`, `check:area-name-embed`) now see each domain file and name it, and fail closed
    if fewer than 10 `lib/db-*.js` are discovered. Traps met doing it: a declaration another domain needs
    gained `export`, so `export async function fetchArea` began matching `fetchAreaPath` first in
    `check:offline-claims` (fixed with `\b` — any guard keyed on a name PREFIX has the same hazard);
    injection suites that edit `lib/db.js` were repointed at the domain file their anchor lives in
    (`node scripts/oneoff/_whereanchor.mjs`), including the two that snapshot a fixed file map; and
    `check:field-outline` follows 31 fewer references — non-style identifiers (`networkFn`,
    IndexedDB calls) it had wandered into through `lib/db.js`'s imports — with its 400 text fields
    unchanged. `measure:guard-reach` before/after: no guard that passed fails, no count fell to zero.
  - **A parent that still USES what it extracted imports it back** (`DiscBadge`, PR3: core's own
    `DiscBadges` renders it). Stitched verbatim, that import line plus the moved body is a duplicate
    declaration and Babel refuses the WHOLE stitched file — every text guard on core would have gone
    red at once, not blind. `readParentSource()` drops the parent's own import of each moved file
    before appending it; the stitch probe (one def, zero leftover imports, parses) is the check.
- **`check:types`** runs `tsc --noEmit` over `tsconfig.json` (strict, `allowJs` so a component can
  import the three JS app files with inferred types). It exists because **Vite compiles `.tsx`
  with esbuild, which strips types and checks nothing**, so without it a type error ships. It is a
  `node scripts/check-types.mjs` entry, not a bare `tsc`, because `run-build-guards.mjs` parses the
  chain for exactly that shape and would silently skip anything else. Fails closed on zero
  TypeScript files under `src/` (a layout move, not a pass). ~7 s CPU: `tsc` follows the imports
  into the 2.3 MB of JSX; the wall time on a loaded box is much longer and is not a defect.
  - **Trap, met on the first component:** a JS function's destructured parameter
    (`const Pill=({label,color,bg,sm,icon})=>`) is inferred as an object with every property
    REQUIRED, so a `.tsx` that omits `icon` fails TS2741. Type the seam on the JS side with a
    JSDoc `@param {{label?: …}}` — one line, no runtime change, and every later component
    benefits — rather than casting in the component.
  - `npm run type-check` is the same script under the name the owner asked for (2026-10-15), and
    `tsconfig.json` gained `noUnusedParameters` then (src/ was already clean under it).
- **`lint`** (`scripts/check-lint.mjs`, config `eslint.config.js`, added 2026-10-15 on the owner's
  request) runs ESLint with `--max-warnings 0` over the app — the root `.jsx`, `lib/`, `main.jsx`
  and `src/` (134 files; `scripts/`, `supabase/` and the data folders are ignored). The rules are
  the three the owner named and nothing else: unused variables, `any` (`src/` also gets
  typescript-eslint `strict`), and `react-hooks/rules-of-hooks` + `exhaustive-deps`, all errors.
  `react/jsx-uses-vars` is on only so a component used solely in JSX does not read as unused —
  without it the first count was 643 unused variables, 386 of them false.
  - **It must ignore the guards' scratch files** (2026-10-16): `npm run build` runs every guard concurrently, and ESLint
    scanning `.` died with `ENOENT: scandir .cm-apsec-…` when `check:approach-section` removed its scratch directory
    mid-scan — two deploys in a row failed on it (c50e07f8, 6f000593), neither of which touched lint. `.cm-*/**`,
    `.wpplace-*/**`, `.core-entry-*.jsx` and `.trusttierprobe-*.mjs` are now in the config's `ignores`. A guard that
    adds a new scratch name in the checkout root has to add it there too, or the race comes back.
  - **Legacy findings are a ratchet.** On the day it landed, 257 unused variables and 148
    incomplete hook dependency arrays already sat in 24 files (mostly the three big JSX files).
    Fixing the dependency arrays in `App` is a behaviour change per effect (a missing dep added to
    an effect that sets state can loop), so they were recorded with `eslint --suppress-all` into
    `eslint-suppressions.json` (per file, per rule, a COUNT) rather than swept. A new finding
    pushes its file over the count and fails. Fixing an old one also fails ("unused
    suppressions") until `npx eslint . --prune-suppressions` shrinks the file, so the baseline can
    only go down. Never re-run `--suppress-all` to make a new finding go away.
  - **The baseline is GONE (2026-10-28).** All 385 held findings (248 unused variables, 137
    dependency arrays) were fixed file by file and `eslint-suppressions.json` was deleted; lint now
    FAILS if that file exists, because ESLint reads it automatically and a `--suppress-all` would
    hide any new finding behind it. How the dependency arrays were settled: a missing dep was ADDED
    only when stable (setters, refs, module constants) or extracted when the array held an
    expression (`hasPick`/`pickP` in `lib/mapKit.jsx`, `meId`/`meVisible` in `lib/presence.js`,
    `selAreaId` in `App`); `x || []` became a module `NO_ITEMS`/`NO_ROWS` so the identity is stable;
    every other omission (an effect keyed on an id or a signature like `ck`/`grid.key`, an
    unmemoized parent callback, a Leaflet map built once) KEPT its array and carries a per-line
    `eslint-disable-line react-hooks/exhaustive-deps -- <why>`, so no effect fires at a new time.
    Dead code removed with it, kept here so nobody hunts for it: `toggleDisc`/`reconcileDisc` in
    `App` (the old Climbs discipline chips; filters live in `DbAreaBrowser` now), CrewCard's
    `addable`/`goodPeriod` (unused since the first upload), RouteDetail's `rappelLabel`/
    `rappelCount`/`VerifyBadge` (no callers).
  - **Every disable names its rule and a reason** (2026-10-28): a directive without a rule, or
    without ` -- <why>`, fails lint. A bare `// eslint-disable-line` silences EVERY rule on its line —
    one sat in `lib/MyPartnerAreas.jsx`. Injection-tested: a bare directive and a rule-without-reason
    each failed; `/* … -- reason */` and `// … -- reason` passed; an empty `{}` suppressions file failed.
  - Fails closed on fewer than 40 files linted (an ignore edit that hides the app) and on an
    eslint run that produced no JSON report. Injection-tested on landing: an unused `const` in
    `lib/presence.js`, an effect reading `tab` with `[]` deps in `ClimbMatch.jsx`, and `: any` in a
    new `.tsx` each failed it.
  - Two pre-existing findings were FIXED, not suppressed: `CountUp`'s effect now lists the
    primitives it reads (`[clean, target, dur]`, not `[value]` — same runs, since both derive from
    the value), and `Lbl`'s emoji regex had ZWJ/VS16 inside a character class
    (`no-misleading-character-class`), rewritten as an alternation; 14,801 string literals from
    the app split identically under the old and new pattern.
- **`measure:guard-reach`** is the blindness detector the 2026-09 moves recorded and nobody had
  built: run every build guard, record its exit code and **every integer it printed**, then run
  again after a move with `--compare` and fail on a guard that passed before and fails now, prints
  fewer numbers, or has a count that fell to **zero**. A changed count is listed, not failed — a
  move legitimately shifts a file count by one. Hand-run around every extraction
  (`docs/refactor-progress.md` step 2 and 4), never in the chain: it IS the chain, run twice.
  Its first use, the `RiskBadge` extraction, is the measurement that this entry's claims rest on:
  110 guards, 25 with changed counts — every one the new `.tsx` being SEEN (a file count up by one in
  ten guards, the chain and the doc citations up by the new scripts) — and no drop.
  - **Its first run also produced two false positives and the fix is in the tool:** `check:return-leg`
    and `check:pitch-discount` "lost" 60 numbers each. Both blocks were Node's own
    `(node:85793) ExperimentalWarning` text plus stack frames — pids and line numbers that appear or
    not with the box's load — printed in the baseline and not after, while the guards' own counts were
    identical to the last digit. Those lines are stripped before counting now. The lesson generalises:
    **a count taken from a guard's output must come from what the guard SAID, not from what the
    runtime said around it.** And run it without piping through `tail`: the pipe hides the exit code.

**Can the database even answer, before a guard spends half an hour finding out?**
`scripts/lib/db-preflight.mjs` asks once, up front, and is used by `check:ui`, `check:zero`
and `check:overflow` (#865). `check:field-renders` answers the same question its own way,
per column.
  - **The failure it exists for.** When Supabase went unreachable on 2026-08-13,
    `check:overflow` was **cancelled at its 25-minute job wall** having walked 6 tabs, 6 route
    sub-tabs and **29 of 53 overlays** — producing no diagnosis at all. A cancelled job, no
    failure message, and no way for the next author to tell an outage from their own
    regression. It was never *stuck*: these guards decide a screen is done by waiting for its
    text to stop changing (`render-settle.mjs`), and with no data arriving **nothing ever
    settles**, so every screen burns its full 45s timeout. 53 overlays at 45s is ~40 minutes
    on its own — fifty futile waits at full price.
  - Measured, before → after: `check:overflow` 25m16s cancelled → **31s**; `check:ui` 6m6s →
    **38s**; `check:zero` 6m34s → **40s**, all naming the database.
  - **Wired into three guards, NOT all of them, and the restraint is the point.**
    `check:overlay-scroll` (2m59s) and `check:a11y-badges` (6m35s) both **passed** during the
    same total outage: their verdicts are about layout and announced names and do not need
    catalog data on screen. A preflight there would convert honest passes into false failures.
    Only a guard whose assertions need the data gets one — `check:ui` opens a DB route **by
    name**, and `check:zero` asserts no screen is still loading.
  - **What each of those printed instead, which is why the message matters.** `check:ui` said
    `could not choose a country — "United States" was not among the options`, which reads as a
    broken area picker. `check:zero` said `2 problem(s) a brand-new account would see: still
    showing a loading state after 45s` — the symptom honest, the attribution not: no
    brand-new account would see that, the database was down.
  - Three exemptions, each deliberate: `--selftest-only` on `check:overflow` needs no data and
    the detector must stay provable while the DB is down; `--url` on `check:ui`, because local
    env describes the server that script **spawns** and says nothing about an app served
    elsewhere; and **no DB configured returns "skipped", not a failure**, so seed-mode runs in
    a fresh clone or a worktree with no dotfiles keep working.
  - **The tolerance was wrong first, and CI proved it within the hour.** At 10s × 2 it
    **false-aborted** the moment the project came back — `check:overflow` gave up at 37s while
    `check:zero`, same commit and minutes apart, got its answer and passed. That is the one
    outcome this must never produce, since the whole job is telling dead from slow, and people
    would learn to re-run it blindly. Measured immediately after recovery:
    `db preflight: ok (7913ms)`. Warm is 554ms and cold 2.7s, so the typical case was never
    the problem — a project that has just come back has empty caches. Now **3 attempts at 20s
    with backoff**, ~65s worst case before abandoning. The asymmetry is the reasoning: being
    slow to declare an outage costs a minute, declaring one wrongly costs a red job somebody
    has to investigate.
  - It fails **closed**, and it claims nothing about rendering — only "could the data have
    arrived at all".
**Is the box quiet enough for a browser result to MEAN anything?** `scripts/lib/quiet-box.mjs`
asks before a probe spends anything, and it is the fourth precondition in this family — after
"when is a screen finished", "did the guard read the app" and "can the database answer".
  - **THE RULE EXISTED IN PROSE IN FOUR PLACES AND NOTHING ASKED THE MACHINE.** `check:outage`
    records its `ranks` case reporting **MISSED at load ~450 and CAUGHT at ~260 on the same
    commit**; `check:waypoint-placement` records a profile at ~450 being **off by 4x** *and
    blaming the wrong two suspects*; `check:wp-styles`' cost was quoted at 2m29s against a real
    37s; and memory carries *"browser/build failures = the box is oversubscribed"*. Every one is
    a sentence somebody has to remember, which is the argument this file makes for a script over
    a comment everywhere else.
  - **BOTH DIRECTIONS ARE UNSAFE, which is why it REFUSES rather than warning.** A probe that
    MISSES on a loaded box reads as a live defect and sends somebody to edit correct code. One
    that PASSES can be **vacuous** — `probe-overlay-width-cap` already records that *"a skipped
    overlay is indistinguishable from a passing one"* when nothing settles. A loaded run is
    worthless both ways, so the honest output is no verdict at all.
  - **THE THRESHOLDS COME FROM THIS FILE'S OWN RECORDED RUNS, NOT FROM A BAD NIGHT.** This box has
    **4 cores**, so load-per-core is the meaningful figure: the runs CLAUDE.md calls quiet are load
    **3.8 and 4.7 (~1x)**, and the ones it says invalidated a result are **110, 227, 250, 450 —
    27x, 57x, 62x, 112x**. There is a wide empty band between them. It is quiet at **≤2x**, stamps
    the output between 2x and 6x, and refuses above **6x** — an order of magnitude below the
    cheapest recorded bad run, so it cannot fire on a borderline-fine machine.
  - **SCOPED TO HAND-RUN PROBES, AND CI-NEUTRAL BY CONSTRUCTION.** No workflow executes anything
    under `scripts/oneoff/` — both mentions in `.github/workflows/` are comments — and
    `package.json` names no probe. **Do NOT wire this into a `check:` guard**: a CI runner is small
    and legitimately busy, and a guard that declines to run is a guard you do not have.
  - **WIRED INTO EVERY BROWSER PROBE, AND IT WAS 10 OF 56 FOR TWO WEEKS.** The original scoping was
    *"the ones this file points at as the proof of a claim"* — which is the wrong axis for the
    failure this prevents. A stale verdict does not hurt because CLAUDE.md quotes it; it hurts
    because a session months later runs a probe **by hand** while investigating a surface, reads a
    MISS, and goes off to edit correct code. Whether that probe is cited has nothing to do with it.
    Found by trying to run the sweep: **46 of the 56 then on disk** would have produced a verdict
    at **14.6x**. Quote the guard's own line, not this one — it printed **57** within the hour,
    because another session landed one while this sat in CI (already wired, which is the
    convention holding; the gate is for the one that is not).
    The import goes first (ESM imports hoist, so their order cannot matter) and the
    CALL after the leading contiguous import block — never after *"the last import line"*, which is
    the trap `check:script-roots` records, where a probe's `ENTRY` template literal carries import
    lines far below the real ones. Verified per file: parses, exactly one call, and the call
    precedes `chromium.launch`.
  - **`check:quiet-box-wiring` is what stops that rotting**, and it is a gate rather than a note
    for the reason this file gives everywhere else: the wiring is one call site per probe and one sentence of
    reasoning, and a missing one is **invisible** — the probe runs, prints a verdict, and the
    verdict is wrong in a way that reads exactly like a finding. It does **not** contradict the
    *"do NOT wire this into a `check:` guard"* rule above: that forbids a guard **evaluating the
    load**, and this one only asks whether the CALL IS PRESENT. It never declines anything, and no
    workflow can reach the refusal because none executes `scripts/oneoff/`.
    - Discovery is **behavioural** — a probe that launches a browser, never one whose NAME suggests
      it — the rule `check:overlay-discovery` already pays for.
    - **The sharpest assertion is the one nothing else could make**: the refusal message NAMES a
      probe, and a copy-paste from a sibling makes it name the wrong one. That is silent — the
      guard still refuses, and the message sends the next reader to a file they are not running.
    - **ORDER, not merely presence.** The whole point is to spend nothing on an unbelievable run,
      so a call placed below `chromium.launch` still refuses — after paying for Chrome, and on
      several of these a dev server and an esbuild bundle too.
    - Full-line comments are **masked before counting**, because this guard's own failure message
      prescribes `assertQuietBox("probe-x.mjs");` and a probe quoting that repair in its header
      would read as calling it twice — a guard failing on its own documentation, the trap
      `check:ci-cancel` records. Full-line **only**: these probes are full of `https://localhost`,
      and a mid-line strip is how the offsets-preserving blanker once ate 21% of a file. The
      residual (a call quoted in a TRAILING same-line comment) is stated in the source.
    - Fails **closed** four ways, each of which otherwise prints the same clean line as a clean
      tree: `scripts/lib/quiet-box.mjs` missing, that module no longer exporting `assertQuietBox`
      (with which every probe's import is dead while every call still parses), an unreadable
      directory, and fewer than 40 browser probes discovered.
    - Injection-tested **7/7** (`scripts/oneoff/inject-quiet-box-wiring-cases.mjs`), each case
      proving its edit landed **by checksum**, restoring the file byte-identically, and judged on
      the guard's **own FAIL lines** — never the word *"FAIL"*, which this guard's prose contains.
      The harness refuses any expectation that already appears in the healthy run. Case 1 is the
      real historical state of 46 files. **Two must stay SILENT**, and the comment one is proven
      load-bearing by A/B: with the mask neutered **exactly that case flips** and the other six are
      unmoved.
    - **`check:injection-anchors` READS 6 OF THE 7, and that was checked rather than assumed** —
      A/B by removing the suite: 97 → 96 suites, 650 → 644 cases. The seventh (`call-after-launch`)
      moves a line rather than replacing one, so it declares no anchor that guard can resolve. It
      is not unwatched: its edit returns the source **unchanged** if its string rots, and the
      harness reports that as `HARNESS BUG — the edit changed nothing` and exits 1. Worth stating
      because *a suite's own SHAPE decides whether its anchors are checked at all*, and this file
      already records a suite whose four anchors were silently UNPARSED while it printed 8/8.
  - **`--anyway` (or `QUIET_BOX=0`) runs regardless and STAMPS the output** *"NOT EVIDENCE"*, so a
    forced run cannot be read back later as a clean result. An override that left no trace would
    just move the defect into the transcript.
  - **`box` is a TEST SEAM** — the `--fixture`/`--known` idiom — because two of the three branches
    could otherwise only be exercised on a quiet machine, which is exactly the machine this repo
    does not reliably have. All five branches are proven: quiet, degraded-stamp, unknown-load
    (fail-OPEN, since a platform that cannot report load must not block everybody), forced, and the
    real refusal.
  - **WHAT IT DOES NOT DO**: it says nothing about whether a probe is correct, only whether this
    machine can produce a believable answer. And **the whole browser corpus remains UN-SWEPT** — #1678
    swept the 100 static one-offs and #1695 the 210 DB-reading ones, and neither could reach a
    browser probe. Attempted again 2026-09-23 at **14.6x oversubscribed** and refused, which is the
    guard working rather than a setback: the two previous sweeps each found probes that were red
    and **not one was an app defect**, so a sweep run at this load would produce exactly that
    reading list with no way to tell it from a real one. *Sweep them from a quiet box; the refusal
    is what stops that run being wasted.*
  - **THE RUNNER FOR THAT SWEEP IS `scripts/oneoff/run-browser-probe-sweep.mjs`**, so the next
    quiet box does not start from nothing. It exists as a script rather than a shell one-liner for
    three measured reasons: it **DERIVES** its list behaviourally (the first attempt carried a hand
    list that was wrong in both directions — 7 entries launching no browser, and stale the day
    probe #57 lands); it **refuses the box itself**, because a sweep is where a loaded run does the
    most damage, arriving as one unbelievable verdict per probe formatted as a reading list; and macOS has
    **no `timeout(1)`**, which made the first static sweep return exit 127 for all 77 — a uniform,
    plausible, catastrophic-looking result that measured nothing, so each probe gets its own
    watchdog. `--dir` is a test seam: all **five** verdict branches (PASS/FAIL/TIMEOUT/BROKEN/
    REFUSED) are proven against a fixture of one-line probes, which is the only way to exercise
    them without making the very run this refuses.
    - **ITS FIRST REAL RUN DEFEATED ITSELF, AND THE RUNNER REPORTED THE WRECKAGE AS FINDINGS.**
      A sweep of browser probes **IS** the load: each spawns a dev server and a Chrome, so the box
      went from **1.0x at probe 1 to 8.6x by probe 16**, after which every probe hit its own
      refusal. The runner classified by **exit code**, and `assertQuietBox` exits 1 — so **42 of
      the 45 "FAIL"s were refusals**, i.e. precisely the reading list of non-findings this whole
      mechanism exists to prevent, manufactured by the tool built to collect it. *A refusal is the
      ABSENCE of a result, never a result* — and an exit code cannot tell the two apart.
    - Fixed two ways, both needed. The runner **waits for the box to come back under `QUIET_X`
      before each probe**, so a sweep paces itself instead of eating its own threshold; and a
      refusal is now its own verdict, **retried** rather than recorded, with the summary saying
      outright that any survivor is not a finding.
    - **The honest yield of that first partial run: 12 pass, 3 real failures, 42 refusals.** One of
      the three is a setup fact rather than a finding — **7 browser probes expect a dev server on
      `localhost:5199` and NOT ONE of them starts it**, so they die on `ERR_CONNECTION_REFUSED`
      unless something else is already serving. Start one before sweeping; the other 38 spawn their
      own.
    - **The two real failures are BOTH STAMPED `DEGRADED BOX`, so neither is attributable** — and
      the stamp is the mechanism working mid-sweep, since the load was already climbing when they
      ran. Recorded as read, not as diagnosed: `probe-a-real-profile-seen-by-a-real-climber` fails
      **3 of 14** assertions, all one cascade (the owner is not listed as a friend, so the row
      cannot be tapped, so no profile dialog opens) at 2.0x; `probe-dead-controls-overlays` dies on
      `page.evaluate: Execution context was destroyed, most likely because of a navigation` at
      2.4x, which is a probe-side race of exactly the kind a loaded box produces. **Re-run both
      alone on a quiet box before believing either.**
    - **AND THE SWEEP IS RESUMABLE, BECAUSE WAITING FOR A QUIET HOUR IS NOT A STRATEGY ON THIS
      BOX.** Measured 2026-09-24 with a watcher armed to fire at `QUIET_X`: it waited **52
      minutes**, fired at **1.8x**, got **ONE probe through in 78s**, and the box was back at
      **76-97x by the second** — so probes 2-6 refused through every retry and a reboot ended the
      run at 6 of 57. The windows here are a probe long, not an hour. So each run **banks** what it
      managed and the next continues; a run now costs whatever quiet it finds instead of needing a
      window this machine does not produce.
      - **A REFUSAL IS NEVER BANKED**, which is the same principle the summary already encodes:
        persisting one would convert *"we could not look"* into *"we looked"*, arriving through
        the state file instead of the tally. Only PASS/FAIL/TIMEOUT/BROKEN are results, and the
        cumulative line reports the remainder as **UNRESOLVED** rather than folding it into a
        pass rate.
      - Banked **after each probe**, not at the end — the run this was written for died to a
        reboot. A state file that will not parse is **reported and ignored**, never guessed at.
      - `--fresh` ignores the bank. All of it is proven against the `--dir` fixture: bank, resume,
        retry-a-refusal, `--fresh`, and the corrupt-state path.
    - **IT ALSO PRINTED A VERDICT IT DID NOT RECORD.** The row was built from the FIRST attempt
      while the tally used the LAST, so a probe that refused and then passed on retry printed
      `REFUSED` and counted as `PASS` — a row disagreeing with the summary it is part of, which is
      `check:count-matches-its-list`' subject arriving in a guard's own output. Latent in the run
      that exposed it, because every retry there also refused. Proven by A/B: revert the one
      variable and the fixture prints `REFUSED` above `3 pass`.
    - **THE SWEEP IS COMPLETE. 57/57, first time.** Accumulated across the short windows this box
      gives: **48 pass, 4 fail, 5 timeout, 0 unresolved.** What the timings say matters as much as
      the verdicts — median **36s**, second-slowest **226s**, and then a 6.6x gap to the five that
      hit the cap.
    - **THOSE FIVE ARE NOT BROKEN AND NOT A CAP ARTIFACT — they are declared SLOW.** Re-run at a
      **1500s** cap on a quiet box, `probe-dead-controls-overlays` and `probe-dead-controls-route`
      both ran the full 25 minutes and were **still printing progress** when killed. They click
      EVERY control on every screen from a pristine reload, so the cost is O(controls) x a settle
      each — `probe-dead-controls-route` alone prints *"Safety: 94 controls"* and there are six
      sub-tabs. Half an hour is what that probe COSTS. So the sweep skips them by default, NAMES
      each with its reason in the summary, and says outright they are neither results nor findings;
      `--include-slow` runs them. A **stale** entry fails, both directions, like every registry
      here. *A sweep that keeps timing out the same five probes is the broken thing, not the probes.*
    - **ONE "FAILURE" WAS THE PROBE CRASHING IN ITS OWN REPORTING.** `probe-live-offline-catalog`
      passed all five assertions — including *"the screen states the downloaded route count (8)
      with the network cut"* — and then died on `ReferenceError: shown is not defined` in an
      informational NOTE, exiting non-zero. Left alone it reports *"the offline catalog is broken
      on production"* about a run whose own output says it works end to end. The same class the
      quiet-box work is about, arriving in the **reporting** after the verdict was earned.
    - **ALL THREE REMAINING FAILURES ARE DIAGNOSED, AND ALL THREE WERE THE PROBE.** Re-run one at
      a time on a quiet box, every one reproduced, and every one was asserting a behaviour the app
      does not have. **Thirteen red probes across three corpus sweeps now, and still zero app
      defects** — the prior held a third time.
      - `probe-group-trust-gate` demanded **"Joined"** on a `policy:"trust"` group. Clearing a
        trust bar does not join you to one of those; it lets your REQUEST through, and the card
        says so in as many words — *"Trust 20+ · organizer confirms"* — so the correct state is
        **"Requested"**. Only `policy:"open"` joins outright, which the probe's own control two
        runs earlier proves. **ADMITTED is the concept, not JOINED**, and the failure read exactly
        like the gate blocking everyone. Its mirror was fixed in the same change: under the bar it
        asked *"not Joined"*, which a leak to **Requested** would have passed.
      - `probe-a-real-profile-seen-by-a-real-climber` looked for **"Quinn Fixture"** on the
        Friends list. The friend WAS there, as **`@quinnfixture`** — `FriendsList` renders through
        `pubName()`, which falls back to the handle unless `show_name` is set. *Identified, not
        named*, the rule `check:message-delivery` already records. The same run finds the display
        name on the CREW roster because `CrewCard` uses a bare `.name`, and that mix is the
        documented Privacy §3 limit rather than a defect — which is exactly why one screen matched
        and the other did not. The probe **already knew**: it derived the handle sixty lines lower
        for the dialog check and accepted either form there.
      - `probe-a-vouch-you-received-reaches-you` demanded a **"Peer vouches"** row. The panel has
        TWO correct states and it was asserting one: it itemises only when its factors add up to
        the headline, and otherwise WITHHOLDS the list saying *"The itemised list is hidden until
        the two agree — a breakdown that does not add up to the score above it would be worse than
        none."* That is `check:trust-breakdown`'s own contract. Each branch keeps its teeth: shown,
        the row must count the vouch; withheld, the stated local total must be **non-zero**, which
        is itself the evidence the vouch reached the model (one vouch is one point, and it reads 1).
    - **THREE PROBES IN A ROW FAILED WITHOUT CARRYING THE SCREEN**, and each cost a run to learn
      what the surface actually said. Every one now dumps it on the miss. *A miss must carry the
      screen* — the lesson the crew-roster probe already paid three runs for.
**Does anything check `main` itself?** Now, yes — and until 2026-08-10 nothing did. Every
green tick this repo collects is earned on a **pull request**, and a `pull_request` run
tests `merge(head, base)` as base stood **when that run started**. So a PR that went green
an hour ago is a statement about an hour-old main, and two PRs that are each green can
still break main between them.
  - **Not hypothetical, twice over.** #728 and #727 merged three seconds apart, both green,
    and main stopped building — every deploy blocked until #737. `check:migration-claims`
    now catches that one collision by asking about open PRs; it says nothing about the
    general case. The general case had no guard at all, because until now **no browser
    guard had ever run against main**: `render-guards.yml` and `zero-state.yml` were
    `pull_request`-only, so `check:ui`, `check:zero`, `check:overlay-scroll`,
    `check:a11y-badges`, `check:field-renders` and `check:anniversary` had literally never
    been asked about the branch that ships.
  - The **static** gates were already covered and stay as they are: `deploy.yml` runs
    `npm run build` on push to main, so a `check:refs` regression fails the deploy loudly.
    It is only the rendered-screen half that main never saw.
  - Both workflows now also trigger on `push: [main, master]`. The failure they prevent is
    not "main is broken" but **"main is broken and the next PR author gets the red"** —
    which is the shape `check:drift` exists for and the one #724 actually took.
  - **`cancel-in-progress` had to become conditional**, and this is the trap: the group
    falls back to `github.ref`, so on push every merge would land in one group and cancel
    the one before it — #616 exactly, where merges killed each other's deploys and
    production sat eight commits behind for five hours. Here it would be quieter and worse:
    a cancelled run reports **no failure**, so the merge that was never checked would read
    as checked. It is now
    `cancel-in-progress: ${{ github.event_name == 'pull_request' }}` — supersede PR runs,
    never a main run.
  - Measured before shipping, since a preventive guard should not also be a bug report: all
    six were green on `8401e05` (`check:ui` 20 screens, `check:zero`, `check:overlay-scroll`
    47 regions across 44 overlays, `check:a11y-badges` 116 controls, `check:field-renders`,
    `check:anniversary`). So this closes a hole rather than fixing a live break.
Landmark assertions in `check:ui` match whole lines, never substrings — a
substring test passes `"RACK"` on the strength of `"ROUTE TRACK"`, which is exactly
how a live section gets deleted while the check stays green.

- **`check:area-pages`** (in build, no database, no network; added 2026-12-25 with the website's
  area pages) builds a four-area catalog in a temp folder, runs the real
  `scripts/build-area-pages.mjs` over it and reads the HTML. It exists because nothing else looks at
  those pages: they are written at DEPLOY from the nightly offline state files, after every other
  guard has run, and a broken one fails no screen in the app. It fails when a described area gets no
  page; when a place with one climb and no text, or with only filler text, gets one (Google's
  scaled-content policy: a thin page is worse than none, so such places are named on the page above
  them); when a small place's climbs go missing from the page above; when a page lacks its own
  title, description, canonical address or BreadcrumbList; when filler or a source name reaches a
  page; when the sitemap and the written pages disagree; and when a missing snapshot makes the
  generator fail instead of writing nothing (the deploy step must never stop the app publishing).
  **Cannot see:** the live catalog, the page's look, or whether a search engine has indexed
  anything (that is Search Console, the owner's account). Filler is defined once, in
  `scripts/lib/area-filler.mjs`; `audits/area-pages/filler-cleanup/patterns.cjs` is the copy the
  2026-12 cleanup's CommonJS tools read.

- **`check:system-map`** (in build, no database, no network; added 2026-12-26 with the Review desk's
  System map and the agent team). Two checks in one guard, because the build's runner starts each guard
  with no arguments. **(1) Coverage.** `buildSystemMap()` (`scripts/build-system-map.mjs`) reads the app
  and fails when anything is on no part of `lib/system-map-parts.mjs`: a table in `SUPABASE_SCHEMA.sql`
  or created by a migration, a file store, a background function, a database schedule, a workflow, an
  outside host a file fetches, a NAV tab, a route tab; when a part names a thing that is gone; when a
  screen-owned file reads a table directly; when App imports from a code part no screen claims
  (`viaApp`), or a screen claims one App does not import. The owner asked that the chart "cover
  everything in the app", and a list written by hand is true for a week: this is what makes it stay
  true. **(2) The team's rules.** `scripts/system-watch.mjs --selftest` runs the manager's decisions on
  made-up inputs: what waits for the owner (`OWNER_PATHS`), when a device report is believed (two
  climbers, the live build), which part is the root of a failure, that text from a device loses its
  emails, ids and numbers, that every agent has a model and an effort, and that the Reviewer is never a
  weaker model than the agent it reads. **Fix a coverage failure** by filing the new thing under the part
  it belongs to (`npm run system:map` prints the map). **Cannot see:** whether a part's `about` text is
  still a fair description, whether a line is the RIGHT kind of dependency (an import is counted, used
  or not), and anything the team does at run time: no session is started and no database is read.
  Since 2026-12-30 it also holds the Tester's rules: every screen has a walk in
  `scripts/system-team/walks.json`, which walk is next, and `gateSelftest()`, what its browser may send to the
  live database (closed by default; a new read-only database function passes by itself, because the gate reads
  STABLE and IMMUTABLE off `SUPABASE_FUNCTIONS.sql`). It cannot see a volatile function that only reads: that
  one is held until it is named.
  **(3) The pages (added the same day).** Every part has `docs/system/<part id>.md`, read through
  `lib/mini-markdown.mjs` exactly as the desk reads it. It fails on: no page; a first line that is not the
  part's label; the eight headings missing, renamed or out of order; an empty section; under 2,500
  characters; a table, file, function, schedule, workflow or host of the part that the page never names;
  a backticked file path that does not exist. It CANNOT see whether a sentence is true, nor a detail the
  page leaves out that is not a member of the part: the team's reader and the same-pull-request rule cover
  that. Measured when added: 99 pages, about 122,000 words, 0 failures.
  **Traps met building it.** The first version committed the map as a JSON file under lib/ and failed on
  drift; every pull request that added a file would have had to regenerate it, so the map is now
  computed where it is read and nothing is stored. The build's runner drops a guard's arguments, so
  `node scripts/build-system-map.mjs --check` in the chain would have run WITHOUT `--check`, and
  `node scripts/system-watch.mjs --selftest` would have run a real pass of the manager at build time:
  hence the one wrapper script. Notes: [docs/codebase/system-map.md](../codebase/system-map.md).

## Running the guards on Windows (since 2026-11-04)

Every guard was written on a Mac. The first `npm run build` on a Windows machine failed **92 of
122** build guards before any of them checked anything, and every browser walk left its Vite server
running after it exited. Five causes, all fixed in scripts only (behaviour on macOS/Linux unchanged):

- **`new URL("..", import.meta.url).pathname` as a file path** (164 scripts) gives `/C:/Users/…`
  on Windows. `git` spawned with it as `cwd` reported `ENOENT`, which read like a missing git.
  Written now as `fileURLToPath(new URL(…))`. `check:injection-anchors` resolves suite targets from
  that spelling too, so it learned to read `fileURLToPath(…)` as the same file.
- **`spawn("npx", …)`** (150 scripts): Windows ships `npx.cmd`, and Node will not spawn a `.cmd`
  without a shell (CVE-2024-27980), which would re-split the SQL and paths the guards pass. Every
  site now spawns `NPX, [...NPX_PRE, …]` from `scripts/lib/npx.mjs`. That is plain `npx` off
  Windows. On Windows it is `node scripts/lib/npx-shim.cjs`, which loads a tool installed in this
  repo (vite, esbuild) IN ITS OWN PROCESS. That part matters: through npm's npx, `server.kill()`
  killed only the wrapper and every walk orphaned a Vite server on its port. Tools not installed
  here (the supabase CLI) fall through to npm's `npx-cli.js`.
- **`await import(path)`** of a computed absolute path (100 sites): `C:` reads as a URL scheme
  (`ERR_UNSUPPORTED_ESM_URL_SCHEME`). Now `import(fileHref(path))`, from `scripts/lib/file-href.mjs`.
- **`path.relative()` / `path.join()` output compared against `"src/components/X.tsx"` keys** (48
  sites): Windows separators are `\`. `relative()` results are now normalised to `/`. Guards that
  compare paths failed CLOSED on coverage ("the source walk covered 4 file(s) but not lib/fire.js"),
  which is how this class was found. No guard went quietly blind on it.
- **Worktrees:** `ln -s` needs Developer Mode on Windows. Link credentials with hardlinks and
  directories with junctions instead (PowerShell: `New-Item -ItemType HardLink` for `.env` and
  `.env.local`, `-ItemType Junction` for `supabase/.temp` and `node_modules`). Neither needs admin.

- **`check:portable-scripts`** (in build, static) fails on the first three spellings anywhere under
  `scripts/`. Comments are stripped first, because `npx.mjs` and the guard itself describe the bad
  spellings. The guard's own file is skipped, since its RULES spell every bad pattern; `--selftest`
  covers it instead. Measured false positives, now excluded: `import(` followed by `${` (template
  text), `?` (a regex group such as `/import(?:ed)?/`) and `s)` (prose such as "import(s)"). The
  sweep missed one real site, `return import(out)` in `probe-pinned-states-follow-the-account.mjs`,
  because it only matched `await import(`; the guard's first run found it. Not checked: `\`
  separators. They have no single spelling, and the coverage floors already catch them.
  **Rule 4 (added 2026-11-04): a literal `"/Users/<name>/"` or `"/home/<name>/"` path.** The first
  full audit run on Windows found `audit:summit-pins` reading its credentials from
  `/Users/nathanbarber/dev/Climbing-App/.env.local` (ENOENT before any check), and
  `pipeline/flag-classics.mjs` defaulting three data dirs there. The build guards never saw it,
  because no build guard imports either file. `scripts/oneoff/` is exempt from this rule only:
  15 one-offs name job folders from finished Mac runs, and they are history, not tools.
- **Running injection suites concurrently on one box gives false MISSes.** A suite that passes 7/7
  alone reported 1/7 while a second batch of browser walks ran beside it (its subprocess timed out,
  so the failure carried no SELF-TEST text and read as a pass). Run suites one at a time, and re-run
  any batch failure alone before diagnosing it.
- **`"/tmp"` is `C:\tmp` on Windows**, which does not exist. Temp files come from `os.tmpdir()`.
  `check:migration-replay` did `realpathSync(TMPDIR || "/tmp")`; a probe that created it left a
  stray `C:\tmp` behind. Hard-coded `/tmp/...` paths remain only in one-off scripts.
- **Supabase CLI 3.0 asks before ANY `db query` when it detects an agent** (`AI_AGENT` /
  `CLAUDECODE` in the environment): `HostedMutationConsentRequiredError … Nothing was changed`.
  npx fetches the latest CLI, so this arrived without a lockfile change and is not Windows-specific.
  Every guard that only READS passes `--read-only`, which the CLI accepts without confirmation.
  Scripts that WRITE (`apply-*`, pipeline imports, write probes) were left alone on purpose: the
  confirmation is the point, and `--yes` is the owner's call per run.
- **The shared UI fixture's mate is "Robin Belay" in every run**, and the orphan sweep leaves any
  account under 45 minutes alone, so concurrent walks see each other's mates. The share sheet's
  search is `profiles.name ilike`, so `check:new-climber-journey` found 5 Send rows and died in
  phase 3. It now renames its own mate to `Robin Belay <id6>` before searching; the handle is
  unchanged, so every later phase reads what it always did.
