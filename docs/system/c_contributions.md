# Edits and reports

This code sends what climbers add to a climb or an area: suggested edits, new climbs, pairings, sun votes and area warnings. It also files reports about climbers, and reads the lists built from all this: classics, area numbers, latest reports, top contributors and Ranks.

## What it does

All of it is in `lib/db-contributions.js`. Most additions are one row in the `contributions` table. The row's `kind` says what it is: `field` (an edit), `new_route`, `new_area`, `photo`, `pair`, `sun`, `area_warning`, `wall_order` or `area_placement`.

**Sending and taking back**

- `submitContribution(c)`: adds one row and returns it.
- `withdrawMyFieldEdit(id)`: takes back my own edit while it still waits.
- `withdrawMyWaitingTrack(routeId, pts)`: takes back my own waiting GPS track on a climb. It returns how many were removed.
- `withdrawMySunVotes(routeId)`: removes my own sun votes on a climb.
- `submitAreaWarning(areaId, { kind, text, starts, ends })`: posts a warning on an area. `useAreaWarnings(areaId)` reads the ones in force.
- `submitRoutePairing(routeId, withRoute, note)` and `deleteRoutePairing(rowId)`: say that another climb goes well with this one, or take that back.
- `submitReport(r)`: reports a climber.

**Reading what was added**

- `fetchRouteContributions(routeId)` and `useRouteContributions(routeId)`: every row on one climb that I may see, oldest first.
- `useAreaContributions(areaId)`: the edits made to an area itself.
- `useRoutePairings(routeId)`: climbers' pairings, read from both sides.
- `useRoutePairs(routeId)`: pairs of climbs chosen by ClimbMatch.
- `useRouteLinkUps(routeId)`: link-ups that include this climb.
- `useRouteLoggedWith(routeId)`: up to 5 climbs that the same climbers logged on the same day.

**Reading an area**

- `useAreaClassics(areaId, enabled)`: up to 500 classic climbs.
- `useAreaClimbStats(areaId)`: the area's climb numbers.
- `useAreaLoggedMonths(areaId)`: 12 counts, one per month.
- `useCragRegular(areaId, enabled)`: the climber with the most logged days there in the last 90 days.
- `useAreaLatestReports(areaId, limit, opts)`: which reports are newest, and how many there are. `useAreaLatestReportRows(ids)` then reads those reports.
- `useAreaChildrenDiscCounts(areaId, opts)` and `useAreaChildrenGradeCounts(areaId)`: counts by discipline and by grade for each place inside an area.

**Contributors and Ranks**

- `useAreaTopContributors(areaId, lim)`: the top 3 for an area, unless another number is asked for.
- `useUserTopContribAreas(uid)`: the areas where a climber is a top contributor.
- `useLeaderboard({ scope, areaId, radiusMi, enabled, version })`: the Ranks list.
- `useRankBreakdown({ userId, areaId, enabled, version, opening })`: how one climber's numbers were reached.
- `useTopClimbs({ scope, areaId, disc, radiusMi, enabled, version })`: the climbs logged most.
- `useLogTagsForMe(userId)` and `respondToLogTag(logId, verdict)`: climbs where somebody named me as a partner, and my answer.

`contributionsReaders` and `routeColumnReaders` are the lists of saved answers to refresh after a change. `REMOVAL_NOTE` is the sentence kept on an edit that takes something off a page.

## Step by step

**Suggesting an edit.**
1. `submitContribution` puts my account id on the row. The caller does not choose it.
2. The database sets the row to `pending`, whatever was sent.
3. It checks my standing, the lock on that detail, the value itself, and today's limit.
4. If I already had an edit waiting for the same detail, the new one takes its place.
5. If the edit takes something off the page, the row carries the note "Removes something from the page — waits for ClimbMatch to check it".
6. It then waits. The page changes only when a reviewer approves it. `lib/db-moderation.js` holds that step.

**Reporting a climber.**
1. One row goes into `user_reports`.
2. Every admin gets a notice in the app. The database does this itself.
3. If I am signed in, the background function `notify-safety-report` is asked to send an email. Nobody waits for it, and a failure there is not shown.
4. If I am signed out, the report is still filed, marked `signed-out`. No email is asked for.

**Raising an area warning.**
1. The row is added and is live at once, with no name on it.
2. It shows on that area and on every place inside it, from its start day to its end day.
3. It also waits in the Review desk, where a reviewer keeps it or takes it down.

**Reading an area's latest reports.**
1. The first question returns the ids in order, the counts, the split by discipline and recent condition tags.
2. The second question fetches those reports through `fetchSharedLogs()` in `lib/db-logs.js`, so the usual privacy rules apply again.

**Answering a partner tag.**
1. I say `confirmed` or `denied`.
2. The answer is one row. Answering again changes it.
3. `lib/LogTagConfirmations.jsx` then refreshes Ranks and the list of tags. The save function itself refreshes nothing.

## States and edge cases

- **No database.** Sends return `null` and the lists do not run.
- **Offline.** A climb saved to the phone shows its saved edits, without photos. That copy carries the time it was saved (`_packedAt`).
- **A failed read** is an error, not an empty list. The hooks throw, so a screen can tell the two apart.
- **Signed out.** Adding a row is refused by the database. Ranks answers "sign in to see rankings". The crag regular answers "sign in to see the crag regular".
- **Nobody has two days at a crag.** There is no regular, and `useCragRegular` gives `null`.
- **Taking back an edit that was just reviewed.** The answer is "That edit is no longer waiting, so it cannot be taken back."
- **Taking back a track that was just reviewed.** That refusal is skipped, and the count returned is lower.
- **Removing a pairing** happens on screen at once and is put back if refused: "That suggestion could not be removed — it may not be yours."
- **Changing the filter on latest reports** keeps the old rows on screen until the new ones arrive.

