# App health and settings

These seven database tables hold what keeps the app running: crash reports from climbers' devices, the tests and problems behind the System map, a few server settings and secrets, and the record that limits how often background functions can be called.

## What it does

**`app_errors`: one failure a device reported.**

| Column | Meaning |
|---|---|
| `user_id` | the climber, empty for a guest |
| `kind` | `render` (a screen failed to draw), `error`, `rejection` (an uncaught failure), `read` (loading failed), `save` (saving failed) |
| `message` | 1 to 1,000 characters |
| `stack`, `component_stack` | where in the code, up to 4,000 each |
| `path` | the web address path, up to 300 |
| `build` | which version of the app, up to 80 |
| `user_agent` | the browser and device, up to 300 |
| `screen` | the screen, up to 40 |
| `op` | which read or save, up to 120 |
| `created_at` | when |

**`system_checks`: the latest result of each test.** One row per `part` and `check_key`: `label`, `ok`, `detail` (up to 400), `checked_at`, and `since` (when it last changed between passing and failing).

**`system_incidents`: one row per real problem.** `fingerprint` (identifies the same problem), `part`, `agent` (`screens`, `database`, `jobs`, `services`, `release`), `title` (up to 160), `detail` (up to 1,200), `evidence`, `state`, `steps`, `owner_reason` (why it waits for the owner), `fix_url` (a GitHub address), `review_verdict` (`agree` or `block`), `review_note`, `attempts`, `session_name`, and the times it was opened, updated, resolved, approved and taken back.

States: `noticed`, `assigned`, `cause_found`, `fix_written`, `in_review`, `checks`, `live`, `waiting_owner`, `approved`, `fixed`, `closed`. Only one unresolved problem per fingerprint.

**`system_team`: a single row.** `paused` (with who and when), `summary` (up to 2,000) and `summary_at`, `heartbeat_at` (when the manager last ran).

**`app_settings`: server settings as `key` and `value`.** The database code reads `screen_hook_url` (where to send content for screening), `push_hook_url` (where to send pushes), `push_open` (push for everyone), `push_cap_hour`, `push_cap_day` and `push_vapid_public` (the public push key).

**`app_secrets`: server secrets, as `key` and `value`.** `screen_hook_secret` and `push_hook_secret` sign calls from the database to functions. `push_vapid` holds the push key pair. No values appear in this page.

**`edge_rate_events`: one row per counted call to a background function.** `bucket` (which limit), `key` (a scrambled form of the caller or thing, never the raw value), `created_at`.

## Step by step

**A device reports a failure**
1. The app catches it. It ignores a few harmless browser messages. It skips failures that look like no signal for reads and saves.
2. It sends at most 10 per visit, never the same message twice, through `file_app_error()`.
3. The database drops a malformed report without an error, drops a repeat of the same message, path, screen and climber within 10 minutes, and saves the rest.
4. It then deletes reports older than 90 days.

**The manager watches** (`scripts/system-watch.mjs`)
1. It runs its tests and saves them in `system_checks`.
2. It reads the last hour of device reports.
3. It opens a problem when a test fails twice in a row, or devices report one. A report from only one climber waits for the owner.
4. It hands problems to agents and moves each along. A problem that stops recurring is marked `fixed` or `closed`.
5. It writes its heartbeat, and a daily summary.
6. Tests not run for two days are deleted.

**The owner acts** on the Review desk's System map: Approve a waiting fix (`approve_system_incident()`), ask to take a live one back (`take_back_system_fix()`), or pause the team (`set_system_team_paused()`).

**A function is limited.** Before acting, a background function counts recent rows for its limits. If over, or if the count cannot be read, it refuses. Otherwise it adds a row. About one call in fifty also deletes rows older than 8 days.

## States and edge cases

- Per hour, the database keeps at most 30 reports from one signed-in climber and 300 from all guests together. Extra ones are silently dropped.
- The desk reads the four health tables every minute, and all must answer or it shows none. It shows problems still open or resolved in the last 7 days (up to 200) and reports from the last day (up to 1,000).
- Approving something that is not waiting says "that fix is not waiting for approval".
- Without `screen_hook_url`, only the word list screens content. Without `push_hook_url`, pushes are queued but not sent.

## Rules

| Table | Read | Write |
|---|---|---|
| `app_errors` | admin | anyone, only through `file_app_error()`; admin may delete |
| `system_checks` | admin | service key |
| `system_incidents` | admin | service key; owner actions through two functions |
| `system_team` | admin | service key; the owner pauses through a function |
| `app_settings` | admin | service key |
| `app_secrets` | nobody but the service key and database functions | same |
| `edge_rate_events` | service key | service key |

"Owner" here means an admin who is not the automatic review account: "only the owner can approve a fix".

## Reads and writes

- `app_errors`: written by the app; read by the manager, the desk and `npm run errors:read`.
- `system_checks`, `system_incidents`, `system_team`: written by the manager; read by the desk.
- `app_settings`: read by the database when it screens content or queues a push; `send-push` writes the public key.
- `app_secrets`: read by the database to sign calls; `send-push` reads and creates the push keys.
- `edge_rate_events`: read and written by the shared limiter the background functions use.

## What else changes

- A failure on two climbers' devices can start an automatic fix.
- Pausing stops the team from starting new work.
- Deleting an account deletes its error reports. A climber's id in `approved_by`, `take_back_by` or `paused_by` is emptied.

## Limits and known gaps

- Guests can file error reports, so their text is untrusted. The 300-an-hour guest limit is shared, so a flood can crowd out real guest reports.
- `app_errors` is only trimmed when a new report arrives.
- The settings tables have no length limits.
- Not confirmed: which settings and secrets are present in the live project.
- Not confirmed: how often the manager is scheduled on the owner's computer from a file in the repository.

## Where the code is

- `lib/errorReport.js`: `reportError()`, `reportFailedRead()`, `reportFailedSave()`
- `scripts/system-watch.mjs`, `lib/system-health.mjs`
- `lib/db-admin.js`: `useSystemHealth()`, `setSystemTeamPaused()`
- `review/SystemMapSection.jsx`
- `supabase/functions/_shared/ratelimit.ts`: `allow()`
- `supabase/functions/send-push/index.ts`
- `SUPABASE_SCHEMA.sql`; `SUPABASE_FUNCTIONS.sql`: `file_app_error()`, `is_owner()`, `push_enqueue()`, `screen_after_insert()`
- `docs/codebase/system-map.md`
