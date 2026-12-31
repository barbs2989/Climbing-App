# The System map and the agent team

Owner, 2026-12-26: *"a chart that shows how everything interacts within the app so that i can tell if there's
problems with things and you can automatically fix it in real time ... it needs to cover everything in the app"*,
then *"a team of agents that monitor this for me ... the team of agents would have a manager"*, *"i would like to
keep the reviewers they are important"* and *"use the correct models and effort per agent"*.

Three things, each small on its own:

1. **The map**: every part of the app and what each part needs. Read off the code; never stored.
2. **The health**: which parts are broken right now. Measured by the manager every 5 minutes, kept in three tables.
3. **The team**: a manager (a plain script), five specialists, a Senior engineer for what they are stuck on, and a Reviewer (background Claude sessions) that
   fix what they can without asking the owner, and set aside what they must never do alone.

The owner sees all three on the Review desk: `review.html#system` (`review/SystemMapSection.jsx`).

## 1. The map

| File | What it is |
|---|---|
| `lib/system-map-parts.mjs` | The PARTS, by hand: a screen, a piece of app code, a job, a group of tables, an outside service, a step from code to live. Each says which files, tables, functions, schedules, workflows and hosts belong to it, and which of the five specialists looks after it. |
| `scripts/build-system-map.mjs` | `buildSystemMap()` reads the code and works out the LINES ("a needs b"): which screen imports which code, which code reads which table or calls which function, which job talks to which service. No database, no network, about half a second. |
| `scripts/lib/vite-system-map.mjs` | Serves the result to the desk's build as `virtual:system-map`. |
| `scripts/check-system-map.mjs` | `npm run check:system-map`, in the build. Fails when anything in the app is on no part, or a part has no complete page. |
| `docs/system/<part id>.md` | HOW EACH PART WORKS, one page a part, written from the code (format: `docs/system/README.md`). |
| `lib/mini-markdown.mjs`, `review/SystemPage.jsx` | Read a page into plain data and draw it on the chart's side panel (*How it works*). |

**Nothing is generated into the repo.** An earlier draft committed the map as a JSON file under lib/ and failed the build when
it drifted; with twenty sessions adding files, every pull request would have had to regenerate it and they would
all have conflicted on it. The map is half a second of reading, so each reader does it: the desk's build, the
manager on every pass, the guard.

**When the guard fails**, something new is on no part: a table, a `lib/db-*.js` file, a background function, a
database schedule, a workflow, an outside host, a tab. File it under the part it belongs to in
`lib/system-map-parts.mjs`, or add a part. `npm run system:map` prints the map as an outline
(`-- --json` for all of it).

Two things can only be declared, and the guard holds each to the code:

- **`viaApp` on a screen.** `App` (ClimbMatch.jsx) holds most reads and hands them down as props, so the import
  graph says App needs every data file and each screen needs none. `viaApp` names the code a screen gets through
  App. The guard fails when App imports from a code part no screen claims, and when a screen claims one App does
  not import.
- **`needs` on a part**, with `needsWhy`. A database trigger that calls a background function, a script on the
  owner's Mac: connections no file in the app's import graph shows.

A screen-owned file that reads a table directly fails the guard ("reads the database around the app code"): the
map's middle column is only true if reads go through `lib/db-*.js`.

## 2. The health

Migration 0694. All admin-read, service-key-write; a climber's client reads and writes none of it.

| Table | Holds |
|---|---|
| `system_checks` | The latest answer of each test: one row per `(part, check_key)`, `ok`, and `since` (when it last changed between passing and failing). |
| `system_incidents` | One row per PROBLEM the manager decided is real: the part it started on, the specialist, the state, the steps the chart draws (`[{ step, at, note }]`), the fix's pull request, the Reviewer's verdict, why it waits for the owner. |
| `system_team` | One row: the Pause switch, the daily summary, the manager's heartbeat. |
| `app_errors.screen`, `.op` | New on 0399's table. `screen` is the tab the climber was on (`today`, `crew`, `route:planner`, `desk`); `op` is the read that failed (its query key) or one verb of the save that failed. New kinds `read` and `save`. |

`lib/system-health.mjs` turns those rows into what the chart colours. It is one pure function used by BOTH the
desk and the manager, so they cannot disagree: a part is **where a problem started** (red), **affected** because
something it needs is broken (amber), or working. The desk never draws a healthy chart from a failed read or a
stale manager: no heartbeat in 20 minutes puts a warning above everything.

