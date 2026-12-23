# Cleanup priorities: whole-codebase review (2026-12-23)

A senior-engineer review of the entire codebase: what is messy, repeated or more complicated than it needs
to be, and what to clean up first. Plain English throughout. It replaces the 2026-12-17 version of this
page, which measured an old copy of the code and got several numbers wrong (see "Corrections" at the end).

**How it was done.** Every code file was read in full, not sampled: the app (620 files), the guards, audits
and other tooling (416), the database migrations (584) and the finished one-off job scripts (1,797). A
further 596 data-fix SQL files were checked statement by statement by a program. Programs also measured
size, repetition, unused code and what a phone downloads on first open. Every claim below was then checked
in the code by the lead reviewer; where something was read but not run, it says so. Counts were taken on
commit db6737fef (2026-12-17). The headline figures were measured again, and every bug re-checked, on
8bed64de8 (2026-12-23).

**How to read it.** Items are in the order I would do them. Each says what is wrong, the evidence, why it
matters to a climber or in time and risk, what "done" looks like, how big it is, and whether it can start
now or needs your yes. Each ends with a line you can paste into the note as its own job.

**The short version.**

1. Fifteen small bugs a climber can hit today. One is six days old: a job script removed the Cascade Pass
   pin from the Ptarmigan Traverse.
2. Three audits quietly check half, or a quarter, of the data they report on.
3. Two small switches would stop old mistakes repeating: the one-write-a-second limit can be bypassed, and the
   crash that blanked Home for signed-in climbers in November is one check away from impossible.
4. The instructions every session starts from describe the app as it was months ago.
5. About twenty retired scripts can still overwrite live climbs if run by mistake, and one leftover file
   generates a "wipe the catalog" script.

After those come the projects: one way to save, one home for each rule, one tool for deleting or merging a
place, one skeleton for a data job. The largest job, breaking up `App`, is last and needs your decision.

---

## Group 1: do first. Small and safe, one pull request each

### 1. Bugs a climber (or you) can hit today

Found while reading; each was checked. The last column says how.

| # | What a person sees | Where | Checked |
|---|---|---|---|
| a | **The Ptarmigan Traverse lost its Cascade Pass pin and stores its trailhead twice**, since 2026-12-17. The job script that rewrote its pins looked each one up by the start of its name, and "Cascade Pass" matched "Cascade Pass Trailhead" first. The script's saved before-values still hold the lost pin (Cascade Pass, 48.4683, -121.06). | the climb's stored pins; written by `fix-ptarmigan-traverse.mjs` | Live, in the public snapshot of 2026-12-23 |
| b | **Alpine Conditions raises a red "verglas" warning with no freezing-level reading**, when the forecast has rain the day before but no freezing-level hours. It errs on the cautious side, but the tab's rule is to state nothing it did not read. | `lib/alpineConditions.js` (the `verglas` line in `dayFlags`) | By running the function |
| c | **Eleven peaks show two different heights** depending on which tick list you open (Rainier 14,406 and 14,411; Whitney 14,505 and 14,491; nine more). | `lib/lists.js` | In the code |
| d | **A star rating added by editing a log is not counted in lists, sorting or the star filter** until someone else rates the same climb. The route page itself is right. | `supabase/migrations/0294_route_star_ratings_persist.sql` (`climb_logs_refresh_stars`) | In the code; not run |
| e | **"Your contributions" says "Nothing yet"** while your rows are still loading, and again if the read fails. | `src/components/Contributions.tsx` (the line that builds `list`) | In the code |
| f | **"Unblocked" can be shown with nothing sent.** Unblock someone right after blocking them (or after the block list failed to refresh) and the name disappears with "unblocked", but the block is still in force and is back on the next open. | `src/components/BlockedClimbersSheet.tsx` | In the code |
| g | **@mention suggestions in a group post disappear** as soon as you type a digit, an underscore or an accented letter, though usernames allow digits and underscores. | `ClimbMatchCore.jsx` (`groupMentionMatch`) | In the code |
| h | **The profile share sheet offers a "public link"** to `climbmatch.app/climber/…` with a Copy button, then says below that the link does not open a profile page. | `lib/ShareCard.jsx` | In the code |
| i | **The Near Me map drops apostrophes and "&"** from place names ("Devil's Lake" is drawn "Devils Lake"). | `src/ringLayout.ts` | In the code |
| j | **My Lists writes dates in US order ("Jul 4, 2026") whatever date format you chose in Settings.** Six other screens use your setting; this one builds the date by hand. | `lib/ListsManager.jsx` (`fmtDay`) | In the code |
| k | **"No routes match" leaves out one sentence** when only a maximum-elevation filter is set. The filter list is typed in four places and one copy is short. | `src/components/RouteFinderPanel.tsx` | In the code |
| l | **Sorting by grade inside an ice, mixed, aid or snow grade search uses a different number than the filter.** The filter reads the climb's ice (or mixed, aid, snow) grade; the sort always reads its headline grade, so a climb with a rock grade and an ice grade lands out of place. | the route finder function `routes_in_subtree` (newest copy: migration 0670) | In the code |
| m | **Waterfall ice and crag mixed climbs are laid out as crag pages but look for partners the peak way.** The route page decides "is this a crag climb?" in two places; one was updated on 2026-12-02 and the other still says "same test". | `RouteDetail.jsx` (`cragOnly` and `_isCragR`) | In the code |
| n | **Two climbs are named with a double quote where an apostrophe belongs**: `Geller"s Spoon` (Kentucky) and `Bag of Benji"s` (Utah). | catalog data | All 317,182 climbs in the public snapshot of 2026-12-22 |
| o | **The accessibility-report alert email tells you to open "Menu → You → Review"**, a path removed on 2026-11-23. | `supabase/functions/notify-accessibility-report/index.ts` | In the code |

