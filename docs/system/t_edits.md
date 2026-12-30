# Edits and review

Climbers can suggest changes to climb and area pages. Every suggested edit is checked before it goes on a page. This part is twelve database tables that hold the suggestions, the flags, the locks, the research record, the AI's verdicts and the check-ins at the base of a climb.

Words used here: an **admin** is the owner's kind of account. A **reviewer** is a climber an admin named to work the Review desk. The **review bot** is the AI's own account.

## What it does

### `contributions`

One row is one thing a climber sent.

| Columns | What they mean |
|---|---|
| `id`, `created_at` | The row and when. |
| `route_id` or `area_id` | What it is about. |
| `kind` | What it is, for example `field` (a page edit), `new_route`, `new_area`, `photo`, `pair`, `sun`, `area_warning`, `area_placement`, `wall_order`. |
| `field`, `value` | Which detail and the suggested content (at most 20,000 characters). |
| `contributor` | The sender's account id, as text. |
| `status` | `pending` (default), `approved`, `rejected`. |
| `reviewed_by`, `reviewed_at`, `review_note` | Who decided, when, and why. |
| `applied_value` | The value used instead, if the reviewer changed it (20,000). |
| `reason` | The sender's explanation (1,000). |
| `prior_value`, `prior_column` | What the page and the database held before, so an approval can be undone. |
| `challenges_lock` | The edit is against a locked detail. |
| `result_id` | The new climb or area made by an approved proposal. |

Shape rules in the database: an area edit may only touch `blurb`, `approach`, `approach_min`, `parking_note`, `parking_pin`, `rock`, `aspect`, `season_months`, `elevation_ft`. A warning has a kind (`closure`, `nesting`, `loose_rock`, `fixed_gear`, `road`, `other`), one line of 10 to 400 characters, and dates no more than 180 days apart. A pairing note is at most 280. A wall order lists 2 to 1,000 climbs. A photo address must be secure.

### `contribution_fields`

The list of editable details: `form_key`, `column_name`, `is_prose`, `is_gear`, `label`.

### `contribution_sends`

One row each time a non-admin sends a page edit: `id`, `user_id`, `sent_at`. It counts sends for the daily limit. Rows over 2 days old are cleared.

### `contribution_standing`

A climber's record: `user_id`, `status` (`ok`, `warned`, `restricted`, `banned`), `strikes`, `until` (only when restricted), `reason`, `last_strike_at`, `set_by`, `set_at`.

### `route_flags`

"Something here looks wrong": `id`, `route_id`, `field` (optional), `section` and `fields` (the part of the page a flag covers and the details in it, optional), `note` (1 to 1,000), `reporter`, `status` (`open`, `fixed`, `dismissed`), and who resolved it, when and why.

### `route_field_confidence`

The lock on a detail: `route_id`, `field`, `level` (`high`, `medium`, `low`), `reason`, `set_by`, `set_at`. `high` is locked. An empty `set_by` means research set it.

### `route_field_evidence`

The research record: `route_id`, `field`, `value`, `method` (`agree-2`, `official-1`, `measured`, `single-source`, `owner`), `level` (`locked`, `locked-1src`, `unconfirmed`, `disputed`), `evidence`, `history`, `expires_at`, `batch`, `set_at`.

### `review_ai_verdicts`

What the AI concluded about one edit or flag: `item_kind` (`contribution` or `flag`), `item_id`, what it was about, `item_hash` (to notice a later change), `current_value`, `suggested_value`, `ai_value`, `verdict` (`agree`, `disagree`, `partly`, `unsure`), `confidence` (`2-source`, `1-source`, `none`), `sources`, `reasoning` (1 to 1,200), `model`, `checked_at`, and `auto_action` (`approve`, `approve_ai_value`, `turn_down`, `fix_flag`, `dismiss_flag`, `approve_proposal`, `reject_proposal`, `needs_owner`), `auto_note` (600), `auto_at`, `auto_hash`.

### `review_worklist`

Findings from data audits for the owner: `audit`, `item_key`, `route_id`, `area_id`, `title` (300), `detail` (4,000), `found_at`, `last_seen`, `status` (`open`, `done`, `ignored`), `resolved_by`, `resolved_at`, `note` (1,000).

### `data_team_activity`

What the data team's agents did, one row per finished step (0695): `at`, `kind` (`stage`, `scoreboard`, `lesson`), `batch`, `line`, `stage`, `status` (`ok`, `preview`, `parked`, `failed`), `state`, `discipline`, `counts`, `detail` and a short `note`. A log: nothing acts on it.

### `review_bot_accounts`

`user_id`, `added_at`: which accounts are the AI.

### `route_base_checkins`

"I am standing at the base": `route_id`, `user_id`, `lat`, `lng`, `accuracy_m`, `samples`, `fixed_at`, times. One per climber per climb.

### `route_base_pin_changes`