What the app sends that it did not before: `lib/errorReport.js` now reports a read that failed after its retries
(`main.jsx`'s query cache `onError`) and a save the server refused or broke on (`lib/save.js`), with the screen
name. A refusal the app words for the climber ("you are sending these too fast") and anything that looks like no
signal are not reported. The Privacy Policy says so.

### What is tested

Every pass (5 minutes): each of the 105 tables answers (a `HEAD` for one row, with the service key, 120 ms apart);
a guest can read `routes` and `areas`; both file stores and the sign-in service answer; no phone notification has
sat unsent for 30 minutes; each job on the owner's Mac is loaded, ended cleanly and ran when it should; each of the
12 workflows passed its last finished run on main; the live site answers and serves main's latest commit.
Every third pass: each outside service answers (a plain client name, nothing about the owner or a climber).
Every sixth pass: each background function is deployed (an `OPTIONS` call; every one counts against the plan's
monthly allowance, which is why it is not every pass).

A screen or a piece of app code has no test of its own. It is judged by what devices report.

## 3. The team

`scripts/system-watch.mjs` is **the manager: a script, not an AI**. It costs nothing while nothing is wrong.
One pass: test, read the last hour of device reports, decide what is a real problem, move each open problem one
step, write the heartbeat. `--dry` measures and decides and writes nothing; `--no-agents` writes tests and
problems and starts nobody; `status` prints where things stand; `--selftest` runs the rules below on made-up
inputs (it is half of `check:system-map`).

| Agent | Looks after | Model, effort | Why that model |
|---|---|---|---|
| Screens | Every screen and the app code behind it; the app frame | opus, high | Finds a crash in dense code from a minified stack; its fix can go live without the owner. A different model from the Reviewer, so the review is an independent read. |
| Database | Tables, file storage, sign-in, live updates | fable, high | Writes migrations for the live database: the costliest thing to get wrong. |
| Jobs | Background functions, database schedules, the autopilot and the note runner | sonnet, medium | Reads a log, loads a job again or corrects a script. |
| Outside services | Weather, snow, fire, map tiles, lookups | sonnet, medium | Decides whether someone else's service is down or changed; usually ends by watching. |
| Release | Checks on main, the deploy, the live site | sonnet, high | Long logs, careful reading, then a small fix or a revert. |
| Senior engineer | What the team is stuck on, or what crosses areas; the manager gives it the next try | fable, high | Every job it gets is one the specialists could not solve. |
| Reviewer | Reads every fix before it can go live | fable, high | The last read before a fix reaches every climber. Never a weaker model than the agent it reads (the selftest holds this). |

A second attempt at the same problem always runs on the most capable model. The table is
`scripts/system-team/config.json`, with the reason beside each; the briefs are the `.md` files beside it
(`rules.md` goes to everyone).

### The steps of a problem

`noticed` → `assigned` → `cause_found` → `fix_written` → `in_review` → `checks` → `live` → `fixed`, with
`waiting_owner` → `approved` where the owner used to say yes. Since 2026-12-30 the manager accepts these itself
(`autoAccepts`; `approved_by` stays empty, so it never counts as the owner's yes to a commit), or marks them
`evidence.kept`: set aside, nothing asked (`keptBack`). Where this page says something waits for the owner, that is
now what happens; `"autoApprove": false` in `config.json` brings the waiting back. Agents move a problem only with
`scripts/system-incident.mjs` (`cause`, `fix`, `done`, `watch`, `owner`, `senior`, `review`), which refuses a move the
present state does not allow.

A problem is `noticed` until an agent starts on it, which can be a while: one problem at a time per specialist
(the Screens agent's area takes two, one correction and one new fix: below),
freshest first (`launchOrder`), four fixes a day, and never while this Mac is short of memory or, for an agent
that will build, already overloaded (the same limits as the note runner; the Reviewer only reads, so only memory
holds it back). The chart says
"Waiting for an agent" for it, not "The team is fixing this". No agent is started on a problem whose tests pass
again right now (a check another session has already put right): it is held, and closes once the pass has lasted.

When the Reviewer blocks a fix, the manager records a `sent_back` step and puts the problem back in the queue
for the same specialist, who is told what the Reviewer said and corrects the same pull request (a second block goes
to the owner). The chart keeps the Reviewer's reason on the card until the corrected fix is recorded.

A table that does not answer is asked once more, 2.5 seconds later, before the manager records it as failing: one
slow read on a busy Mac is not an outage, and the chart would otherwise show every part that reads it as hit.

### Handoffs: who has a problem, and how it passes on

What the first real run (2026-12-26) showed was slow or lossy, and what the manager does about each:

- **A report starts the next step at once.** `fix`, `review`, `owner`, `done` and `watch` leave a note beside the
  manager's state file and start its scheduled job (`launchctl kickstart`), so the Reviewer starts within a minute of
  a fix being recorded. Such a **handoff pass** measures nothing: it uses the last answers, opens and settles no
  problem, writes no heartbeat, and is taken only while the last full pass is under four minutes old.
- **Several steps in one pass.** A problem whose step is done moves straight to the next (reviewed, its checks read,
  merged): up to four moves, stopping as soon as nothing moved.
- **A correction goes back to the session that wrote the fix.** When the Reviewer sends a fix back, or its checks
  are red, the manager CONTINUES the writer's own session (`claude --bg --resume`) with the Reviewer's words in
  full (up to 1,200 characters), and does not start a cold one. If that session is already at it (the owner wrote to
  it), the problem is simply put in its hands. If it cannot be continued, a fresh session is started as before.
- **A session the manager gives up on is stopped, and an old brief says so.** A blocked session (held up by a
  usage limit or a prompt nobody answers, or waiting on the question it closed with) counts as ended, but it is
  still there with its brief. When the manager moves its problem on (set aside, to the owner, to the Senior
  engineer, to a new session, or a take-back given up) it stops that session (`blockedToStop`, `retire`:
  `claude stop`). A stopped session stays in `claude agents --all` and can still be continued: tried by hand on
  2026-12-30. `show` opens with NOT WAITING ON AN AGENT NOW when the problem is in a state where no report is
  accepted, and with NOT IN YOUR HANDS NOW when the manager's state file names another session for it (there a
  report WOULD be accepted, and would write over the newer session's work). The brief tells an agent to take
  either as: change and report nothing, say so, stop. (On 2026-12-27 a session hit a usage limit four seconds
  after it started; three days later one word woke it on its old brief, and it corrected a pull request the Senior
  engineer had been given, could report nothing, and held the Senior engineer back for an hour.)
- **A session continued with what a review found is a copy, and is told its model.** `claude --bg --resume` with
  flags starts a copy under a new id, which is the id the manager records; the session it was copied from is
  stopped if it is blocked. The copy is given `--model` and `--effort`, or it would run on Claude Code's default
  whatever its writer was. With NO flags the same command wakes a stopped session in place, with the options it
  was started with; that is how a session is continued after a usage limit (`wake`). Both tried by hand.
- **Held up by a usage limit is not an attempt.** A session that runs out of usage is blocked, and blocked counts
  as ended, so every session started while a limit lasted used up an attempt within a quarter of an hour; after two
  the problem left the team, and with `autoApprove` three such rounds set it aside. The manager now reads what
  Claude Code records about a blocked session (`blockedWhy`, `hitLimit`: it says "rate limited", and a session
  that asked a question is never taken for one). Such a session is stopped, the problem stays in its hands, and
  it is woken IN PLACE (`wake`: the same session, so a Reviewer keeps its token and a long limit leaves no pile of
  copies) after `limitRetryMin` minutes, then twice as long each time up to `limitRetryMaxMin` (`limitStep`,
  `outOfUsage`, `afterLimit`). The card says so while it lasts (`evidence.usage_limit`, read by the Review desk's
  `nextOf`); no step is written, because a step named "retry" starts the card's steps again. After
  `limitGiveUpHours` (a week) the problem goes the way of anything the team is stuck on. This holds for the
  session writing a fix and for the Reviewer. A session blocked by anything else is judged as before.
- **Finishing beats starting.** A fix that was sent back goes before any problem nobody has started on
  (`launchOrder`), and the limit of four a day counts problems the team took up BY ITSELF, not sessions
  (`fixesStarted`, `limitReached`): a correction is the same fix, and what the owner approved neither waits for the
  limit nor uses it.
- **An approved problem still waits for its specialist.** One problem at a time per specialist holds for approvals
  too. (Until 2026-12-27 it did not: eight approvals in a row started five sessions together and took the Mac's load
  to 500.)
- **The Screens agent's area takes two at once** (owner, 2026-12-30; `pairAreas` in `scripts/system-team/config.json`): one
  CORRECTION (the problem has a pull request already) and one NEW fix, never two of a kind (`busyFor`). Three finished
  fixes had waited behind new work until two of them no longer merged. The Senior engineer often makes the correction,
  and still does one job at a time over all areas. The memory, load and daily limits are the same. Empty the list to go
  back to one.
- **When the team is stuck, the Senior engineer takes over** (owner, 2026-12-26: "a senior engineer agent"). `toSenior` marks
  the problem (`evidence.senior`) and asks the owner for another try; `workerOf` then sends it to the Senior engineer
  instead of the agent that failed. A specialist hands on early with `senior <id>`. The problem keeps its area
  (`agent`), so `waitsForOwner` holds the same things for the owner, and `busyFor` keeps it to one job at a time and
  out of an area where a specialist is at work, a paired area excepted. (Until then an approved retry went back to the writer.)
- **Approving a fix the Reviewer blocked twice gives it one more try**, with the Reviewer's reason (`blockedAsIs`). Nothing is merged unless the Reviewer then agrees. If the pull request
  has changed since the block, it is read again instead.
- **A red check goes to whoever can fix what it tests.** `checkAgents` in `scripts/system-team/config.json` sends
  the walks of the screens to the Screens agent and the audits of what the catalog holds to the Database agent; the
  rest stay with the Release agent. `scripts/system-team/red-check.md` is added to that agent's brief.
- **Lighter agents.** A specialist links `node_modules` instead of installing, runs lint, type-check and the checks
  over what it changed, and lets the pull request run the full build; it waits for those checks and hands the
  Reviewer a green pull request, saying what it could NOT check. The Reviewer starts from that list.
- **A session that is written to after its last act answers in words and changes nothing**, and the Reviewer never
  writes any part of a fix. (The owner asked two finished sessions "are we done" and "so what now", and both began
  correcting the same pull request.)
- **The chart says who has it.** Each open problem's card says who has it now and what happens next (`nextOf`).

### The pages: how each part works

Every part has a page, `docs/system/<part id>.md` (owner, 2026-12-26: "document on the chart how everything works,
even the smallest details"): what it does control by control, the main things that happen step by step, its states
and limits with their real numbers, who may do what, everything it reads and writes, what else changes because of
it, what it does not do, and where its code is. Opening a part on the chart shows its page under *How it works*,
one section at a time. The desk fetches a page only when its part is opened (one small file each, so the desk does
not grow by 120,000 words), and draws it from plain data: nothing written in a page becomes markup or a link.

**What keeps them from going stale.** (1) The build: `check:system-map` fails when a part has no page, a section is
missing or empty, the page does not name something the map says the part holds, or a file path in it does not
exist. So a new table cannot be put on a part without that part's page saying what it is. (2) The rule: a pull
request that changes how a part works changes its page in the same pull request (CLAUDE.md, and the team's
`rules.md`). (3) The reader, below, which reads one part's code against its page, one part a day. The build
cannot tell whether a sentence is TRUE; only (2) and (3) can.

**What a page never says.** This repository is public and the desk's files are served publicly. A fault that would
let someone reach what is not theirs goes to the owner alone (`system-incident.mjs found`, a row only an admin
reads), and is written on the page as an ordinary rule once it is fixed.

### The reader, and the second reader

Once a day (`hunter.perDay`, which was three for a few hours; from `hunter.hour`, when this Mac is not busy. When it
is more than one, they are `hunter.gapHours` apart) the manager starts a session on `hunter.model` for ONE part of the map: it reads that part's code against
its page, `docs/system/<part id>.md`, looking for faults no test and no phone has shown. It changes nothing.

**Which part.** One that changed on main in the last three days goes first, the most changed one first, but never the
same part twice within three days; its brief lists the files that changed. Every third reading goes to the part
that has gone unread the longest, so the parts nobody touches are read too (`nextReading`, `changedParts`: a file
belongs to the part the map gives it, a migration to the parts whose tables it names).

**What it files.** Each finding it can SHOW (file, line, the exact case, what the climber sees or loses) is filed with
`system-incident.mjs found <part> "<title>" "<detail>"`: at most three a reading (counted per part over 20 hours, so
findings on other parts never block it), and never one that is open or was settled in the last 30 days. Its brief
lists what was filed on the part before.

**One reader's word is not enough** (owner, 2026-12-27: "is this the best process?"). A finding is filed as `noticed`,
and a second session, on another and never weaker model (`confirmer` in `scripts/system-team/config.json`), traces
each claim through the code itself. All the findings of one reading go to one session, once the first reader has
ended. It answers `confirm <id> yes|no <token> "<why>"`, which counts only with the token the manager gave it.
Yes: the finding waits for the owner, with what the second reader saw. No: it is closed with the reason, which stays
on the chart for a day. No answer from two sessions: it goes to the owner and says nobody confirmed it.

**On the chart** a finding measured nothing broken. One that waits for the owner is drawn on its own part and nothing
else: the parts that need it are not called affected, and it still counts as a working part (`isFinding()`). One
nobody has checked yet marks no part and is not counted as a problem (`unconfirmed()`); its card says *Being checked*.
Approving a finding starts the part's specialist, and the fix goes through the Reviewer like any other; one left
alone for 30 days is closed. The briefs are `scripts/system-team/hunter.md` and `scripts/system-team/confirm.md`.
`node scripts/build-system-map.mjs --part <id>` prints what the map knows about one part.

### The Tester

Owner, 2026-12-30: an agent whose job is to "go through the website browser and actually click through things and test
out every aspect of the app in small parts so that they can catch bugs or maybe things that look off UI or UX
improvements". The readers read code; the Tester (`tester` in `scripts/system-team/config.json`) uses the live app.

**Small parts.** `scripts/system-team/walks.json` holds the walks: each names the part it is on, whether it is done as a
guest or signed in, where it starts and what to try. The self-test fails when a screen of the map has no walk, so a new screen
gets one in the same pull request. Which is next: `nextWalk()`, the readers' rule on walks (what changed first, every
third the longest undone). `node scripts/system-tester.mjs walks` lists them with the day each was last done.

**Its browser** is `scripts/system-tester.mjs`: a separate Chrome with its own empty profile, never the owner's, driven
one command at a time (`open`, `look`, `shot`, `tap`, `type`, `back`, `offline`, `measure`, `close`). After each tap it says
what changed on the screen, or that nothing did, and what failed behind it. A person can use it the same way:
`node scripts/system-tester.mjs open --guest`.

**The live app is the one climbers use**, so every request passes `gate()` in `scripts/system-tester-gate.mjs`. It is
closed by default: reads pass; a save passes only when nobody but the walk's throwaway accounts can see the row; the rest
is answered 403 inside the browser and reported to the Tester as HELD, so that it does not call our refusal a fault. A new
table or function is therefore held until somebody adds it. Live channels are not connected and ads are not loaded. The
accounts come from `scripts/lib/ui-fixture.mjs`, hidden from partner search and Ranks before the first page opens.

**What it files** is a finding like a reader's, with `--seen broken|looks-off|better`: checked by the second reader (whose
brief gains `confirm-seen.md`), then the owner's to approve. `better` is one small refinement a walk at most, never a feature.

### What is decided in code, not by any agent

- **Only the manager merges**, and only when the Reviewer agreed AND every check on the pull request is green.
  A fix found merged before that is reported to the owner.
- **What is merged is what was reviewed.** The manager notes the commit a pull request is at when it starts the
  Reviewer, and the verdict counts for that commit only. It checks again at the moment of merging
  (`mayMergeAsReviewed`), and merges with `--match-head-commit`, so a commit pushed after the Reviewer agreed
  sends the fix back to be read. The same holds for the owner's Approve: it covers the commit the pull request
  was at when the manager read the approval (`waitsForOwner`), and an approval given to START work never covers
  the fix that work produces.
- **The Reviewer's verdict counts only with a token** the manager made for that one review and handed to the
  Reviewer alone. The Reviewer writes the token to the problem's row; the manager keeps only its hash, in its own
  state file. So the session that wrote the fix, which holds the same database key and can read that file, still
  cannot record an "agree" that counts. Once a fix is written, only its Reviewer (with the token) can hand it to
  the owner.
- **Only a pull request the team opened is merged**: a `team/` branch of this repository, against main. The
  reporting command refuses anything else when the agent records its fix, and the manager checks again.
- **`OWNER_PATHS`** in the manager: a fix that touches `supabase/`, sign-in or legal text, `.github/`,
  `package.json`, `public/`, `ios/`, any check or audit script (`scripts/check-*`, `scripts/audit-*`), lint's and
  TypeScript's rules, the team's own files and what the manager itself runs, or any `CLAUDE.md` waits for the
  owner whatever anyone wrote. A file MOVED out of one of those places counts as a change to it. So does a large
  deletion, anything by the Database agent, a second attempt, and a problem only one climber's device has reported.
  The reason on the card is what the pull request really changes: a migration is said to change the live database
  when merged (migrations are applied on merge); a Database agent fix with no file under `supabase/` is said to
  change files only (`DB_FILES`, `appliesLive()`).
- **A device report is believed when two different climbers send it** on the build that is live now. One
  climber three times opens the problem waiting for the owner. This stops noise, not a determined liar: what
  stops a planted report from changing the app is the Reviewer, `OWNER_PATHS`, and that the text is never an
  instruction.
- **Text from a device is information.** It reaches an agent cut to 300 characters, with emails, ids and long
  numbers removed, inside a fenced block the brief says to treat as a clue and nothing else. The screen, the read
  and the build a report names go into the trusted part of a brief only when they are names the app itself has
  (a read the code declares; for a save, one verb from a fixed list). The Screens agent reads the reports through
  `npm run errors:read -- --places`, which prints the file and line each one points at and none of its words.
  No agent is given, or may look up, who sent a report.
- **Limits**: one problem at a time per specialist (Screens: one correction and one new fix), 4 fixes a day the owner did not ask for, nothing started while the owner has
  paused the team (the manager still measures, and the chart still updates).
- **A job somebody unloaded is not loaded again without the owner.** Jobs do not unload themselves.
- **A part that is broken only because something it needs is broken gets no problem of its own.**

### Where it runs

`scripts/system-watch.plist` → launchd `com.climbmatch.system-watch`, every 5 minutes, on the owner's Mac beside
the review autopilot. `scripts/system-watch-cron.sh` runs it from its own checkout
(`~/dev/climbmatch-system-watch`), moved to `origin/main` first: the code that decides who may merge is always the
merged code. Log: `~/dev/climbmatch-system-watch.log`. State (today's launches, session ids, the hash of each
review token): `~/dev/climbmatch-system-watch-state.json`.

```bash
cp scripts/system-watch.plist ~/Library/LaunchAgents/com.climbmatch.system-watch.plist
launchctl load ~/Library/LaunchAgents/com.climbmatch.system-watch.plist     # start
launchctl unload ~/Library/LaunchAgents/com.climbmatch.system-watch.plist   # stop measuring too
cd ~/dev/climbmatch-system-watch && node scripts/system-watch.mjs status    # where things stand
```

### The fire drill

To show the whole loop works without waiting for something real to break: `scripts/drill/team-drill-target.mjs`
is one small function nothing in the app uses, `scripts/system-drill.mjs` tests it, and the workflow *Agent team
drill* (`team-drill.yml`) runs that test on main (on a change to the drill, or by hand; never on a pull request).
To hold a drill, plant a fault in the function through an ordinary pull request and merge it. The check goes red on
main; the manager opens a problem for it like any other red check; the Release agent has to find and fix it, the
Reviewer has to read the fix, and because the function is ordinary code in a place that is not owner-only, the
manager merges it by itself and confirms the check is green again. Nothing in the manager knows the drill exists.

### What it cannot see

- A screen that renders wrong without throwing. The browser guards and the walks cover that, and a red walk on
  main reaches the team through the Release agent.
- A fault only guests on one browser hit once: below the two-climber rule on purpose.
- Whether an outside service returns correct data. It tests that the service answers.
- Anything while the owner's Mac is asleep or off. The chart says how old the last run is.
- A crash on a build the live website is not serving now: an older copy a phone has kept, and the iPhone app's
  own build. Those reports are stored and `npm run errors:read` shows them; the team does not start on them.

### What the rules do not stop

Every agent runs as the owner's own user on the owner's Mac, with the same database key the manager uses. The
rules above stop an agent that is mistaken, or that a planted error report has talked into something: it cannot
get an unreviewed or changed fix merged through the reporting command or by writing to the problem's row. They
do not stop a session that set out to defeat them on purpose, by editing the manager's state file or its script
on disk. Nothing in the team does that, the Reviewer runs a stronger model than any agent it reads, and every
merge is listed on the chart with Take back.