Row a is the only one of its kind: a scan of every climb's pins in the public snapshot (317,183 climbs,
2,237 of them with pins) found no other climb that stores the same pin twice under the same type.

Three more are one-line fixes that cannot fire today: the Add a climb sheet would say "Couldn't submit"
after a successful submit if its follow-up step ever threw; one line in `ClimbMatch.jsx` (`_notifRequests`)
builds a key before checking the row exists; and the link-ups panel reads `route.id` one line before its
own "is there a route?" check.

**Done looks like:** each row fixed in its own small change, and the guard for its area extended where one
exists. Row e is exactly the "a failed read must not read as empty" class, and the guard meant to catch it
(`scripts/check-overlay-absence.mjs`) passes that sheet on a hand-written note that is not true.
**Size:** small each. **Risk:** low. **Can start now.**
**Note item:** Fix the bugs in the table under item 1 of `docs/codebase/cleanup-priorities.md`, one small
pull request each, starting with the Ptarmigan Traverse pin (restore it from the saved before-values).

### 2. Three audits report on only part of the data

The database hands back at most 1,000 rows per request, whatever the request asks for. Measured live on
2026-12-17: asking for 2,000 returned exactly 1,000.

- `scripts/audit-summit-pins.mjs` and `scripts/audit-waypoint-elevations.mjs` each ask once for 3,000 rows and
  get 1,000 of the 1,971 climbs they mean to check (51%).
- `scripts/audit-list-coverage.mjs` asks for 2,000 and gets 1,000 of 3,894 (26%), so its "how full is each
  list" figures are understated.
- `scripts/audit-camp-pins.mjs` is whole today (803 rows) and will go wrong silently once past 1,000.
- Four more audits read 80 areas per request the same way. For Washington they are whole today (the largest
  request holds 523 climbs); they would be cut short in a denser state or with `--state all`.

None of them warns: each checks for an empty answer but not a cut-off one, and prints its result as if whole.
The repo already knows this trap (the fix is written up inside `scripts/audit-synthetic-waypoints.mjs`).

**Why it matters:** you decide what to work on from these numbers. **Done looks like:** each reads through
the shared paged reader, `selectAll()` in `scripts/lib/supabase-env.mjs`, which also paces itself as your
throttling rule requires. **Size:** small. **Risk:** low. **Can start now.**
**Note item:** Make `audit:summit-pins`, `audit:waypoint-elevations`, `audit:list-coverage` and
`audit:camp-pins` read every row through `selectAll()` instead of one request capped at 1,000 rows, and do
the same for the four audits that read 80 areas per request.

### 3. Two small switches that stop old mistakes repeating

**The one-write-a-second limit can be bypassed.** Your rule is at least one second between writes to the
live database. The shared helper every job script uses (`scripts/lib/supabase-env.mjs`) promises exactly that
"across the whole process". But it reads the time of the last write, waits, and only then records its own,
so writes that start together all wait the same moment and go at once. One script does this today, five rows
at a time. The fix is two lines: record the slot before waiting.

**A crash that has blanked a screen twice for climbers is one check away from impossible.** Inside a long
component it is easy to read a value above the line that creates it; the app then stops with "cannot access
before initialization". It reached climbers twice: the group screen (found 2026-08-08) and Home, for every
signed-in account whose crew had a recent join (2026-11-18). It was made and caught before merging at least
twice more. After August the names guard, `check:refs`, was taught the plain form. The November crash was the
other form: the value was read inside a `useMemo`, which React runs during the render, and `check:refs` skips
that on purpose. I wrote the missing check as a 60-line trial: on today's code it reports nothing in any app
file, and on the code as it stood the day before the November fix it reports exactly that one line
(`crewMemberById`, read 77,000 characters above its declaration).

**Size:** small. **Risk:** low. **Can start now.**
**Note item:** In `scripts/lib/supabase-env.mjs` make `patchRow` reserve its write slot before it waits, so
parallel callers cannot write faster than one a second; and teach `check:refs` one more case: a value read
inside a callback React runs during render (`useMemo`, a `useState` starting value, an immediately-run
function) that the same component declares further down.

### 4. The instructions every session starts from are out of date

`CLAUDE.md` is loaded into every session. Parts of it describe the app as it was months ago:

- It says most of the app "still runs on in-memory seed data", that crews, messages, logs and trip reports
  "live only in React state", and that a new feature should "add seed data" and treat saving as "updating
  React state". All of that has been untrue since the database work, and it is the opposite of your standing
  rule of 2026-10-15 that everything must work for real climbers.
