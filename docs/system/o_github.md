# GitHub

GitHub is the outside service that holds the app's code, runs the automatic checks on it and hosts the live website. Its programming address is used to ask questions about that: what is the newest code, and what is live.

## What it does

| Address | What we ask it | Who asks |
| --- | --- | --- |
| `api.github.com` | The newest change on the main line of the code, and the newest website publication | The Review desk's health strip, in the owner's browser |
| `api.github.com` | Publications, their success or failure, and how far the live one is behind | The deploy drift check, `scripts/check-deploy-drift.mjs` |
| `api.github.com` | Open change requests (pull requests) and the files each adds | `scripts/check-migration-claims.mjs`, to catch two changes using one database change number |

Other scripts reach GitHub through its command-line program `gh`: the status report, the team manager (which also merges approved fixes and starts checks) and the worktree cleaner.

**What we send:** the project's repository name and, for scripts, an access token. Nothing about any climber.

Besides answering questions, GitHub publishes the built website after each merge to the main line, and runs the scheduled checks.

## Step by step

**The desk's "LIVE SITE" box**
1. The owner opens the Review desk.
2. The browser asks for the newest change and the newest publication, with no token.
3. It shows "serving the latest main" or "behind main (deploy, date)".

**Publishing**
1. A change is merged.
2. The deploy workflow builds the site and publishes it to GitHub Pages.
3. The drift check, every 30 minutes, looks for code that has waited more than 45 minutes to go live.

**Scheduled work**

| Workflow | When (UTC) |
| --- | --- |
| Deploy drift | every 30 minutes |
| Render guards | every 4 hours, at :10 |
| Zero-state check | every 4 hours, at :15 |
| Live site check | every 6 hours, at :40 |
| Daily: area counts, state snapshots, rappel lengths, trailhead shape, status report | once each |

## States and edge cases

- The desk keeps its health answers for 5 minutes.
- If GitHub does not answer, the box reads "couldn’t check". If there is no publication, "no deployment found". It turns amber when the site is behind and the newest change is over an hour old.
- The drift check counts only a publication that succeeded.
- The migration check fails, rather than passes, when it has no token or cannot read.
- The team manager keeps the last answer for a workflow GitHub would not answer about.
- Climbers see nothing when the API is down; only the desk and the scripts use it. A GitHub Pages outage would affect the site itself.

## Rules

- Tokens are read from `GITHUB_TOKEN` or `GH_TOKEN`, or from the `gh` program's own sign-in. No token is in the app.
- Only the owner or a reviewer reaches the desk.
- No charge or plan limit is stated in the code.

## Reads and writes

No database table is used for GitHub. The team manager on the owner's Mac also tries `api.github.com` to see that it answers, and raises a problem only after 25 minutes of failing.

## What else changes

A merge changes the live site. A red scheduled check is picked up by the status report and the team.

## Limits and known gaps

- The desk's browser requests are unsigned, so GitHub's limit for unsigned requests applies.
- Not confirmed: the size of that limit; the code does not state it.

## Where the code is

- `lib/db-admin.js`: `useDeskHealth()`
- `review/DeskSections.jsx`: `HealthStrip()`
- `scripts/check-deploy-drift.mjs`, `scripts/check-migration-claims.mjs`
- `scripts/ops-status.mjs`, `scripts/system-watch.mjs`, `scripts/clean-worktrees.mjs`
- `.github/workflows/deploy.yml`, `.github/workflows/deploy-drift.yml`
