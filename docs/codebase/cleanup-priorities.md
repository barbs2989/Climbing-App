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

1. Done 2026-12-24 (the fifteen small bugs, starting with the Cascade Pass pin on the Ptarmigan Traverse).
2. Done 2026-12-24 (the audits read every row).
3. Done 2026-12-24 (writes keep to one a second whatever a script does, and the names guard sees a value read too
   early inside a callback that runs during the render).
4. Done 2026-12-24 (the instructions every session starts from).
5. Done 2026-12-24 (the retired scripts that could still write stop at their first line; the listed leftovers are gone).
6. Done 2026-12-24 (the sample climbers, crews and groups are out of the code, with the switch that turned them on).
7. Done 2026-12-24 (every save in `ClimbMatch.jsx` goes through one helper, `lib/save.js`; components still carry their own).
8. Done 2026-12-24 (distance, unit factors, finished ticks, peak heights, dates, seasons and who is signed in each have one home; `check:one-home` holds them).
9. Done 2026-12-24 (one command merges or deletes a climb or area and asks the database what points at it). A further
   step still needs your yes: a rule in the database that refuses such a delete while climbers' rows point at it.
10. Done 2026-12-24 (one data-job helper, undo files in `records/undo/`, log files no longer committed). A further step
   still needs your yes: moving job records older than a few months into a second repository.
11. Done 2026-12-24 (`npm run gen:schema` also writes every live function and trigger into `SUPABASE_FUNCTIONS.sql`).
12. Done 2026-12-24 (every planted-bug suite uses `scripts/lib/planted-bugs.mjs`, which puts the source back even after
   a hard kill; `check:injection-anchors` reads all 119 suites or fails; the four checks that could not fail now can).
   Left for whenever a guard is next touched: its own comment stripper, printer and Chrome starter give way to the
   shared ones in `scripts/lib/`, and the moved-components table in `guard-sources.mjs` is still typed by hand.
13. Done 2026-12-24 (the 61 indexes were a real cost: 51 dropped, 10 kept because other audits need them).
14. Done 2026-12-24 (`ListState`, `Switch` and `PopupFrame` in `src/components/`; 64 of 115 pop-up layers and 13 lists use
    them, the rest as each screen is next touched).
15. Done 2026-12-24 (`src/types/app.ts` describes a climb, an area, a crew, a logged climb and a climber; 69 descriptions in
    53 files draw on it, and the rest join as they are touched).
16. Done 2026-12-24 (the tick-list rosters, the rescue county table and the offline store left the first download: 1,853 kB
    to 1,735 kB, 567 to 534 kB compressed). What is left in it is mostly `App` itself, item 18.
    2026-12-26: 33 pop-ups that open only on a tap left it too (1,822 to 1,468 kB, 560 to 467 compressed), and the
    build now fails when the main chunk passes its budget (`scripts/lib/vite-entry-budget.mjs`).

What is left is the smaller tidy-ups, and the largest job, breaking up `App`, which started on 2026-12-26 (item 18).

---

## Group 2: worth a project each

### 17. Smaller tidy-ups, when someone is in the area

- **Two blocks of database code are written out more than once** in every migration that touches them: the route
  finder's filter (four times: twice in the finder, twice in its counter) and the counting inside the Ranks
  board and its breakdown. Share each one the next time its function changes; read the live copy in
  `SUPABASE_FUNCTIONS.sql` first.
- **Catalog importers:** the function that turns a source climb into a database row is written three times in
  `scripts/pipeline` (56, 49 and 49 columns); seven columns are filled by only one of them.
- **Two ways to load data:** 211 reads go through the shared data layer; 28 are hand-written fetches with
  their own caching and retry (the forecast and conditions screens mostly).
- **Timers:** 149 "wait N milliseconds, then…" calls with 37 different waits; they work until a slow phone
  makes the wait too short.
- **Files that import each other in a circle:** 14 files import the core file that imports them back. That shape
  took the live site down on 2026-10-23; a guard has covered the dangerous form of it since. (The 9 database-access
  files that did the same were untied on 2026-12-26, and `check:db-import-cycles` keeps them so.)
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

## Group 3: large

### 18. Break up `App`

`App` is one function of about 18,000 lines holding 310 pieces of state, 252 functions and every screen's
wiring.
Screens receive what they need one value at a time: the crews list takes 103 values, Home 102. Every change
to any of the 310 pieces of state runs the whole function again. Because everything is declared in one long
function, order matters: two blank-screen crashes came from reading something above the line that
creates it (in November, 77,000 characters above), and the commit history shows at least eight more changes
written around that trap. It also keeps growing: 625 KB when the component extraction finished in October, 781 KB now.

**Started 2026-12-26** (the owner's note of that day asked for architecture improvements, and this was the one
recommended here). The first slice is out: the states kept for offline use, their handlers and four effects
(about 30 declarations spread over 450 lines of `App`) are `lib/useOfflineStates.js`, written to be read, with no
change to any screen. It was chosen by measurement, not by name: `npm run measure:app-seams` showed it reads one
thing of `App`'s besides the shared `showToast` and `save`, where crews, the slice first proposed here, has 69
handlers that each reach into other areas.