- Its line numbers point at places that no longer exist ("~line 2212" in a file of 1,975 lines; `compat` at
  "~L1414" is at line 1551 of another file). It says `App` holds "~250" pieces of state (it holds 310), lists a
  `TrustBadge` component that is gone, and says conditions are weighted by a trust score that no longer exists.
- It says the tables hold "Washington's full alpine + rock catalog (thousands of routes)"; the catalog is
  317,182 climbs across 61 states and provinces.

`CURRENT_STATE.md`, which the same file tells every session to read first, is 747 KB. Its own rule says to
keep about 15 recent changes; it holds about 1,400. The useful index at the top is under 3 KB.

**Why it matters:** every session, including the ones that will do the clean-ups below, starts here. A wrong
instruction costs more than a wrong line of code because it is repeated in every job.
**Done looks like:** the Architecture and "Working in this codebase" sections of `CLAUDE.md` rewritten to match
the code; `CURRENT_STATE.md` cut back to its index plus the latest 15 entries, the rest moved to an archive
file. **Size:** small to medium. **Risk:** low, but two guards read specific lines of `CLAUDE.md`, so run
`check:guard-wiring` and `check:screen-lists`. **Can start now.**
**Note item:** Rewrite the Architecture and "Working in this codebase" sections of `CLAUDE.md` so they match
the code today (no seed-data instructions, no stale line numbers), and cut `CURRENT_STATE.md` back to its
index plus the latest 15 changes, moving the rest to an archive file.

### 5. Delete the leftovers, and disarm the old scripts that can still write

Files are named here without their folder path on purpose (see "Using this list").

**Retired scripts that still write to the live database.** About twenty early job scripts (July and August)
write on a bare run: no dry run, no undo file, and none of the checks added since (locked fields, copied
text, trip-plan shape). They are finished. Examples: `apply_enrich.mjs` and three siblings plus
`fix_waypoint_types.mjs` in `enrichment-wip`; `apply_regions.mjs`, `apply_burgundy_spire_fix.mjs`,
`fix-wa-peak-hierarchy.mjs`, `fix-disappointment-cleaver-track.mjs` and the `import-phase2-…` pair among the
one-off scripts; `apply_enrichment.py` in the July archive, whose archived runbook still gives a paste-ready
command for one of them. Run again by mistake they would put July's text back over what has been corrected
since. Three old probes also give a throwaway account admin rights on the live project in order to test
an admin screen. You decided on 2026-11-26 that one-off scripts stay as the record of data work, so keep
the files and make them unable to run: one line at the top that stops with "retired".

**Leftovers nothing uses:**

- **`gen-seed-utah.cjs`** (in `supabase`): generates a SQL file that begins
  `truncate routes, areas restart identity cascade`, which would empty every climb and area. It cannot run
  today because its input files are gone, but it has no reason to exist. `gen-seed-lcc.cjs` has the same
  missing inputs, `seed-lcc.sql` (484 KB) is used by nothing, and `gen-seed.cjs` reads from a file that no
  longer holds what it reads. Keep `seed.sql`: the migration replay uses it.
- **Five scripts from the July batch work** at the top of the scripts folder (three `.py`,
  `find_unenriched_peaks.js`, `rebuild_phase3_batch.js`); two hard-code a temporary folder from a session
  long gone.
- **The edge function `approve-gps-submission`**: nothing calls it since migration 0397 moved approval into
  the app.
- **The guard `check:hooks`** (`check-hooks-rules.mjs`): ESLint now enforces the same rule in every build. I
  fed ESLint the four mistakes that guard exists to catch and it reported all four.
- **The guard `check:sun-times`** and the function it tests (`sunRiseSet` in `lib/conditionsScore.js`): no
  screen has shown those times since 2026-11-25.
- **Old branches in `.github/workflows/render-guards.yml`** for pull requests: the workflow only runs on a
  timer now.
- **Stale notes:** the comment in `eslint.config.js` about a suppressions file that was removed in October;
  `supabase/README.md`, which still calls migrations 0001 to 0014 "the authoritative schema reference".

**Size:** small. **Risk:** low; `check:guard-wiring` will insist the command index is updated in the same
change. **Can start now.**
**Note item:** Do item 5 of `docs/codebase/cleanup-priorities.md`: put a "retired" stop at the top of the
early job scripts that still write to the database with no dry run or undo file, and delete the listed
leftovers (the seed generators, the five July scripts, `check:hooks`, `check:sun-times`, the unused edge
function, the stale notes).

### 6. Finish removing the sample content

On 2026-11-26 you had the sample climbers, crews and groups removed for everyone, and the switch for them
(`DEMO_FILLERS`) has been fixed at "off" since. The code is still there:

- 55 mentions of the switch in 6 app files, with 25 either-or branches in `ClimbMatch.jsx` whose sample side
  can never run.
- The sample climber list (10 KB of invented names and photo links) still ships in the live download.
- Six guards, 85 KB of code, exist to police a switch that can no longer be turned on.
- Live screens still carry sample-only branches that look like real code. One reviewer reported a
  "sort by grade" bug that turned out to live in such a branch; a careful reader cannot tell them apart.

