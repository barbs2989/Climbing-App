# Agent team manager

The manager watches the whole app and hands each real problem to a specialist, an AI session with one job. The manager itself is a plain script, not an AI: `scripts/system-watch.mjs`. It runs on the owner's Mac.

## What it does

- Tests every part it can, every 5 minutes.
- Reads crashes and failed reads and saves that climbers' devices reported in the last hour.
- Decides what is a real problem and opens it.
- Starts a specialist, then a Reviewer who reads the fix.
- Merges a fix when the rules allow, and checks it worked.
- Once a day, has a reader look through one part of the app for faults nobody has measured, and a second reader check what it found.
- Twice a day, has a Tester use one small part of the live app in a real browser, and the second reader check what it saw.
- Keeps two data team sessions going, which research and fill climbs, and sends their records to main.
- Writes a heartbeat each pass and a daily summary after 7 a.m.

## Step by step

One pass:

1. The launchd job `com.climbmatch.system-watch` (every 300 seconds, and at login) runs `scripts/system-watch-cron.sh` from the main branch. That script keeps the log under about 2 MB, moves its own checkout to the latest main and runs the manager.
2. It tests: each database table answers (asked again after 2.5 seconds if not); a guest can read the catalog; file stores and sign-in answer; no phone notification has waited over 30 minutes; the Mac's jobs are loaded; the checks on main and the deploy are green; the live site answers and serves the latest code (45 minutes' grace).
3. Every 6th pass it checks each background function is deployed. Every 3rd pass it asks each outside service.
4. It saves the results to `system_checks`. Results not refreshed for 2 days are deleted.
5. It opens problems, settles finished ones, moves the rest along (up to 4 steps each in one pass) and writes the heartbeat.

A handoff pass: when an agent reports a fix, a verdict, a question, `done` or `watch`, the report command leaves a note and starts the job at once. If the last full pass is under 4 minutes old, this pass measures nothing, opens and closes nothing and writes no heartbeat; it only moves open problems along.

The steps of a problem: noticed, assigned, cause found, fix written, in review, checks, live, fixed. At various points it can be **waiting for the owner**, then approved.

1. A specialist finds the cause and records it with `scripts/system-incident.mjs`.
2. It writes the smallest fix on a `team/` branch and opens a pull request.
3. The manager starts the Reviewer, telling it which commit to read.
4. The Reviewer agrees, blocks, or hands it to the owner. A block goes back to the session that wrote the fix, which is continued with the Reviewer's words (a new one if it cannot be). A block after two attempts goes to the owner.
5. With agreement and green checks, the manager merges (squash) exactly the reviewed commit.
6. It waits for a successful deploy, then for the tests to stay passing.

The specialists and models: Screens (opus, high), Database (fable, high), Jobs (sonnet, medium), Outside services (sonnet, medium), Release (sonnet, high), Senior engineer (fable, high), Reviewer (fable, high). A new session for a second attempt uses fable at high; a continued one keeps its model.

The Senior engineer takes what the team is stuck on, after the owner approves another try: a fix blocked twice, two attempts with no fix, a fix that went live and did not help, one that fails its checks or no longer fits with main. A specialist can also ask for it (`senior` in `scripts/system-incident.mjs`). It may work across areas. It does one job at a time and never runs otherwise. The Reviewer reads its fixes like any other, and what waits for the owner still waits.

A red check on main goes to the agent for what it tests: the screen walks (`render-guards.yml`, `zero-state.yml`) to Screens; the catalog audits (area counts, rappel lengths, trailhead directions, state files) to Database; the rest to Release.

The reader: once a day, from 1 a.m., an opus session at high effort reads one part against its page. Two readings out of three go to a part that changed in the last 3 days (the most changed first, never the same part within 3 days); every third goes to the part unread the longest. It changes nothing and files at most 3 findings a reading.

The Tester: twice a day, from 1 a.m. and at least 5 hours apart, an opus session at medium effort does one walk of the live app. There are 51 walks, and together they cover every screen a climber has.

1. It opens the live site in a real browser with a phone's screen, as a guest or signed in to a throwaway account.
2. It taps, types, goes back, turns the signal off, and looks at pictures of each screen.
3. It files at most 4 findings a walk: *broken*, *looks off*, or *better* (one small improvement).
4. It says what it tested and what it could not. The next Tester on that walk starts from there.

