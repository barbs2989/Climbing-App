# Logs and ratings

This code saves and reads what climbers have done: logged climbs, the trip reports inside them, kudos, star ratings, difficulty ratings and votes on hazards. It also counts route page views, and saves one climb to the phone for use without signal.

## What it does

All of it is in `lib/db-logs.js`. A **log** is one row in `climb_logs`: one climber, one climb, one day. A trip report is that same row, when it is shared.

**My own logs**

- `useMyLogs(userId)`: every log I have, with every answer I gave. The Logbook and the edit form are filled from this.
- `createClimbLog(userId, routeId, fields)`, `updateClimbLog(logId, fields)`, `deleteClimbLog(logId)`.
- `setAllMyTripReportVisibility(userId, who)`: changes who can see all my past reports at once.
- `useMyLogConfirmations(userId)`: whether the partners I named confirmed the climb.
- `useMyLogPartnerNames(userId)` and `saveLogPartnerNames(logId, names)`: partners typed by name who have no account.
- `findImportCandidates(name)` and `importClimbLogs(userId, rows)`: bringing a logbook in from another site.

**Other climbers' logs**

- `useUserLogs(userId)`: a short version for a résumé: date, stars, how it was climbed, summit, pitches, how the grade felt.
- `useClimberReports(userId)`: the reports another climber shared with me, for their profile.
- `useRouteTripReports(routeId)`: a climb's shared reports, 60 at first (`ROUTE_REPORTS_CAP`), newest first.
- `useRouteTracks(routeId)`: GPS tracks climbers recorded on a climb, 30 at first (`ROUTE_TRACKS_CAP`).
- `useLogTrack(logId)`: one report's track, read only when the report is opened.
- `fetchTripReportById(id)`: one report, for a shared link.
- `useFriendsActivity(userIds)`: what friends logged, 40 at most.
- `useRecentReportsOnRoutes(routeIds)`: reports of the last 90 days on my objectives, 60 at most.
- `useRouteReportCounts(routeIds)`: how many reports each climb has, for up to 100 climbs.
- `useRoutePrivateConditions(routeId)`: what reports I may not read say about conditions, with no name and no words. 60 at most.
- `useObjectivePrivateLogs(userId)`: that somebody I may not see was on one of my objectives in the last 30 days. 40 at most.

**Kudos**

- `useKudosGiven()`, `useKudosReceived()` (30 newest), `giveKudosRow()`, `takeBackKudosRow()`.

**Ratings, votes and numbers**

- `useMyRouteRating()`, `setRouteRating()`: my 1 to 5 stars for a climb. `useRouteStarSummary(routeId)`: the average and how many rated it.
- `useRouteDifficultyRatings()`, `setDifficultyRating()`: my 1 to 5 on one part of the difficulty.
- `useRouteHazardVotes()`, `castHazardVote()`: *still there* or *gone now* on a hazard.
- `useRouteStats(routeId)`: views, climbs, sends, climbers, objectives, stars, sends by month, turn-back reasons, usual time and party size.
- `recordRouteView(routeId)`: counts one page view.

**Saving a climb to the phone**

- `packRouteWithSnapshot(routeId)`: the climb, its corrections, 20 newest reports, tracks, area, neighbours, up to 40 photos, every topo and the map.
- `usePackMeta()` and `usePackMetaStrict()`: what is saved and when.
- The same file tells the state download which reports and corrections to bring along.

`fetchSharedLogs()` is the shared read behind friends' activity and recent reports. `isUnknownColumn()` recognises a database that lacks a newer column.

## Step by step

**Logging a climb.**
1. If it is a finished climb, it is marked done in my objectives at once.
2. One row is added. The filing time comes from the server, never the phone.
3. If no visibility was chosen, the database uses my setting, else public.
4. Dates more than a day ahead are refused: "a climb cannot be logged for a date that has not happened yet".
5. If the row already exists, because an earlier try had landed after all, it is updated instead of added twice.
6. If it fails, the objective goes back to how it was, and the caller gets the error.

**Importing a logbook.**
1. Each climb's name is looked up twice: by its words (60 at most) and exactly (200 at most).
2. Rows are written 50 at a time.
3. If a batch fails, the code first looks at what did land, then sends the rest one by one.
4. If it cannot even look, nothing is sent again and those rows are returned as "could not be confirmed".
5. The result lists what was written and what failed, with the reason.

**Rating a climb.**
1. A tap saves my stars, one rating per climber.
2. Tapping my own star again removes it.
3. The database works the climb's average out again.

**Saving a climb offline.**
1. The climb's row is stored first. That is the promise the button makes.
2. Everything else is tried one by one. A part that fails is left out and the result says so, without failing the save.
3. If the phone runs out of room, photos stop there.
4. If the climb was removed while its map was loading, the map is thrown away.

## States and edge cases