**Decision I made:** this item removes only what hangs off that one switch. The separate "no database"
developer mode (the built-in sample climbs and area tree, and the 13 components that only draw in it) was
deliberately kept on 2026-10-29; removing it would reverse that decision and needs your yes.
**Done looks like:** the switch and everything only it feeds are gone; the six guards shrink to whatever
still protects the no-database mode. **Size:** medium. **Risk:** low to medium (many guards name these
constants). **Can start now.**
**Note item:** Remove the `DEMO_FILLERS` switch and every branch, list and guard that exists only for the
sample content it used to turn on; keep the no-database developer mode.

---

## Group 2: worth a project each

### 7. One way to save, and one way to say a save failed

Almost every button that saves something is written by hand: change the screen, send to the server, and if
that fails put the screen back and show a message. In `ClimbMatch.jsx` alone there are 160 failure handlers;
30 of them do nothing at all, and the "Couldn't…" messages come in 78 different wordings (94 messages in all).
Across the app, 71 failure handlers do nothing (only 6 say why) and 79 empty catch blocks carry no
explanation. The copies do not agree on how a failure is detected: the pace save on the profile checks for a
returned error but not a thrown one, while most handlers in `App` do the reverse.

**Why it matters:** this is where "I saved it and it's gone" comes from. Most copies are right; the problem is
that each new one has to be right again by hand. Rows f and e of item 1 are two that were not.
**Done looks like:** one small helper that every save goes through: it applies the change, sends it, undoes it
on failure, and shows one consistent message. `lib/inflight.js` (added 2026-12-17 to stop double-taps filing
twice) shows the shape: one wrapper at the place the write is made, used by 25 inserts.
**Size:** medium; one screen at a time. **Risk:** medium (touches every save). **Can start now.**
**Note item:** Give the app one save helper (apply the change, send it, undo and say so if it fails) and move
the saves in `ClimbMatch.jsx` onto it one screen at a time, starting with crews.

### 8. One home for each rule and fact

The same rule is written out in several places, and the copies have started to differ:

- **Distance between two points:** written in at least 15 app files with five different values for the
  Earth's radius. The database has it 13 more times: three separate distance helpers, each with its own
  radius, and nine functions that write the formula inline.
- **Unit conversions:** the feet-per-metre factor is typed inline 89 times in 30 files (plus a rounded 3.28 in
  7 places); miles-to-kilometres is spelled three ways. Units mistakes are a known repeat problem here.
- **Which logged climbs count as done:** the list of ticks that are not a completed climb (attempt, turned
  around, fell, hung, project) is typed in 7 places as 3 different lists: four database functions in two
  spellings, and three lists in the app, one of which lacks two entries, so the résumé and the sends chart
  added this week each put one back by hand.
- **Peak heights:** typed once per tick list, which is how item 1c happened.
- **Dates:** a "format this day" helper is defined in 7 files; one ignores the climber's setting (item 1j).
  Month names are typed as a table in 13 files.
- **"Which season is this month"** is written three times; the discipline label four times over three tables.
- **"Who is signed in":** a helper exists and is used 7 times; the long form is written out 23 times.
- **"Not blocked, and not me"** (a safety rule) is repeated 9 times in the partner search.
- **"Is this a crag climb?"** is decided twice on the route page, and the two disagree (item 1m).
- **The route finder's filter list** is typed in four places; one is short (item 1k).

**Why it matters:** two heights for one peak, or a distance that differs by screen, is what a climber sees
when copies drift. **Done looks like:** one function or one table for each, imported everywhere; the guard for
units (`check:units`) then has one place to watch. **Size:** medium, in small independent steps.
**Risk:** low per step. **Can start now.**
**Note item:** Give each repeated rule one home, one rule per pull request, in this order: distance between
two points, feet and miles conversions, "which ticks count as a completed climb", peak heights, day and
month formatting.

### 9. One tool for deleting or merging a place

Merging a duplicate climb or area means: fill the keeper's blanks from the twin, move what points at the
twin, delete the twin. Deleting a climb or area also deletes what hangs off it: 23 kinds of row go with it
automatically, including climbers' star ratings, saved areas, listed partner areas, check-ins and submitted
photos.

- The merge recipe was pasted into 27 migrations (0221 to 0400). Each copy lists the columns to carry over,
  and the tables to check, as they stood on the day it was pasted, so a column or table added later is
  silently skipped.
- Eight job scripts that delete a climb or area each typed their own list of tables to check first. The
  lists are 4, 9, 10, 10, 11, 11, 15 and 21 tables long. Five of the seven written for climbs do not include
  star ratings, which are deleted with the climb. One of the eight treats a failed read as "nothing there"
  and goes on to delete.
- Nothing in the database itself refuses a delete that would take climbers' rows with it; the protection is a
  check each job writes for itself, plus the rule each session is given.
- The newest merge script, `scripts/pipeline/merge-next-door-twins.mjs`, does it properly: it asks the
  database which tables point at a climb and which columns exist, so nothing is frozen. It handles climbs only.

