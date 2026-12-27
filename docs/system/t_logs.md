# Climb logs and ratings

A climb log is a climber's record of one day on one climb. It is also the trip report other people can read. This part is that table plus the things that hang off it: partner confirmations, typed partner names, kudos (a thumbs up on a report), star ratings, difficulty ratings and votes on hazards.

## What it does

### `climb_logs`

One row is one log by one climber on one climb.

| Columns | What they mean |
|---|---|
| `id`, `user_id`, `route_id`, `crew_id` | The log, its author, the climb, and the crew it came from (emptied if the crew is deleted). |
| `discipline`, `date_climbed`, `tick_type` | Kind of climbing, day, and type of entry (for example Attempt, Turned around, Fell, Hung, Project, Conditions, or a send). |
| `stars` | 1 to 5. |
| `notes`, `beta`, `gear_beta`, `road_note`, `outcome_note`, `sun_note` | Written text. |
| `cond_tags`, `outcome_reasons` | Lists of condition tags and reasons. |
| `partners`, `party_size`, `belayed_by`, `caught_fall` | Tagged accounts, group size, belayer, and whether a fall was caught. |
| `car_to_car_minutes`, `approach_minutes`, `climb_minutes`, `descent_minutes`, `nights_out`, `pitches_climbed` | Times and counts. Nights 0 to 60; pitches 1 to 99. |
| `camp_names` | 1 to 10 names, 1,200 characters together. |
| `snow_condition`, `freezing_level_ft`, `snow_depth`, `water_level`, `seepage`, `mud`, `bug_pressure`, `trail_condition`, `protection_quality`, `anchor_quality`, `crowd_level`, `temp_f` | Conditions. |
| `rappel_count` (0 to 200), `rappel_longest_m` (1 to 200), `rappel_rope` | Rappel facts. |
| `grade_feel` (`soft`, `right`, `stiff`), `grade_vote` (1 to 16 characters) | What the climber thought of the grade. |
| `sun_vote` | Feedback on the sun reading. |
| `summited`, `fa_ascent`, `developed` | Reached the top; first ascent; developed the climb. |
| `photos`, `photo_taken_on`, `photo_near_route`, `photo_hash`, `gpx_track`, `itinerary` | Photos, facts used to back a climb, a recorded track, and a day plan. |
| `trip_report_visibility` | `private`, `crew`, `friends` or `public`. |
| `moderation` | `visible` (default), `held` or `removed`. |
| `created_at`, `updated_at` | Filed and last changed. |

### `climb_log_confirmations`

One row is one tagged partner's answer about one log: `log_id`, `partner_id`, `verdict` (`confirmed` or `denied`) and `created_at`. One answer per partner per log.

### `climb_log_partner_names`

One row per log holds partners typed by name who may not use the app: `log_id`, `user_id`, `names` (at most 20 names, 2,000 characters; the app cuts each to 100) and `updated_at`. Only the author reads it.

### `kudos`

`id`, `giver`, `receiver`, `climb_log_id`, `route_name` (at most 200 characters), `created_at`. One per giver per log. Not to yourself.

### `route_ratings`

`route_id`, `user_id`, `stars` (1 to 5), `created_at`, `updated_at`. One vote per climber per climb.

### `route_difficulty_ratings`

`id`, `route_id`, `axis`, `user_id`, `rating` (1 to 5), times. The axes are `physical`, `technical`, `exposure`, `commitment`, `routefinding`, `power`, `endurance`, `fingery`, `mental`, `protection`, `sustained`, `strenuous`, `height`, `landing`, `prot_good`, `gear_good`, `landing_good`. One rating per climber per axis per climb.

### `hazard_votes`

`id`, `route_id`, `hazard_label`, `user_id`, `vote` (`still` there or `gone`), times. One vote per climber per hazard per climb.

## Step by step

**Logging a climb**