- **A failed read is an error** on every read. "No reports yet" is only said when the read worked.
- **Long logbooks** are read 1,000 rows at a time until the end.
- **No signal**: reports and tracks come from the saved climb, marked with the day they were saved.
- **Load more** keeps the rows already on screen, but only for the same climb.
- **A shared report link** answers nothing when the report is private or gone, and an error when the read failed. My own report always opens.
- **An older database** missing newer columns: the log is saved without the newest 14 answers, and reports are read without them.
- **Kudos given twice** counts once.
- **Typed partner names**: 20 at most, 100 letters each. An empty list removes the row. If they cannot be read, they are asked for again once a minute, and until they are known a log is saved without touching them.
- **A page view** counts once per person, climb and day. A guest is counted by a random code kept on the phone. If it fails, nothing is shown.
- **Usual time and party size** appear only from 3 answers up.
- **Freshness**: 5 minutes for report counts, 60 seconds for the rest. The saved-climb list is always read afresh.

## Rules

- **Who can read a report**: *Everyone* means anyone, signed in or not. *Friends* means accepted friends. *Crew* means confirmed members of that crew. *Private* means only me.
- **Only the climber** can write, change or delete a log. A suspended account cannot add or change one.
- **Reports I cannot read** still feed a climb's conditions, with no author, no words and a scrambled id. Reports from someone who blocked me, or whom I blocked, are left out.
- **Votes and ratings**: anyone sees the totals. Nobody sees who voted; I see only my own.
- **One rating per climber** goes into the average: their header stars, else the stars on their latest public report.
- **Kudos**: only the giver and receiver can see it. I cannot give it to myself or to someone who blocked me. "That didn’t save — try again." appears when taking it back changed nothing.
- **Typed partner names** are readable by me alone.
- **Changing the climb, day or style** of a log clears its partners' confirmations. Removing a partner clears theirs.
- **Limits the database holds**: stars 1 to 5, nights out 0 to 60, pitches 1 to 99, rappels 0 to 200, longest rappel 1 to 200 metres, 10 camps, a grade vote of up to 16 letters.

## Reads and writes

- `climb_logs`: read and written. Holds the date, style, stars, conditions, notes, photos, times, camps, rappels, track and who may see it.
- `climb_log_partner_names`: read and written.
- `climb_log_confirmations`: read only here.
- `kudos`: read and written.
- `route_ratings`, `route_difficulty_ratings`, `hazard_votes`: my own rows written, and my stars read. Totals come from functions.
- `route_views`: written by a function.
- `routes` and `areas`: import matching, and the area saved with a climb.
- `contributions`: corrections and photos saved with a climb or a state.
- `topos` and `topo_lines`: saved with a climb.
- `profiles`: names of the people whose reports are saved.
- `objectives`, `crew_members`, `connections` and `blocked_users`: inside the database functions, to decide what counts and who may see it.
- The `topo-photos` file store: photo files no longer used are deleted.
- Database functions: `route_private_conditions`, `objective_private_logs`, `state_trip_reports`, `route_hazard_votes`, `route_difficulty_votes`, `route_star_summary`, `route_stats`, `record_route_view`, `my_unused_photos`.
- The phone's own store, through `lib/offline.js` and `lib/offlineTiles.js` (map pictures).

## What else changes

- **Phone alerts.** Climbers with that climb as an objective are told, up to 200 of them, once a day per climb, for climbs of the last 14 days. The name is shown only if they may read the report; otherwise it says "A climber logged it."
- **The climb's stars** in the catalog are worked out again after a log or a rating.
- **Objectives**: a finished climb stops counting for matching, counts and alerts.
- **Vouches** rest on shared climbs, so those lists are read again after any log change.
- **Ranks**, friends' activity, reports, conditions, route numbers and the Review desk's list of reports are all read again.
- **Screening.** The database checks a report's words. A blocked word holds it; otherwise it goes on to the content screening job.
- **Crews** that log a climb together leave the open crews list.
- **Photos** taken off a log are deleted from the store when nothing else uses them.

## Limits and known gaps

- Looks wrong: `useRouteReportCounts()` asks for 2,000 rows, but the server gives 1,000 at most and does not say it stopped. On busy climbs the "N reports" lines can be too low (`lib/db-logs.js` line 328).
- Looks wrong: saving a log does not refresh the header's star average, though public report stars count in it. The list of things to refresh leaves out `route-star-summary` (`lib/db-logs.js` line 548).
- Looks wrong: `deleteClimbLog()` does not notice when nothing was deleted, unlike the other deletes here (`lib/db-logs.js` line 764).
- Friends' activity, recent reports and reports counts show the newest rows only, up to their limits.
- An import counts a climb already logged on the same day as written when its batch had to be retried.

## Where the code is

- `lib/db-logs.js`: every function above. `logReaders()` lists what is read again after a log changes.
- `lib/ticks.js`: `isCompletedTick()`, which decides whether a log finished the climb.
- `lib/unsentLogs.js`: logs waiting on the phone to be sent.
- `lib/logImport.js`: matching an imported logbook to our climbs.
- `lib/offline.js` and `lib/offlineTiles.js`: what is saved on the phone.
- `lib/db-photo-files.js`: `removeUnusedPhotoFiles()`.