**Why it matters:** this is the one clean-up mistake that cannot be undone from our side: once the delete runs,
whatever hung off the row is gone with it. Your standing rule (count what points at the row first) exists
for that reason; today each job carries the rule out in its own way.
**Done looks like:** that script becomes the one tool for merging or deleting, for climbs and areas, and job
scripts call it instead of typing a list. **A further step needs your yes** because it changes what the
database will refuse: a rule in the database that blocks deleting a climb or area while climbers' rows point
at it, unless the job switches it off for that one transaction (the pattern already used for duplicate
checks). **Size:** medium. **Risk:** medium (database).
**Note item:** Turn `scripts/pipeline/merge-next-door-twins.mjs` into the one tool for merging or deleting a
climb or an area (it already asks the database what points at the row), and make new job scripts use it
instead of a hand-typed list of tables.

### 10. One skeleton for a data job, and its records out of the code folders

Every data job (fill a column, repair pins, import a batch) gets a new script, and 1,797 finished job files
are kept as the record. About 400 of them can write to the live database. Most do it carefully: 92% go
through the shared helper, and nearly all the `fix-` and `apply-` scripts take a dry-run flag or save an
undo file. The trouble is that the careful part is typed again in every script, and each copy gets a
different step wrong:

- 18 save their undo file under a fixed name, so running a finished repair a second time replaces the saved
  "before" values with nothing.
- The same switch means opposite things: in 191 of them a bare run only previews and `--apply` writes; in 94
  a bare run writes and `--dry` previews; 113 have no switch at all.
- A few save the undo file only after writing, or report success when the re-read after writing failed.
- One writes five rows at a time through the one-a-second limit (item 3).
- Item 1a happened this way: a 55-line script with its own lookup rule, and nothing that compared the pin
  list before and after.
- Whole families are near-copies of one script: 108 `fix-…` review scripts for area pages, about 40 "apply"
  scripts, 9 copies of the pin-repair engine, 16 copies of one research runner that differ only in the list
  of peaks.

The records also pile up beside the code. The repository is 417 MB and 23,073 files; the app itself is about
10 MB of that. It grew by 679 files in the six days this review took.

- The `scripts` folder holds 2,616 files at its top level. 319 are scripts. **2,257 are undo ("rollback")
  files**, 1,725 of them written by one tool (`scripts/enrich/area-page-apply.mjs`), which saves there by
  default. 139 scripts each build their own undo-file path.
- 486 log files are committed (448 in one audit folder).
- This Mac's disk is 86% full, with 100 working copies of the repository on it.

On 2026-11-26 you decided undo files and one-off scripts stay as the record of data work. This item keeps
them; it gives them a home and stops the next one being typed from scratch.

**Done looks like:** one small "data job" helper in the shared script folder. A new job hands it a plan
(row, column, new value). The helper prints the plan and stops unless told to apply; saves a time-stamped
undo file in one records folder, outside `scripts`, before the first write; writes one row at a time through
the limit; then re-reads every row and fails loudly if what is stored is not what was planned. Pins go
through one checker first (no pin twice, none dropped unless the plan says so), the way trip plans already go
through `lib/itineraryShape.js`. Logs are not committed. Old scripts stay as they are.
**A further step needs your yes:** moving job records older than a few months into a second "records"
repository, which would shrink every working copy by most of its size.
**Size:** medium (27 lines in 16 docs name the undo-file paths and must move with them). **Risk:** low.
**Note item:** Add one shared "data job" helper for scripts that write to the database (dry run by default,
time-stamped undo file in one records folder outside `scripts`, one paced write at a time, re-read and
compare), make `scripts/enrich/area-page-apply.mjs` save its undo files there, and stop committing log files.

### 11. Database functions: show what is live, and stop re-sending whole functions

To change a database function you must send the whole function again. That has been done 371 times, and 85%
of the lines re-sent were unchanged copies. The Ranks calculation (`leaderboard`) has been re-sent 13 times;
the latest one re-sent 231 lines to change one. Of the 45 re-sends of 100 lines or more, 31 changed ten lines
or fewer.

Checking a paste that size for its one real change is where mistakes get through. Three times a re-paste
quietly undid an earlier fix: the search fix of migration 0190 (undone by 0196, restored by 0200), signed-out
reads (broken by 0269, undone by 0273), and the time order of same-day group events (dropped by 0591).

There is also no one place to read what is live. The generated schema file (`SUPABASE_SCHEMA.sql`) covers
tables and access rules but, by its own header, not functions or triggers. About 425 functions are spread
over 796 definitions in 586 files, and close to two thirds of that text is superseded history. One reviewer reported a
"climbers can make themselves admin" hole that is not one, because the trigger that prevents it is invisible
from there.

**Done looks like:** `npm run gen:schema` also writes the live functions and triggers, one current copy each,
so a pull request shows exactly which lines of a function changed. `check:function-drift` already knows how
to find the newest definition, so most of the work exists. Then share the two blocks that are written out more than
once in every migration that touches them: the route finder's filter (four times: twice in the finder,
twice in its counter) and the counting inside the Ranks board and its breakdown.
**Size:** small to medium for the generated file; medium for the two shared blocks. **Risk:** low for the
file (generated, read-only); medium for the functions. **Can start now.**
**Note item:** Make `npm run gen:schema` also write every live database function and trigger into a generated
file, one current copy each, so a pull request that changes a function shows only the lines that changed.

### 12. The guards: shared tools, checks that can fail, and saying what was not checked