**How it went.** The move itself is small. The care is in three places, now written down in `ARCHITECTURE.md`
("State that has left `App`"): the hook must be called above the first line that reads its result during a render
(lint caught an effect's dependency list 400 lines above the first placement, which would have blanked the app);
two guards read `App` as raw text and went quiet instead of red, found by comparing every text-reading guard's
output before and after; and a function handed back for an effect to call needs a stable identity.

**The clean slices are all out (2026-12-26):** offline states, ratings and hazard votes, comment threads
(`lib/useCommentThreads.js`), saved trip plans (`lib/useMyItineraries.js`), push permission
(`lib/usePushPermission.js`) and the policy notice (`lib/usePolicyPrompt.js`). Moving the trip plans turned up a
bug: one account's plans stayed on screen after sign-out; they now go with the account.

**Then the first parts of the tangled areas (same day):** friends and friend requests
(`lib/useFriends.js`: the lists, their read and the four request handlers, which turned out to be closed once
measured apart from everything that only READS the friends list) and the read half of groups
(`lib/useGroupFeeds.js`: rows into the posts and events the screens draw). Then finding a group to join
(`lib/useGroupDiscover.js`, border 5 once its derived values were counted in) and the first job out of crews, settling on
a day (`lib/useCrewDays.js`: handlers only, the crews list stays in `App`) who is in the crew (`lib/useCrewMembers.js`) and what it shares
(`lib/useCrewUpdates.js`), getting into and out of a group (`lib/useGroupMembership.js`), asking
to join a crew (`lib/useCrewJoinRequest.js`) and sending messages (`lib/useChatSending.js`).

**Then the group page, the event page, the group form, the Menu, the crew invite prompt and sending a list** became
components, with their handlers (`lib/useGroupPostActions.js`, `lib/useGroupEventActions.js`,
`lib/useGroupFormActions.js`), and starting a crew became `lib/useStartCrew.js` (same day; `ClimbMatch.jsx` 725 KB to 604 KB).

**Then filling the screens from the reads:** chats (`lib/useChatLoading.js`) and crews (`lib/crewFromRow.js`,
`lib/mergeStoredCrews.js`), same day; `ClimbMatch.jsx` is about 583 KB. Filling the groups is three short lines and stays.

**Then the open climb's record** (`lib/routeWithEdits.js`, `lib/routeEditFields.js`), same day, about 565 KB. Compared with
the old code on 20,000 made-up routes and edits.

**Then the last two large calculations** (same day), about 550 KB: the notifications list (`lib/alertsList.js`) and Home's next
climb (`lib/nextClimb.js`), with what Get started asks (`lib/crewAsk.js`, `lib/partnerAsk.js`). Old and new gave the same answer on
60,000 made-up accounts, apart from the bugs fixed on the way.

**What is next:** nothing large is left to lift out whole. What remains in `App` is wiring, many short handlers, and the
builders of the bell's rows (`_kudosNotifs`, `_groupReqNotifs`, `_tripNotifs`…), about fifteen small lists that each read one
query. Move one when a change to it is wanted.
**Done looks like:** each area owns its state and handlers in its own file, and `App` wires them together. No
screen changes. **Size:** one small pull request per clean slice; the last three are a project each.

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
- **Rewriting the finished one-off scripts.** They are records. The few that were dangerous stop at their first line since 2026-12-24, and
  item 10 changes how the next one is written.

## What is good, and worth keeping as the model

- **Failed reads are treated as failures.** Almost every read keeps a separate "could not load" flag, so an
  outage does not look like an empty account. "Your contributions" was the exception that showed the rule, until 2026-12-24.
- **The type checker and linter are at zero**, with no "any" anywhere and every exemption explained.
- **Small, single-purpose modules with their own guard**, such as `lib/targetAsk.js`, `lib/fixFilter.js` and
  `lib/itineraryShape.js`.
- **The shared database helper for scripts** (`scripts/lib/supabase-env.mjs`): paced, paged, refuses a write
  that did not change exactly one row. Nine in ten job scripts that write use it.
- **Data jobs that save an undo file, then re-read to confirm.** It is the reason the lost Cascade Pass pin could be put back.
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
  superseded migrations, or were not bugs; the ones that were live were fixed on 2026-12-24.
- **Machine checks.** Size and shape of every app file; repeated code; unused exports and unused database
  functions; the import graph; what loads on first open; a statement-by-statement census of the migrations
  and of the 596 data-fix SQL files (20,734 statements; none updates or deletes without a condition); which
  job scripts can write to the database and with what protection.
- **Live checks.** The 1,000-row limit was measured against the production database on 2026-12-17 (five small
  reads). Climb names and stored pins were checked against the public nightly snapshot (2026-12-22 and
  2026-12-23), which needs no database access. Build times come from the last 60 runs of the build on GitHub.
- **Experiments.** ESLint was fed planted mistakes to see what it reports (item 5, done); a trial check was run on
  today's code and on the code from the day before a known crash (item 3, done); the alpine conditions function was
  run on a made-up forecast (item 1, done); two old measuring scripts were run as they are (item 12). Nothing was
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
