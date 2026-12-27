# Route: Reports

The Reports tab shows what climbers found on this climb: a summary worked out from all their reports, hazards you can vote on, the state of the road, and the reports themselves. On a crag climb they are called Send Reports; elsewhere, Trip Reports.

## What it does

From top to bottom:

1. **A jump link** to the list: "Jump to the N trip reports ↓".
2. **Been here lately?** "Say what you found, even if you didn’t climb" with a "Report conditions" button. It opens the log sheet at the conditions part.
3. **Community Consensus.** A summary built by `buildConsensus()`:
   - how many reports there are, how old the newest is and who wrote it;
   - whether conditions are trending good, trending poor or holding steady;
   - a confidence word, with the reason;
   - hazards, each with "still there" and "gone" votes;
   - "Conditions now", or "Last reported conditions" when nothing is recent: car-to-car time, temperature, snow, postholing, freezing level, water, bugs, trail, seepage, mud, protection and crowds;
   - the five things mentioned most;
   - the rating, and a chart of reports by month. A month is green when its average is 4 stars or more;
   - up to 12 photos from the last 45 days.
4. **A line to Safety** for the hazards the climb always has.
5. **Typical conditions** (not on crag climbs, and only when there is something on file).
6. **Road conditions.** The three newest road reports, "Show all N road reports", and "Report the road".
7. **The reports.** The first five, then "All N trip reports →", which opens a full list with search, a filter by type of climb, and sorting by newest, oldest or highest rated.

**One report** shows the climber's picture, name, level and years, the date, how the grade felt, stars, the type of ascent, whether they turned back and why, their figures, tags, text, and up to four photos. "Read the full trip report →" opens it.

## Step by step

**How the summary is worked out**

1. The page reads the 60 newest shared reports for the climb from `climb_logs`. It adds your own and any private ones, without names.
2. A report written with a crew counts as 1. Any other counts as 0.72, whoever wrote it.
3. Reports from the last 45 days are kept apart from the all-time ones, so an old report does not speak for today.
4. The text and tags are searched for hazards, by `routeKw()`. A hazard is listed when two reports mention it, or when one recent report does.

**How confidence is worked out**

1. One point for each report, up to four.
2. Two more when two or more reports are from the last year, or one more when one is.
3. Two fewer when the newest report is from three or more calendar years ago.
4. Seven or more is High, four or more is Medium, anything else is Low.

**Voting on a hazard**

1. Tap still there or gone. The count changes at once.
2. `castHazardVote()` writes one row for you in `hazard_votes`.
3. Tapping the same answer again takes your vote back.
4. If it cannot be saved, the count goes back and a message says so.

**Reporting the road.** "Report the road" opens the log sheet at its road part. Once saved, the report shows here.

## States and edge cases

- **No reports:** "No reports yet — be the first to log this climb."
- **Could not load:** "Couldn’t load this route's reports — try again in a moment."
- **Some loaded:** "Some reports couldn’t load, so this is based on the ones that did…"
- **Offline:** "No signal. These are the N trip reports saved on this device …"
- **No road reports:** "No one has reported the road yet. Driving in? Say whether it was open and what it took." **Not loaded:** "Couldn’t load road reports — try again in a moment."
- **Road report older than 45 days:** a note says it may be out of date.
- **Search finds nothing:** "No reports match “…”."
- **Some reports are private:** "The conditions above also count N reports kept private to friends or crews."
- **Guest, voting:** "Sign in to say if a hazard is still there."

## Rules

- A report shows only what its writer entered.
- Who can see a report is the writer's setting. A public one is listed to everyone. One kept to friends or crews is listed only to them; for everyone else its conditions are counted with no name and no text.
- One vote per climber for each hazard on a climb.
- There is no trust score. Nobody's report counts more because of who they are.

## Reads and writes

- `climb_logs`: the reports, read. Logging or reporting conditions adds to it through the log sheet.
- `hazard_votes`: your vote, written.
- `profiles`: the writers' names, pictures, level and years, read.
- `route_hazard_votes`: the database function that counts the votes.
- `route_private_conditions`: the database function that gives private conditions without names.
- `route_star_summary`: the average rating.
- Saved copies on the device, when there is no signal.
- No file store, background function or outside service is used by the tab itself.

## What else changes

- Hazards reported recently show on Overview and Safety.
- Reports feed the "Recent outcomes" and "How recent the reports are" parts of Conditions, and the times and crowds on Plan.
- A new report changes the climb's report count wherever the climb is listed.

## Limits and known gaps

- Only the 60 newest reports are read when the page opens, so a very popular climb's summary rests on those.
- Hazards are found by looking for words. A hazard described in an unusual way is missed.
- Looks wrong: `lib/routeKw.js` line 66 needs 7 points for High confidence, but the most a climb can score is 6, so the word High never appears.

## Where the code is

- `src/components/RouteReportsTab.tsx`: the tab and the list.
- `src/components/ConsensusPanel.tsx`: the summary. `buildConsensus()` is in `ClimbMatchCore.jsx`.
- `lib/routeKw.js`: `routeKw()`, the word search and confidence.
- `src/components/RoadReports.tsx`, `lib/roadReports.js`: the road.
- `src/components/TypicalConditions.tsx`: typical conditions.
- `lib/db-logs.js`: `fetchRouteTripReports()`, `castHazardVote()`, `useRouteHazardVotes()`.
- `RouteDetail.jsx`: joins the reports into one list.