The guards are this project's test suite, and they are cheap to run: the whole build, all 150 of them, takes
a median of 2 minutes 49 seconds on GitHub. Their cost is upkeep by hand. In the commit history, 97 commits
"repoint" a guard after code moved, 186 mention fixing a planted-bug case, 63 mention a guard that "went
blind", and 51 a false positive.

- **Every guard brings its own copy of the plumbing.** Across the scripts, a pass/fail printer is defined 69
  times, an argument reader 46, a comment stripper 26, a "start the app in Chrome" block 17, a hand-written
  bracket counter 28. The shared folder has 40 helper files but none for these.
- **The planted-bug tests are 123 copies of one loop** (edit the app's source, run the guard, put the file
  back). 80 of them have no "put it back" step that survives an interruption, so a killed run leaves the
  planted bug in the real source file.
- **One guard says more than it checked.** `check:injection-anchors` exists to prove those planted bugs still
  land. It prints "every injection anchor still lands" after reading 98 of the 123 files; the other 25 are
  written in a shape it cannot read, and two of the anchors in them are dead today.
- **A few checks cannot fail at all:** two of the five "planted bug" cases in `scripts/check-crag-guide.mjs`
  compare a piece of text with itself; one comparison in `scripts/check-alpine-conditions.mjs` and one in
  `scripts/check-trip-reports.mjs` are always true; one test in `scripts/check-merge-survival.mjs` reads a
  field that no entry has.
- **Many guards match the exact spelling of the code** rather than what it does, so a harmless reformat turns
  the build red.
- **Old measuring scripts go blind and keep printing a clean result.** 181 finished scripts read the app's
  source from its old file names. One I ran, `measure-unwired-db-writes.mjs`, now reports "called by nothing:
  0" only because the split of `lib/db.js` put every function's own definition inside the text it searches.
  The guard notes cite 317 one-off scripts by path as their evidence.
- **One guard name can hide many checks:** `check:alpine-conditions` is 18 checks in 1,347 lines; `check:units`
  is 9 in 1,567.
- **A hand-kept table decides what the guards can see.** `scripts/lib/guard-sources.mjs` lists 246 moved
  components by hand; miss a row and the guards read text that no longer holds the code. The double-tap guard
  added this week works the same way: it checks a hand-typed list of 25 writes, so a new one is checked
  only if someone remembers to add it.

