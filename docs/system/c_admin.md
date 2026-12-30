# Desk and requests

This is the code behind two groups of jobs. The first is what a climber sends to the team: a new area, a "Wrong place?" claim, a wall order, feedback, a data request, an accessibility report, or deleting their account. The second is everything the Review desk reads and decides. The Review desk is the owner's own page, `review.html`. It is one file, `lib/db-admin.js`.

## What it does

**For any climber.**

- `submitNewArea(parentId, v)`: proposes an area inside another one.
- `submitAreaPlacementClaim()` and `submitRoutePlacementClaim()`: "this area" or "this climb" is filed in the wrong place.
- `submitWallOrderSuggestion(areaId, order, note)`: the climbs of a wall, left to right.
- `fileAppFeedback(...)`: a feedback note or a star rating.
- `fileAccessibilityReport(userId, ...)`: a problem using the app.
- `raiseDataRequest(userId, kind, note)`: asks about your data (export, delete, access, correction, opt out, other).
- `deleteMyAccount()`: deletes your account now.
- `useProposalDuplicates(kind, name, areaId, lat, lng)`: catalog rows a proposal may repeat. Used by the owner's proposal queues.

**Who may review.** `useIsAdmin(userId)` and `useCanReview(userId)` read two marks on the profile: admin, and reviewer. A reviewer can decide field edits and flags; everything else is for an admin.

**The desk's queues.**

| Queue | Read | Decide |
|---|---|---|
| New climbs | `useRouteProposals()` (100) | `approveNewRoute()`, `rejectNewRoute()` |
| New areas | `useAreaProposals()` (100) | `approveNewArea()`, `rejectNewRoute()` |
| Wrong place claims | `useAreaPlacementClaims()` (200) | `resolveAreaPlacement()` |
| Wall orders | `useWallOrderSuggestions()` (200), `useWallRoutesByAreaIds()` | `resolveWallOrder()` |
| Area warnings | `useAreaWarningQueue()` (200) | `resolveAreaWarning()` |
| GPS tracks | `useGpsSubmissionQueue()` (100) | `reviewGpsSubmission()` |
| Data requests | `useDataRequestQueue()` (200) | `setDataRequestStatus()` |
| Accessibility reports | `useAccessibilityReportQueue()` (200) | `setAccessibilityReportStatus()` |
| Feedback | `useAppFeedbackQueue()` (200), `useAppRatingSummary()` | `setAppFeedbackStatus()` |
| Appeals | `useContributingAppeals()` (200) | `decideAppeal()` |
| Audit worklist | `useReviewWorklist()` (1,000) | `resolveWorklistItem()`, `fileWorklistItem()` |

**The desk's other reads and actions.**

- `useModerationHistory()` (newest 300) and `useFieldHistory()` (newest 100 for one field): what was decided.
- `useDeskClimbers()` and `useDeskClimber(userId)`: who sends edits, and one climber's record (300 contributions, 200 flags).
- `setReviewer(userId, on)`: makes a climber a reviewer, or not.
- `withdrawApproval(id, reason)`: takes an approved edit back.
- `useFieldLocks(enabled, search)`: the 300 newest hand-set confidence levels, with a search over 200 climbs.
- `useAiVerdicts()`: the AI checker's verdict on each waiting item, read in pages of 1,000.
- `usePublicReportsForLeads()`: the newest 1,000 public trip reports with their climbs, so the desk can spot facts a page lacks.
- `useDataTeamActivity()`: the newest 400 steps the data team finished, and its newest source count.
- `useDeskHealth()`: the health strip: oldest waiting item, median decision time over 30 days, last AI run, app errors in the last day, and whether the live site is the newest version.
- `useSystemHealth()`: the System map's figures, read every 60 seconds. `approveSystemIncident()`, `takeBackSystemFix()` and `setSystemTeamPaused()` act on them.

## Step by step

**A new climb is approved.**

1. An admin taps approve. The desk works out a number for the grade and sends it along.
2. `approve_new_route` checks the proposal is still pending and that the area does not already hold a climb with that name.
3. It makes an id from the area and the name, writes the climb into `routes`, and marks the proposal approved.
4. The app refreshes the area lists, search and counts.

**A proposal is turned down.** The reason must have at least 10 characters. It counts as a strike unless "Honest mistake: no strike" is ticked. Three strikes pause contributing for 90 days; five close it.

**A wall order is approved.** The listed climbs get their new places in `routes.sort_order`, then climbs that already had a place and were not named. Boulder problems are skipped. At least two listed climbs must still be on the wall. The sender is told. The owner's other open tabs are told to read again.

**A GPS track is approved.** The line replaces the climb's own line, or the crag's shared walk-in, and the old one is kept in the submission. It needs at least 10 points.

**An approval is taken back.** `withdraw_approval` puts back the page's earlier value, or the approval still standing, and tells the climber it is not a strike.

**Deleting an account.**

