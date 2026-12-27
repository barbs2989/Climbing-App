# Checks on main

A workflow is a job GitHub runs automatically. These twelve check the code before it is merged and check the live app afterwards. A "red" one means a test failed.

## What it does

The thirteen workflows: `build-check.yml`, `render-guards.yml`, `zero-state.yml`, `silent-reverts.yml`, `area-count-drift.yml`, `rappel-length-drift.yml`, `state-snapshots.yml`, `trailhead-direction-shape.yml`, `ops-status.yml`, `live-site-check.yml`, `deploy-drift.yml`, `team-drill.yml`, `private-data.yml`.

Times below are UTC.

| Workflow | When | What it checks | What red means |
|---|---|---|---|
| `build-check.yml` | every pull request to main | see below | the change should not be merged |
| `render-guards.yml` | every 4 hours at :10, and by hand | a browser drives the app | a screen is broken or unreadable |
| `zero-state.yml` | pull requests (not data or docs only), every 4 hours at :15, by hand | the app as a brand-new account | an empty screen is wrong |
| `silent-reverts.yml` | every push to main | the last 120 commits | a later change removed earlier work without saying so |
| `area-count-drift.yml` | daily 07:20 | catalog consistency | stored counts or names are wrong |
| `rappel-length-drift.yml` | daily 08:20 | rappel distances against rope length; non-rack gear in the rack | route data is wrong |
| `state-snapshots.yml` | daily 09:17 | builds the offline state files | the nightly files are old |
| `trailhead-direction-shape.yml` | daily 08:40 | trailhead directions end at the trailhead | directions describe the walk, not the drive |
| `ops-status.yml` | after the others finish, daily 16:05, by hand | gathers what is red | it could not report |
| `live-site-check.yml` | every 6 hours at :40 | walks the published site | the live app is broken |
| `deploy-drift.yml` | every 30 minutes | the live site is the latest code | publishing has stalled or the site is down |
| `team-drill.yml` | a change to the drill, or by hand | a small practice function | a drill is running, or the drill code is broken |
| `private-data.yml` | a pull request or a merge that touches `supabase/`, and by hand | made-up climbers in a throwaway copy of the database try to read, change, delete or forge each other's data | someone can reach what is not theirs, or cannot finish a journey |

## Step by step

A pull request:

1. `build-check.yml` runs two jobs. A newer push cancels the older run.
2. Side checks: no two pull requests claim the same database change number; no popup shows a failed read as an empty account; a merge did not drop what either side added. If database changes or certain data files changed, guests can still read what they should; if database changes, phone notifications reach only who they should.
3. Build job: no name is used that does not exist (`check:refs`), then the full build, which first runs 168 small guard scripts.

The browser checks (`render-guards.yml`), each its own job:

- popups scroll on their own, keep their close button and fill a phone;
- every screen renders;
- no control reads as two words glued together;
- the climb anniversary notice still appears;
- no paragraph sits in a small chip;
- every filled-in route field shows somewhere;
- the peak summary says only what its routes agree on;
- nothing runs off a 390px phone or 1280px desktop;
- a selected control says it is selected;
- tick-list rows are correct;
- an outage does not look like an empty account;
- a real signed-in account works;
- a message from a second account arrives;
- accessibility rules (WCAG 2.2 A and AA);
- no blue text on a blue box.

Nightly data checks: `area-count-drift.yml` also looks for duplicate routes, the same place filed twice, sort labels in area names and areas named only by type of climbing.

The live check: walk the published site; if it fails, wait 120 seconds and walk again; two failures mean production is broken.

## States and edge cases

- A browser check that fails because the database is down or very slow is marked "inconclusive" with a warning and passes.
- `zero-state.yml` fails if it has no database settings, except on automated dependency updates, where it warns and passes.
- Time limits run from 5 minutes (drill) to 120 (offline files).
- `deploy-drift.yml` allows 45 minutes before calling the site behind.

## Rules

- `ops-status.yml` keeps one GitHub issue labelled `ops-status`: opened when something is red, commented when the set of red checks changes, closed when all pass.
- Scheduled and push checks do not stop a deploy. The deploy runs its own build.
- The team's manager turns each red workflow on main into its own problem. Screen walks go to its Screens agent, catalog audits to its Database agent, the rest to its Release agent.

## Reads and writes

Most browser and data checks read the live database with the public key. Some sign in with test accounts. The signed-in and message checks can write test data as those accounts. `state-snapshots.yml` writes its files to GitHub's cache. `ops-status.yml` writes the issue. Screen text from some walks is uploaded as a run file.

## What else changes

A red check on main can start a repair by the agent team. `state-snapshots.yml` supplies the files the next deploy ships.

## Limits and known gaps

- Scheduled checks run hours apart, so a fault can sit live until the next one.
- A green check on a pull request does not include the browser walks, apart from the zero-state one.
- Finishing `build-check.yml` or `team-drill.yml` does not itself start `ops-status.yml`; it reads them the next time it runs.
- Not confirmed: which of these GitHub requires before a merge; that is a repository setting.

## Where the code is

- `.github/workflows/` – one file per workflow above.
- `package.json` – `build:guards`; `scripts/run-build-guards.mjs` runs them, up to 8 at once, and lists every failure.
- `scripts/ci-db-inconclusive.mjs`, `scripts/ops-status.mjs`, `scripts/check-deploy-drift.mjs`, `scripts/system-drill.mjs`.
- `docs/guards/README.md` – notes on each guard.