**Done looks like:** the repeated plumbing moves into the shared folder (one comment stripper, one "render
the app" harness, one browser launcher, one reporter, one planted-bug runner that always restores the file);
`check:injection-anchors` names the files it could not read and fails on them; the checks that cannot fail
are fixed or removed; the moved-components table is generated from the files instead of typed. Split the
many-in-one guards only when one is next touched. Good models already in the repo: `check:read-failures`,
`check:outage-flag-reach` and `check:overlay-discovery` read the code properly and fail when they cannot.
**Size:** medium to large, in steps. **Risk:** low (guards only). **Can start now.**
**Note item:** Add one shared planted-bug runner for the `inject-…` suites that always puts the source file
back, make `check:injection-anchors` list and fail on the suites it cannot read, and fix the guard checks
that cannot fail (named in item 12 of `docs/codebase/cleanup-priorities.md`).

### 13. Find out what 61 indexes kept for one guard cost

An index is a lookup list the database keeps so a search is fast; every index has to be kept up to date when
a row changes. The climbs table carries 75 of them. Sixty-one were added on 2026-10-28
(`supabase/migrations/0387_routes_sparse_column_partial_indexes.sql`) so that one guard, `check:field-renders`,
can fetch 8 sample rows per column quickly. At the time that guard ran on every push; since 2026-11-14 it
runs on a timer, about six times a day.

Postgres can update a row cheaply only when the update touches no column that any index mentions, including
a column that appears only in an index's condition. Each of the 61 names one of the detail columns that the
fill jobs write, so every such write now has to enter the new row into every index that covers it, two of
which are heavy text-search indexes. The migration's own note reasoned that 99% of climbs leave these columns
empty, so writes would rarely touch them; the fill runs since have written many thousands of values into
exactly these columns.

Whether that is a real cost here has never been measured, and I did not measure it: it takes one read-only
statistics query, and the database's health check answered slowly all afternoon on 2026-12-23.

**Why it matters:** the database is the scarcest thing this app has; it has stalled under bulk work more than
once and your throttling rule exists because of it.
**Done looks like:** first the measurement (what share of updates to the climbs table took the cheap path;
the size and use count of each index). If the cost is real, the guard takes its samples from the public
nightly snapshot instead, which already carries all 61 columns, and the 61 indexes are dropped.
**Size:** small to measure; medium to change. **Risk:** low to measure. **Can start now (the measurement).**
**Note item:** When the database is healthy, measure what the 61 `routes_…_nn_idx` indexes cost (share of
cheap updates on `routes`, size and scan count per index). If it is significant, make `check:field-renders`
sample from the nightly snapshot and drop them.

### 14. Shared pop-up frame, switch and "loading / empty / failed" blocks

- A full-screen pop-up layer is written by hand 115 times in 90 files, with 58 different stacking numbers.
- The desktop layout finds pop-ups by matching the text of their inline styles (63 such rules in
  `lib/wideLayout.js`), so a pop-up spelled slightly differently is silently missed.
- An on/off switch is written out in 9 files; there is no shared one.
- "Still loading", "nothing here" and "could not load" are decided screen by screen; item 1e is what happens
  when one screen forgets.

**Done looks like:** one pop-up frame, one switch, and one small block that every list uses to say
loading / empty / failed, with no change to how anything looks. Button looks are out of scope: you ruled in
August that a button system is a design decision.
**Size:** medium to large, a few screens at a time. **Risk:** medium. **Can start now.**
**Note item:** Add one shared "loading / nothing here / could not load" block and move the lists onto it a
few screens at a time, with no visual change; then do the same for the full-screen pop-up frame.

### 15. Shared descriptions of a climb, a crew, an area, a profile

There is no shared definition of the app's main things. A `Route` is described separately in 71 files, a
`Crew` in 61, an `Area` in 41. Of the 2,609 values handed from `App` to the screens, 159 are typed "unknown",
which tells the type checker to stop checking them.

**Why it matters:** the type checker is the cheapest guard there is, and at the seam between `App` and the
screens it is partly switched off. **Done looks like:** one file of shared descriptions, adopted screen by
screen. **Size:** medium. **Risk:** low. **Can start now.**
**Note item:** Add one file of shared TypeScript descriptions for a climb, an area, a crew, a log and a
profile, and replace the per-file copies a few components at a time.

### 16. First-open download size

The first file a phone downloads is 1,858 kB (565 kB compressed), and 305 of the app's 587 modules load
before anything shows. Some of that is reference data nobody needs on the first screen: the tick-list rosters
(75 KB), the search-and-rescue county table (53 KB), the offline store (92 KB).

**Why it matters:** load time at a trailhead on one bar of signal. **Done looks like:** reference tables and
rarely opened screens load when first needed; 41 screens already do. **Size:** medium. **Risk:** low to
medium. **Can start now.**
**Note item:** Cut the first-open download: load the tick-list rosters, the search-and-rescue county table
and the offline store only when a screen first needs them, and report the before and after sizes.

### 17. Smaller tidy-ups, when someone is in the area

- **Catalog importers:** the function that turns a source climb into a database row is written three times in
  `scripts/pipeline` (56, 49 and 49 columns); seven columns are filled by only one of them.
- **Two ways to load data:** 211 reads go through the shared data layer; 28 are hand-written fetches with
  their own caching and retry (the forecast and conditions screens mostly).
- **Timers:** 149 "wait N milliseconds, then…" calls with 37 different waits; they work until a slow phone
  makes the wait too short.
- **Files that import each other in a circle:** 9 of the 18 database-access files do, and 14 files import the
  core file that imports them back. That second shape took the live site down on 2026-10-23; a guard has
  covered the dangerous form of it since.
- **Seven detail columns hold more than one data shape.** `watch_out` is an object on 9,962 climbs, a list on
  2,515 and a plain string on 2,131; `gear`, `what_to_bring` and `pitch_detail` come in two or three shapes
  each. The app copes in one place (`dbRouteToCamel`), which is right. Every audit and job script that reads
  the raw rows has to cope again, and nothing in the database stops a fourth shape, the way migration 0409
  stops a trip plan that is not day by day.
- **Ranks is worked out again from the logs every time the board is read.** Nothing is stored, and the
  points function is called inside the board function twice. Fine at today's size; the first thing to
  measure when real use grows. Not measured.
- **Comments as history:** 31.5% of the app's source bytes are comments, many telling the story of past bugs.
  The story belongs in the commit and the guard notes; the code needs one line saying why.

---

## Group 3: large, and needs your yes first

### 18. Break up `App`

`App` is one function of about 18,000 lines holding 310 pieces of state, 252 functions and every screen's
wiring.
Screens receive what they need one value at a time: the crews list takes 103 values, Home 102. Every change
to any of the 310 pieces of state runs the whole function again. Because everything is declared in one long
function, order matters: the blank-screen crashes in item 3 came from reading something above the line that
creates it (in November, 77,000 characters above), and the commit history shows at least eight more changes
written around that trap. It also keeps growing: 625 KB when the component extraction finished in October, 781 KB now.

**Why it needs your yes:** on 2026-11-25 this was recorded as "a different refactor, not asked for". It is
the single biggest source of risk and of slow edits, and also the biggest job on this list.
**Done looks like:** each area (crews, groups, messages, logbook, profile, route page) owns its state and
handlers in its own file, and `App` wires them together. No screen changes. **Size:** large, done area by
area over several pull requests. **Risk:** medium to high; the browser walks are the safety net.
**Note item (only if you want it):** Move the crews state and handlers out of `App` into their own file as a
first slice, with no change to any screen, and report how it went before doing a second area.

### 19. The giant single-screen files

`SuggestFix.tsx` is one 4,000-line function (171 KB); `PartnerSearch.jsx` 140 KB; `CrewCard.jsx` 108 KB;
`LogAscent.jsx` 94 KB; `AddRoute.jsx` 83 KB. Your rule of 2026-10-30 is to split a file only when a change
to it is hard because of its size. I agree with the rule; the note is that the three on the watch list have
all grown since (156 to 171 KB, 113 to 140, 102 to 108). **Recommendation:** no project; split the next time
one of them is the subject of real work.

---

## Not worth cleaning up

- **The dense one-line coding style.** About 135 guards match source text; reformatting would break them for
  no gain a climber feels. (Decided 2026-11-26.)
- **Adding a global store.** Deliberately absent, and the data layer does that job.
- **Restarting the routine component extraction.** Stopped on purpose on 2026-10-30.
- **Unifying button looks.** A design decision, not a clean-up.
- **Hunting unused code.** Only 2 exported helpers in the whole app are used nowhere, and only 4 of about 400
  database functions. The November sweep held.
- **Squashing the 586 migrations into a few.** Both the Supabase and the Django documentation say the same
  thing: collapsing a long history is normal and the structure part is mechanical, but data-changing steps are
  dropped or must be carried over by hand. Here most of the folder's bulk is data fixes, and the folder is
  replayed into production on merge. The bulk also stopped growing: of the last 100 migrations, 84 change only
  structure and 1 only data.
- **Making the guards faster.** They already run in under three minutes.
- **Rewriting the finished one-off scripts.** They are records. Item 5 disarms the few that are dangerous and
  item 10 changes how the next one is written.

## What is good, and worth keeping as the model

- **Failed reads are treated as failures.** Almost every read keeps a separate "could not load" flag, so an
  outage does not look like an empty account. Item 1e is the exception that shows the rule.
- **The type checker and linter are at zero**, with no "any" anywhere and every exemption explained.
- **Small, single-purpose modules with their own guard**, such as `lib/targetAsk.js`, `lib/fixFilter.js` and
  `lib/itineraryShape.js`.
- **The shared database helper for scripts** (`scripts/lib/supabase-env.mjs`): paced, paged, refuses a write
  that did not change exactly one row. Nine in ten job scripts that write use it.
- **Data jobs that save an undo file, then re-read to confirm.** It is the reason item 1a can be put right.
- **The newest database functions** pin their search path and state who may call them, every time.
- **Few moving parts:** 6 runtime dependencies.

## Using this list

- When an item is finished, delete it from this page in the same pull request.
- Files this page proposes to delete, retire or move are named without their folder path. The
  `check:doc-paths` guard fails the build when a path named in these notes stops existing, and finishing an
  item should not break the build.
- Earlier decisions this list respects are in `docs/codebase/maintainability.md` and
  `docs/refactor-progress.md`.

## Method, coverage and limits

- **Reading.** Each file was read in full by a reviewer working through a fixed list, and a program then
  confirmed that every file on every list is named in that batch's findings: app code 620 files in 57
  batches; guards, audits, workflows and other tooling 416 files in 34; migrations 584 files in 30; finished
  one-off job code 1,797 files in 37; and the 28 code files added to `main` while the review ran, in one more.
- **What the readers raised.** 1,840 findings (209 marked high) and 718 possible bugs. The lead reviewer went
  through every high finding and every possible bug, checked each claim that reached this page at its line of
  code, and dropped or corrected the ones that did not hold. Most possible bugs were in finished scripts or
  superseded migrations, or were not bugs; the ones that are live are in item 1.
- **Machine checks.** Size and shape of every app file; repeated code; unused exports and unused database
  functions; the import graph; what loads on first open; a statement-by-statement census of the migrations
  and of the 596 data-fix SQL files (20,734 statements; none updates or deletes without a condition); which
  job scripts can write to the database and with what protection.
- **Live checks.** The 1,000-row limit was measured against the production database on 2026-12-17 (five small
  reads). Climb names and stored pins were checked against the public nightly snapshot (2026-12-22 and
  2026-12-23), which needs no database access. Build times come from the last 60 runs of the build on GitHub.
- **Experiments.** ESLint was fed planted mistakes to see what it reports (item 5); a trial check was run on
  today's code and on the code from the day before a known crash (item 3); the alpine conditions function was
  run on a made-up forecast (item 1b); two old measuring scripts were run as they are (item 12). Nothing was
  written into the repository for them.
- **Limits.** In long data files (lists of several thousand rows inside one statement) readers read every
  statement but skimmed the row values; those were machine-checked for shape instead. Sixteen files that are
  byte-for-byte copies of one already read, apart from one data line, were confirmed by checksum. Items
  marked "in the code" were read, not run. Nothing was changed in the app or the database for this review.

## Corrections to the 2026-12-17 version

The first version of this page (#4611) was written from a copy of the code that was 1,860 commits old, and it
skipped decisions already on record. What it got wrong:

- It said `lib/db.js` was 7,135 lines and should be split. It had been split into 18 files on 2026-11-26.
- It said to "keep doing" the component extraction. That series was stopped on purpose on 2026-10-30, and the
  maintainability audit of 2026-11-25 had already ruled on file size; it mentioned neither.
- It counted 473 undo files in `scripts` (there were 2,196), "253 feature docs" (there are 11) and gave
  `CURRENT_STATE.md` as 527 lines (it was 1,482).
- It listed "about 32 empty catch blocks"; there are 220, of which 79 carry no explanation.
- It had no list of bugs, and did not look at the migrations or the one-off scripts at all.