The history of a climb's Base map pin from check-ins: `route_id`, `action` (`placed`, `moved`, `held`), `climbers`, `total`, `lat`, `lng`, `moved_m`, `previous`, and for a held one `resolved_at`, `resolved_by`, `resolution` (`applied`, `kept`).

## Step by step

**A page edit**

1. The climber sends it. Database triggers (automatic steps) force `pending`, check the daily limit, the lock and the format.
2. A newer waiting edit of the same detail by the same climber replaces the older.
3. The climber may take a waiting edit back.
4. A reviewer approves (optionally changing the value) or turns down with a reason of at least 10 characters. A turn-down is a strike unless the reviewer switches that off, or the edit challenged a lock.
5. Approval writes the page, locks the detail, updates the research record and notifies the sender.
6. An approval can be taken back, restoring the earlier value.

**The autopilot**

1. A scheduled job on the owner's computer runs hourly. It asks an AI to research each waiting item online, then a second pass to check its sources.
2. With two sources it approves, turns down or closes a flag. One source gets a deeper search; still one, or unsure, is left as "needs you".
3. It never approves a removal or an edit against a lock.

**Flags**: at least 5 characters. Flagging the same detail again updates your open flag.

**Check-ins**

1. The app sends the phone's position. The database checks accuracy (50 m or better), age (7 days at most), closeness, that it is not the trailhead, travel speed, and 40 a day.
2. Spots within 25 m are grouped. A group is confirmed with at least 3 climbers and more than half of them.
3. A confirmed spot places or moves the Base pin. If it is over 200 m away, or the pins are locked and disagree, it is held for an admin.

## States and edge cases

- Daily limits: page edits 5 (account under 7 days old) or 20; new climbs and areas 2 or 5; warnings 5; flags 5. Admins are not limited.
- Strikes: 1 or 2 is a warning, 3 restricts for 90 days, 5 bans.
- A locked `name`, `discipline` or `rockStyle` cannot be edited, only flagged. Other locked details need a reason of 10 characters.
- A check-in refusal is an answer, not an error.

## Rules

| Table | Read | Write |
|---|---|---|
| `contributions` | Approved rows, photos, pairings and sun votes: anyone. Others: sender or reviewer. Warnings: sender or reviewer. | Signed-in, as yourself; no direct change; delete your own photo, pairing or sun vote; the owner any |
| `contribution_fields` | Anyone | Database changes only |
| `contribution_sends`, `route_field_evidence`, `review_bot_accounts` | No client | Database functions or the service key |
| `contribution_standing` | Own or admin | Functions only |
| `route_flags` | Own, admin, reviewer | Functions only |
| `route_field_confidence` | Anyone | Functions only (`set_route_field_confidence()`: admin, not the bot) |
| `review_ai_verdicts` | Admin, reviewer | Service key |
| `review_worklist` | Admin | Admin functions, service key |
| `data_team_activity` | Admin | Service key |
| `route_base_checkins` | Own | Check-in function; delete your own |
| `route_base_pin_changes` | Admin | Functions only |

The **service key** is the server's master key. Only an admin approves a lock challenge or a removal, or takes back an owner's approval. Suspended or banned accounts cannot send; a contributing restriction stops page edits, new climbs and areas, and area warnings.

## Reads and writes

- All twelve tables.
- `routes` and `areas`: approvals and check-in pins write them.
- `moderation_actions` records decisions; `user_notices` tells climbers.
- The autopilot (`scripts/review-autopilot.mjs`), `scripts/review-verdicts-write.mjs`, `scripts/review-worklist-load.mjs`; research tools write the evidence table.

## What else changes

- A research lock puts a `high` lock on the matching detail; removing it lifts a research lock.
- Contribution points and ranks use approved edits and check-ins.
- Deleting an account: approved page edits stay with the name and reason removed; the rest of their contributions, their flags, standing and check-ins go. Removing check-ins recalculates the pin.
- Deleting a climb removes its rows here.

## Limits and known gaps

- A pin already moved is not necessarily moved back when check-ins are withdrawn: a move only happens on a confirmed spot.
- Not confirmed: whether the autopilot's schedule is installed and running.

## Where the code is

- `lib/db-contributions.js`: `submitContribution()`
- `lib/db-moderation.js`, `lib/db-admin.js`, `lib/db-social.js`: `checkInAtRouteBase()`, `useRouteBaseCheckins()`
- `review/ReviewDesk.jsx`
- `scripts/review-autopilot.mjs`, `scripts/review-autopilot.plist`, `scripts/lib/review-ai.mjs`, `scripts/lib/research-ledger.mjs`, `scripts/review-bot-setup.mjs`
- `SUPABASE_FUNCTIONS.sql`: `guard_field_contribution()`, `guard_contribution_status()`, `approve_field_contribution()`, `apply_route_base_consensus()`