## Rules

**Who sees a row.** Approved rows, photos, pairings and sun votes are open to everyone. A waiting or rejected edit is seen only by its author and by reviewers. Area warnings are read through `area_warnings_at`, which leaves the author out.

**Edits**
- At most 20 in 24 hours, or 5 while the account is under 7 days old: "You’ve suggested a lot of edits today — try again tomorrow." Taking an edit back does not give the turn back.
- New climbs and areas together: 5 in 24 hours, or 2 for an account under 7 days old: "You’ve added a lot of climbs and areas today — try again tomorrow."
- A paused account gets "Editing is paused on your account. You can still flag something that looks wrong, and you can appeal from the edit sheet."
- A locked detail needs a reason of 10 characters or more. A locked name, discipline or rock style cannot be edited at all: "This detail is locked; flag it instead if it is wrong."
- A value or an approved value is at most 20,000 characters. A reason is at most 1,000.

**Area warnings**
- The kind is closure, nesting, loose rock, fixed gear, road or other.
- The text is 10 to 400 characters on one line. A blocked word gives "That wording can't go on a page. Please rephrase it."
- It starts today, give or take one day: "A warning starts today." It ends at most 180 days later.
- At most 5 in 24 hours: "You’ve raised a lot of warnings today — try again tomorrow."
- Without a session: "Sign in to raise a warning."

**Pairings.** The note is cut at 280 characters. A climb cannot be paired with itself, and a climber can suggest each pair once.

**Points.** Each thing counts once per place: a new climb is 10, photos on a climb 5, topos in an area 5. A field edit, a new area, a line drawn on a topo and a public trip report are 2 each. A confirmed check-in at a climb's base is also 2. Anything else is 1. Edits, new climbs, new areas, wall orders and warnings count only once approved.

**Ranks.** Climbers who turned Ranks off are left out for others, and so are suspended climbers and anyone blocked either way. The radius for *near* is 120 miles unless changed, and always between 10 and 500.

**Partner tags.** Only a climber named on the log may answer. Otherwise: "you were not tagged on that climb".

## Reads and writes

**Written directly**
- `contributions`: add; delete my own sun votes and pairings.
- `user_reports`: add.

**Read directly**
- `contributions`, `route_link_ups`, `route_pairs`.

**Through database functions**

| Function | What it is for | Main tables behind it |
|---|---|---|
| `withdraw_my_field_edit` | take back an edit | `contributions` |
| `area_classics` | classics | `areas`, `routes` |
| `area_climb_stats`, `area_children_disc_counts`, `area_children_grade_counts` | area numbers | `areas`, `area_route_rollup`, `area_subtree_rollup` |
| `area_logged_months`, `area_latest_reports`, `route_logged_with` | from logs | `climb_logs`, `routes`, `areas` |
| `crag_regular` | crag regular | `climb_logs`, `profiles`, `blocked_users`, `crew_members`, `connections` |
| `area_top_contributors`, `user_top_contributor_areas` | contributors | `contributions`, `topos`, `topo_lines`, `climb_logs`, `route_base_checkins`, `profiles`, `blocked_users` |
| `leaderboard`, `rank_breakdown`, `leaderboard_top_climbs` | Ranks | `climb_logs`, `climb_log_confirmations`, `profiles`, `profile_zips`, `zip_centroids`, `connections`, `vouches`, `verification_records`, `crew_members`, `blocked_users` |
| `log_tags_for_me`, `respond_to_log_tag` | partner tags | `climb_logs`, `climb_log_confirmations` |
| `area_warnings_at` | warnings | `contributions`, `areas` |

The edit limit is counted in `contribution_sends`. Standing comes from `contribution_standing` and locks from `route_field_confidence`.

**Background function:** `notify-safety-report`. It sends its email through Resend. It touches no storage bucket.

**How long answers are kept.** The area reads marked above (classics, numbers, regular, months, latest reports, child counts and warnings) are reused for 5 minutes. A rank breakdown is asked once per opening and dropped on closing. Other reads use the app's normal 60 seconds.

## What else changes

- **Adding any contribution** refreshes the climb's and area's edits, warnings, the area photo feed, pairings, my own list of edits, the desk's queues and counts, contributors and Ranks.
- **Approving an edit** also refreshes the lists of climbs and search, using `routeColumnReaders`.
- **Filing a report** refreshes my filed reports, the desk's safety list and its counts.
- **A partner's answer** changes how the log counts on Ranks.
- **An approved contribution** earns its author points on Ranks and in the area.

## Limits and known gaps

- `submitContribution` marks a signed-out sender as `anon`, but the database refuses such a row. Nothing can be contributed without signing in.
- One area shows 50 warnings at most.
- Latest reports go up to 100 at a time. The recent tags cover 45 days.
- The log-tag list holds 50 at most, and the most-logged climbs list 40.
- *Climbs logged on the same day* counts only logs the reader is allowed to see.
- A signed-out report cannot be read back by the person who filed it.

## Where the code is

- `lib/db-contributions.js`: everything on this page.
- `lib/db-moderation.js`: approving, rejecting, flags and notices.
- `lib/db-logs.js`: `fetchSharedLogs()`, used for the report rows.
- `lib/LogTagConfirmations.jsx`: the screen that answers partner tags.
- `lib/db.js`: the one place screens import these functions from.
- `supabase/functions/notify-safety-report/index.ts`: the report email.
- `SUPABASE_FUNCTIONS.sql` and `SUPABASE_SCHEMA.sql`: the database rules.