1. Settings asks for confirmation.
2. `deleteMyAccount()` calls the `delete-account` background function with the word DELETE.
3. The function takes the account from the sign-in, not from the request. It deletes the climber's uploaded topo photos and chat videos.
4. Their contributions are deleted. Approved field edits stay, without the name or the reason they wrote. Approved GPS tracks stay as "Anonymous".
5. The sign-in account is deleted, and the rest goes with it. The function checks the profile is gone before it answers.
6. The app signs out and says "Your account has been deleted."

**An accessibility report.** It is stored first. Then the code calls `notify-accessibility-report` to email the owner, and does not wait for the result.

## States and edge cases

- **Failed or empty.** Reads throw when they fail. No rows is an empty list. In `useDeskHealth` each part is read alone, and a failed part is `null`, never zero. `useSystemHealth` fails as a whole if any of its four reads fails.
- **A data request, a feedback note or a report** answers "recorded" only when the row landed, "unavailable" when there is no backend or no such table yet, and otherwise throws.
- **An empty desk update is a refusal.** The database refuses a non-admin by changing nothing, so the code checks for a returned row.
- **Guest.** Can send feedback, and an accessibility report with an email. Placement claims and wall orders say, for example, "Sign in to suggest an order for this wall."
- **A failed account deletion** leaves the climber signed in and shows the reason.

Other limits: a proposal's content is 20,000 characters, and a wall order over 19,500 is refused with "This wall has too many climbs to send as one order. Tell us through Feedback instead." Feedback is 4,000 characters; 10 a day per person or address and 60 an hour from all guests. Accessibility reports are 4,000 characters; 5 a day and 40 an hour from guests. Possible duplicates and the health strip are kept for 5 minutes.

## Rules

- The desk's screens hide what you may not do, and the database checks again on every action.
- Only the owner can approve a system fix, take one back or pause the team. The review autopilot's account is not the owner.
- An admin account cannot delete itself: "An admin account can’t delete itself here — hand ClimbMatch Safety to another admin first."
- A climber can read their own pending proposals. Others see approved ones only. An area warning's sender is shown only on the desk.
- Refusals from the database reach the reviewer in its own words, such as "area … already holds a route named …".

## Reads and writes

| Table | Use |
|---|---|
| `profiles` | Admin and reviewer marks, names |
| `contributions` | Proposals, claims, orders, warnings, edits |
| `contribution_standing`, `route_flags`, `moderation_actions`, `moderation_appeals` | A climber's standing and record |
| `route_field_confidence`, `review_worklist`, `review_ai_verdicts` | Locks, audit worklist, AI verdicts |
| `routes`, `areas` | Names, wall climbs, parent areas |
| `climb_logs` | Public trip reports |
| `data_requests`, `accessibility_reports`, `app_feedback` | File and update requests |
| `data_team_activity` | The data team's activity log |
| `system_team`, `system_checks`, `system_incidents`, `app_errors` | The System map and app errors |

GPS tracks (`gps_submissions`) are read and changed only through database functions.

Database functions: `approve_new_route`, `approve_new_area`, `reject_new_route`, `resolve_area_placement`, `resolve_wall_order`, `resolve_area_warning`, `catalog_find_route`, `catalog_find_area`, `data_request_queue`, `accessibility_report_queue`, `file_accessibility_report`, `file_app_feedback`, `app_feedback_queue`, `app_rating_summary`, `gps_submission_queue`, `review_gps_submission`, `set_reviewer`, `withdraw_approval`, `decide_appeal`, `resolve_worklist_item`, `file_worklist_item`, `approve_system_incident`, `take_back_system_fix`, `set_system_team_paused`.

Background functions: `delete-account`, which clears the `topo-photos` and `chat-videos` file stores, and `notify-accessibility-report`. Outside service: GitHub (`api.github.com`), for the newest commit and the live deploy.

## What else changes

- Wall orders, area warnings, GPS tracks, strikes and approvals taken back send the climber a notice in the app.
- Many decisions are written to `moderation_actions`, which the history shows.
- A reversed appeal restores the climber's standing or the removed content.
- Resolving a placement claim only closes it. The area or climb is moved by hand.

## Limits and known gaps

- Looks wrong: `lib/db-admin.js:601` and `lib/db-admin.js:603` ask for up to 20,000 rows, and line 865 for 5,000. The same file says at line 830 that one request returns at most 1,000 rows. So the climbers list and the median decision time are cut short, without saying so, once there are more than that.
- Queues have no second page.
- A reviewer who is not an admin sees no contribution standings of others, and no System map figures.
- Not confirmed: whether report emails really go out. That needs a mail key set outside the code.

## Where the code is

- `lib/db-admin.js`: everything above. Screens import it through `lib/db.js`.
- `review/DeskSections.jsx` and `lib/RouteProposals.jsx`: desk sections.
- `lib/AppFeedback.jsx`, `lib/LegalView.jsx`, `src/components/DataRequestSheet.tsx`, `src/components/DeleteAccountConfirm.tsx`: the climber's side.
- `supabase/functions/delete-account/index.ts` and `supabase/functions/notify-accessibility-report/index.ts`.