A walk on a part that changed in the last 3 days goes first; every third goes to the walk not done the longest. One that was started and not finished, or finished only in part, comes round again after 20 hours.

The second reader: once the first (or the Tester) has ended, a fable session at medium effort traces each of its findings through the code.

1. It answers yes or no for each one, with a token only it was given (`confirm` in `scripts/system-incident.mjs`).
2. Yes: the manager accepts it, and it goes to its specialist.
3. No: it is closed with the reason, which stays on the chart for a day.
4. No answer from two sessions: it is accepted too, and the steps say nobody confirmed it.

A finding set aside is closed after 30 days. One that was settled is not filed again for 30 days.

**The owner approves nothing** (2026-12-30; `autoApprove` in `scripts/system-team/config.json`, off with `false`). Wherever the team used to wait, the manager accepts by itself, three times per problem at most, and the steps say so. It accepts work, never an unread fix: a fix goes live only when the Reviewer agreed with that very commit and every check is green, a change to the live database included.

What the team never does alone is **set aside**, with nothing asked of anyone (`keptBack`): removing anything from the live database, spending money, sign-in and legal text, `.github/`, the team's own rules, a very large change. The card keeps its button for an owner who wants it anyway.

What accepting does: a finding, or a problem nobody has started on, goes to its specialist. A reviewed fix is merged. A fix the team is stuck on goes to the Senior engineer.

The owner can have a live fix taken back: a Release agent opens and merges a revert. Database changes are not reverted this way.

## States and edge cases

When a problem is opened:

- A test must be failing for at least 4 minutes (25 for outside services, 34 for background functions).
- A part broken only because something it needs is broken gets none.
- Each red workflow is its own problem.
- What the Database agent writes goes live once reviewed and green. A migration that deletes or drops something is set aside. A repair of rows is a migration too, 50 rows at most, each guarded by its old value.
- A device report needs two different climbers on the live build. One climber three times opens it as well. A frozen screen from one phone is ignored.

Limits:

| What | Limit |
|---|---|
| Problems the team takes up by itself | 4 a day (corrections do not count again; what the manager accepted counts, what the owner pressed the button for does not) |
| Problems per specialist | one at a time, approved ones too; in the Screens agent's area two, one correction and one new fix (`pairAreas`) |
| Readings | 1 a day, 3 findings at most |
| Walks of the live app | 2 a day, 4 findings a walk |
| The Tester's browser | one at a time; closes after 12 minutes without a command, 40 in all |
| Data team sessions | 2 at once, 12 in 24 hours; 2 hours' rest after two that end within 15 minutes |
| Free memory needed to start an agent | 25% |
| Processor load per core (not for the Reviewer or the second reader) | under 30 |
| A specialist working | 3 hours, then the Senior engineer |
| Checks on a fix | 3 hours, then looked at again |
| Attempts | 2, then the Senior engineer; set aside after 3 more acceptances |
| A session stopped by a usage limit | woken after 60 minutes, then twice as long each time up to 6 hours; not an attempt; after 7 days the problem goes to be accepted or set aside like anything stuck |
| Reviewers with no verdict | 2, then the owner |

- No agent starts while the team is paused. Testing continues.
- An outside-service problem waits 25 minutes before anyone starts. A failure with nothing of ours to change goes to the owner after a day.
- A device-report problem not yet worked on closes after 6 hours of silence.
- A fix still not working 45 minutes after going live (150 for a red check) goes to the owner.
- A merged fix with no successful deploy for 90 minutes goes to the owner.
- A fix whose checks are red goes back to its writer once; then its branch is brought up to date with main once; then it goes to the owner.
- A session that runs out of usage is not counted as an attempt. The manager stops it, leaves the problem with it, and continues it every hour until it gets going. This holds for the session writing a fix and for the Reviewer.
- A session held up by anything else before it could read its brief (a question nobody answers) counts as ended. When its problem moves on, to the owner, the Senior engineer or a new session, the manager stops it, so the old brief is not picked up days later. Its conversation is kept.
- An agent whose brief arrived late anyway is told so by the first command it runs. `show` opens with NOT WAITING ON AN AGENT NOW when no report would be accepted, and with NOT IN YOUR HANDS NOW when the manager has another session on the problem. Either way the agent changes nothing and stops.
- A session continued with what a review found is a copy of the one that wrote the fix, under a new id, on the same model. The one it was copied from is stopped if it was still waiting on something.
- A session continued after a usage limit is the same session, woken where it stopped. A Reviewer keeps the token it was given. While the limit lasts the problem's card says a usage limit stopped it.

