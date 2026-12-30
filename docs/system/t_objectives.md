# Objectives and saved places

An objective is a climb someone says they want to do. This part is four database tables: objectives, the day someone hopes to do one, areas they bookmarked, and the climbing lists they chose to show on Home.

## What it does

### `objectives`

One row is one climber wanting one climb.

| Column | What it means |
|---|---|
| `user_id` | The climber. |
| `route_id` | The climb. The database does not check that this climb exists. |
| `created_at` | When it was saved. Shown as "Saved" and used to sort "Recently added". |
| `revived_at` | Set when the climber taps "Still want it" on a climb they already logged. |

One climber can hold a climb only once. Saving it again is treated as already saved.

An objective is **live** until the climber files a completed log for that climb after saving it (or after the last "Still want it"). An attempt, a turn back, a fall, a hang, a project, a conditions report, or a log with no type and no stars does not finish it. A finished objective stays in the climber's own list. It stops counting for partner matching and alerts.

### `objective_target_days`

One row is the day a climber hopes to do one of their objectives.

| Column | What it means |
|---|---|
| `user_id` | The climber (filled from the sign-in by default). |
| `route_id` | The climb. Must be one of their objectives. |
| `target_day` | A calendar date. |
| `updated_at` | When it was last set. |

There is one day per climber per climb. Removing the objective removes the day.

### `saved_areas`

One row is one bookmarked area or peak: `user_id`, `area_id` and `created_at`. Saving is a private bookmark. It does not list the climber as looking for partners there.

### `profile_tracked_lists`

One row per climber. `keys` is the list of climbing lists shown on Home, in the order picked. `updated_at` is the last change. The database allows at most 40 keys and under 2,000 bytes. No row means Home shows none. Progress on a list is worked out from logs and never stored here.

## Step by step

**Saving an objective**

1. The climber taps Save on a climb.
2. The screen changes at once and a message says "Saved to My Objectives (Logbook › Objectives) — find partners who want it too".
3. The app adds or deletes the `objectives` row. If the write fails, the screen goes back and says it could not be saved.
4. The lists and counts that read objectives are read again.

Saving a day plan for a climb also adds it as an objective.

**Setting a target day**

1. The app writes the row, adding or replacing it. Clearing the day deletes it.
2. It checks that a row came back. If none did, it says to sign in again and retry.
3. A climb that is no longer an objective is refused by the database, and the app treats the climb as gone.
4. Days are also kept on the device, and ones not yet sent are retried on a later load, with a 10 second limit each.

**Still want it**

1. The climber taps it on a done objective.
2. The row shows as live at once.
3. The function `revive_objective()` sets `revived_at`. If it refuses, the screen goes back.

**Saving an area**

1. The bookmark changes on screen and in the device's copy.
2. The app adds or deletes the `saved_areas` row. On a failure it undoes and says so.
3. At sign-in, saved areas on the device that the account lacks are uploaded. An area the catalog no longer holds is dropped.

**Choosing Home lists**

The app writes the whole `keys` list and reads it back. If nothing came back it says "Couldn’t save your Home lists — nothing changed. Try again."

## States and edge cases

- A guest who saves a climb sees "Saved on this device — sign in to save objectives to your account". Nothing is written to the database.
- A failed read of saved areas keeps what the screen already has; it never shows an empty list as if everything were removed. A failed read of target days does the same.
- Unsaving an area where the climber is still listed for partners adds: "Removed from Saved. You’re still listed there for partners: Menu › Listed areas".
- Counts of who wants a climb are asked for at most 500 climbs at a time.
- Partner matching reads other climbers' objectives for at most 200 climbers at a time.

## Rules

| Table | Who can read | Who can write |
|---|---|---|
| `objectives` | Only the owner, directly | The owner adds, changes and removes. A restricted account (suspended or banned) cannot add or change. |
| `objective_target_days` | Only the owner | Only the owner |
| `saved_areas` | Only the owner | The owner adds and removes. There is no change rule. |
| `profile_tracked_lists` | Only the owner | Only the owner |

Guests can do none of these. The service key (the server's master key) skips the rules.

Other people see objectives only through database functions:

- `objectives_of_user()`: a signed-in climber sees another's live objectives if that climber has not blocked them and is either discoverable or their friend.
- `objective_counts()` and `route_stats()`: numbers only, open to guests.
- `partners_by_objective()`: signed-in only. It returns discoverable, active climbers who have not blocked the searcher. Crag climbs (sport, trad, top-rope, aid, bouldering) count only when filed on a peak. At most 50 climbers, with distance rounded up in steps of 5 miles.
- `match_objectives_of_users()`: signed-in only, for the match score, with the same crag rule.
- `objective_private_logs()`: tells a climber that someone logged one of their objectives recently (30 days by default, 90 at most, 40 rows) when they may not read the report itself. It gives no name, only the climb, date and type.

`revive_objective()` refuses a restricted account with "This account cannot post right now."

## Reads and writes

- `objectives`: read and written by the app; read by the functions above, the fire alerts and the new-log alert.
- `objective_target_days`: read and written by the app.
- `saved_areas`: read and written by the app.
- `profile_tracked_lists`: read and written by the app.
- A copy of saved areas and target days is kept on the device.
- All four are included in the climber's data download.

## What else changes

- A new log on a climb sends a phone alert to up to 200 climbers who hold it as a live objective, if the log is dated within the last 14 days. It is at most once a day per climb. It names the logger only if that reader may read the report; otherwise it says "A climber".
- Fire alerts are aimed at climbs on live objectives where the area has a position, unless the climber switched objective alerts off.
- A climber with a live objective can appear in partner search for it.
- Deleting a saved area from the catalog removes the bookmarks. Deleting an account removes all four tables' rows.
- No triggers (automatic database actions) sit on these four tables. The new-log alert is a trigger on the logs table.

## Limits and known gaps

- `objectives.route_id` has no link to the climbs table, so deleting a climb can leave a row that points to nothing.
- Not confirmed: whether a guest's saved climbs survive closing the app.
- Not confirmed: what the tracked-list `keys` values are allowed to be beyond the size limits; the database accepts any text.

## Where the code is

- `lib/db-crews.js`: `useMyObjectives()`, `saveObjective()`, `removeObjective()`, `useMyDoneObjectives()`, `reviveObjective()`, `useObjectiveCounts()`, `useMyTargetDays()`, `setTargetDayRow()`, `useMySavedAreas()`, `saveAreaRow()`, `removeAreaRow()`
- `lib/db-profile.js`: `useMyTrackedLists()`, `saveMyTrackedLists()`
- `ClimbMatch.jsx`: `toggleWish`, `saveFirstObjective`, `toggleTrackedList`
- `lib/offline.js`: the device copies
- `SUPABASE_FUNCTIONS.sql`: the functions named above
- `supabase/migrations/0644_a_logged_objective_is_done.sql`: the test for a live objective