1. The climber fills the log form and saves.
2. Triggers (automatic database steps) set `moderation` to `visible`, screen the words, refuse a date more than one day ahead of today, and fill in who may read it from the climber's setting (public if none).
3. The row is stored. After that: the screening function is called, the climb's star average is refreshed, and climbers holding it as an objective get an alert.
4. A retry of the same save (same id) updates the row instead of adding a second.

**Importing a logbook** writes 50 rows at a time. A refused batch is retried one row at a time, after checking what already landed.

**Editing or deleting** changes the row and then removes photo files no longer used anywhere. Settings can set one visibility on all past reports.

**Confirming a tag**

1. A tagged friend or crewmate sees the tag (up to 50 listed).
2. They answer. `respond_to_log_tag()` stores it, replacing an earlier answer.
3. Changing the log's climb, date or type clears all answers; removing a partner clears theirs.

**Rating, voting, kudos**: a second tap on your own star, number or vote deletes it. A different value replaces it.

## States and edge cases

- Guests cannot write any of these tables.
- A future date is refused: "a climb cannot be logged for a date that has not happened yet".
- A failed read is reported as an error, not as an empty list.
- A rating or vote cannot be moved to another climb or climber.
- The route page shows up to 30 recorded tracks at a time.
- Times shown in statistics need at least 3 reports for a typical value.

## Rules

| Table | Read | Write |
|---|---|---|
| `climb_logs` | Author. Others by visibility: `public` anyone including guests; `friends` friends; `crew` confirmed crew members. Held or removed logs: author and admins. | The author only. |
| `climb_log_confirmations` | The tagged partner and the log's author | No direct rule; only `respond_to_log_tag()` |
| `climb_log_partner_names` | Author | Author, and only on their own log |
| `kudos` | Giver and receiver | Give as yourself, on a log that is the receiver's, unless they blocked you. Take back your own. |
| `route_ratings`, `route_difficulty_ratings`, `hazard_votes` | Owner of the row | Owner of the row |

A restricted account (suspended or banned) cannot add or change logs, ratings or votes, or give kudos. It can still delete its own.

To tag-confirm, the two must be friends or confirmed in the same crew, with no block: otherwise "you were not tagged on that climb".

Private logs still count without a name. Functions give their conditions (`route_private_conditions()`, 60 rows), monthly counts for an area, climb statistics and recent condition tags. Vote totals are public through `route_hazard_votes()`, `route_difficulty_votes()` and `route_star_summary()`.

## Reads and writes

- All seven tables, mainly by `lib/db-logs.js`.
- `routes`: its `stars` value is written by the star refresh.
- Photo files in storage; `push_outbox` for alerts; `user_reports` and `moderation_actions` when screening holds a report; the `screen-content` background function.

## What else changes

- A climb's stars are the average of one vote per climber: their rating, else the stars on their latest visible public log.
- A completed log filed after saving a climb marks that objective done.
- Ranks use dated, visible logs of active accounts, with denied tags left out; a partner's confirmation backs at most 12 of your climbs a year, and needs that partner to be a friend with a verified email.
- Deleting a log deletes its confirmations, typed names and kudos. Deleting an account deletes all its rows in all seven tables. Deleting a climb deletes its `route_ratings`.

## Limits and known gaps

- `route_id` on logs, difficulty ratings and hazard votes has no link to the climbs table, so deleting a climb can leave these pointing to nothing.
- Kudos has no phone alert trigger; the receiver sees it in the notifications list.
- Not confirmed: the full list of `tick_type` values; the database accepts any text.

## Where the code is

- `lib/db-logs.js`: `createClimbLog()`, `updateClimbLog()`, `deleteClimbLog()`, `importClimbLogs()`, `setAllMyTripReportVisibility()`, `saveLogPartnerNames()`, `giveKudosRow()`, `takeBackKudosRow()`, `castHazardVote()`, `setDifficultyRating()`, `setRouteRating()`, `useRouteStats()`
- `lib/logImport.js`
- `SUPABASE_FUNCTIONS.sql`: `respond_to_log_tag()`, `log_tags_for_me()`, `rankable_logs()`, `refresh_route_stars()`, `climb_logs_default_visibility()`