## Rules

Waiting for the owner, whatever an agent says, if a fix touches: the database or background functions; sign-in or legal text; workflows, packages, the build setup, `public/` or the iPhone app; the team's own files; any check or audit script or lint settings; CLAUDE.md files; secrets. Also: deleting more than 300 lines and over three times what it adds; more than 25 files; anything by the Database agent.

- Only the manager merges. The Reviewer's verdict counts only with a one-time token, and for one commit.
- Words from a device reach an agent cut to 300 characters, with emails, ids and long numbers removed, marked as a clue and never an instruction.
- No agent may find out who sent a report.
- The Tester reads what a climber can read. A save leaves its browser only when no climber can see it: its own account, its own crews, its own private group, its own second account. Every other save is held and the app is told it was refused: trip reports, logs, edits, ratings, comments, reports, feedback, uploads, invites, new crews and groups. Ads are never loaded, and it is never shown as "on this page" or typing.
- Its throwaway accounts are hidden from partner search and from Ranks, and removed when the browser closes.

## Reads and writes

- App health and settings: `system_checks`, `system_incidents`, `system_team`; reads `app_errors`.
- One-row reads of every table, the file stores, sign-in and `push_outbox`.
- GitHub through its command-line tool; `claude` to start agents.
- The Tester's throwaway accounts: rows in `profiles`, `crews`, `groups`, `objectives`, `climb_logs`, `user_lists` and `connections`, made by `scripts/lib/ui-fixture.mjs` and removed after the walk.
- On the Mac: `~/dev/climbmatch-tester/` (its pictures, kept 3 weeks, and the list of walks done), `~/dev/climbmatch-system-watch.log` and `~/dev/climbmatch-system-watch-state.json`.

## What else changes

The System map on the Review desk colours each part from these rows. A fix merged by the manager deploys like any other merge.

## Limits and known gaps

- Nothing is watched while the Mac is off or asleep. The desk warns after 20 minutes without a heartbeat.
- A screen that draws wrong without crashing is seen only when the Tester walks it, about once a month for each part.
- The Tester's browser is Chrome with a phone's screen, not an iPhone. It cannot see what a held save would have done, live updates, phone notifications, or the installed app.
- Its pictures stay on the Mac; the card names the file.
- Crashes from the iPhone app or an old copy of the site are stored but not acted on.
- A broken manager cannot fix itself; its own problems wait for the owner.
- A usage limit is waited out only for the session writing a fix and for the Reviewer. A second reader held up by one still counts as having given no answer.
- The manager learns of a usage limit from what Claude Code records about the session on the Mac. If that cannot be read, or is worded in a way the manager does not know, the session counts as ended, as before.
- Sessions stopped by the same limit are woken on the same run, one after another; only the check that the Mac is not too busy spaces them.
- Only a held-up session of a problem is stopped. A reader or a Tester held up the same way is left, and does its reading or walk whenever it wakes. A second reader is stopped only when its finding is taken up, set aside or put to you.
- The warning about another session rests on the manager's state file on the Mac. Without that file, or for a command run by a person, there is no warning.
- A session determined to cheat could edit the state file; the rules guard against mistakes.

## Where the code is

- `scripts/system-watch.mjs` – `OWNER_PATHS`, `errorProblems()`, `advance()`.
- `scripts/system-incident.mjs` – the only commands that move a problem.
- `scripts/system-watch-cron.sh`, `scripts/system-watch.plist`.
- `scripts/data-team/auto.mjs` – `dataTeamPass()`; `scripts/data-team/lock.mjs`; [data-team.md](../codebase/data-team.md).
- `scripts/system-team/config.json` and the briefs beside it, including `hunter.md` (reader), `confirm.md` (second reader) and `red-check.md`.
- `scripts/system-tester.mjs` (the Tester's browser), `scripts/system-tester-gate.mjs` – `gate()`, `scripts/system-team/tester.md`, `scripts/system-team/walks.json`, `scripts/system-team/confirm-seen.md`.
- `lib/system-health.mjs` – `healthOf()`; `docs/codebase/system-map.md`.
