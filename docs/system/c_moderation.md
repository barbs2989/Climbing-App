# Review and standing

This code is what ClimbMatch uses to check edits, act on reports and pause accounts. It also holds the climber's side: reporting something, flagging a wrong detail, appealing, and reading notices about decisions.

## What it does

All of it is in `lib/db-moderation.js`.

**For any climber**

- `reportContent(kind, id, reason, detail)`: reports a message, post, comment, trip report, topo, list, profile or vouch.
- `reportPhoto(contributionId, routeId, reason, detail)`: reports a photo on a climb.
- `useMyFiledReports(enabled)`: my 50 newest reports.
- `fileRouteFlag(routeId, field, note)`: says that something on a climb's page is wrong.
- `fileAppeal(kind, id, message)`: asks for another look at a decision.
- `useMyStanding(userId)`: whether my account is suspended or banned.
- `useMyContributionStanding(userId)`: whether I may still suggest edits.
- `useMyNotices(userId)`, `markNoticeRead(id)`, `markNoticeUnread(id)`, `deleteNotice(id)`: my 50 newest notices.
- `useMyPolicyAcceptance(uid)` and `acceptCurrentPolicy(uid, version)`: which version of the terms I accepted.
- `useRouteFieldConfidence(routeId)`: how sure ClimbMatch is of each detail on a climb: `high` (locked), `medium` or `low`.
- `useContributionFields()`: the list of details that can be edited.

**Photos and drawn lines**

- `deleteRoutePhoto(rowId, url)`, `updateRoutePhotoCaption(rowId, caption)`.
- `submitTopoLine(…)`, `updateTopoLine(lineId, fields)`, `deleteTopoLine(lineId)`, `deleteTopoPhoto(topoId, storagePath)`.
- `photoStorageKey(url)`: works out a file's name in storage from its web address. It gives `null` for an address that is not ours.

**For the Review desk**

- `useAdminQueueCounts(enabled)`: how much waits in each queue.
- `useFieldContributions(status, lim)`: waiting edits, 300 at most, oldest first. `useRouteRowsByIds(ids)` reads the climbs they are about.
- `approveFieldContribution(id, value, also)` and `rejectFieldContribution(id, reason, also, strike)`.
- `setRouteFieldConfidence(routeId, field, level, reason)`: locks or unlocks one detail.
- `useOpenRouteFlags(enabled)` (200 at most) and `resolveRouteFlag(id, status, note)`.
- `useContributionStandings(enabled)` (200, most strikes first) and `setContributionStanding(…)`.
- `useSafetyReports(enabled, open)`: 300 open reports, oldest first, or the 100 closed last. `reviewUserReport(id, status)` moves one along.
- `moderateContent(kind, id, action, reportId, note)`: `remove`, `hold` or `restore`.
- `setAccountStanding(userId, status, days, reason, removeContent, reportId)`: suspend, ban or bring back.
- `usePhotoReports(enabled)` (200), `dismissPhotoReport(id)`, `takeDownReportedPhoto(contributionId, url)`.
- `useSafetyAppeals(enabled)`: 150 appeals, open ones first. Appeals about paused editing are left out, because they have their own section.
- `useSafetySuggestions(enabled)`: what the AI suggests for each report. It is advice only.
- `isAccountId(id)`: whether an id is a real account id.

## Step by step

**Reporting content.**
1. The database checks that I can see the item and did not write it.
2. It finds the author and keeps a copy of the text (8,000 characters at most) and of the photo addresses. The author cannot change that copy.
3. If I had reported the same item before, that report is opened again with the new reason.
4. When 3 different climbers have open reports on one item, it is hidden until a person decides. A profile is never hidden this way.
5. Each admin gets a notice in the app.
6. The background function `notify-safety-report` is asked to send an email.

**The email.** The function answers only the climber who filed the report. It refuses a report that is closed or older than 30 minutes, and sends one email per report. The limits are 30 an hour from one internet address and 30 a day from one climber. The subject starts with URGENT for three reasons: a child at risk, threats, or someone in danger.

**Approving an edit.**
1. A reviewer approves it as sent, or with a corrected value.
2. The same edit from other climbers can be approved with it (`also`).
3. The database writes the value onto the climb or area.
4. On a climb, that detail becomes locked: level `high`, reason "Approved by ClimbMatch".
5. Every author gets a notice: "Your route edit is live" or "Your area edit is live".
6. The app refreshes its lists and tells the owner's other open tabs.

**Rejecting an edit.**
1. A reason of at least 10 characters is needed. The climber reads it.
2. Every author is told.
3. It counts as a strike unless the reviewer says not.
4. Strike 1 is a warning. Strike 3 pauses contributing for 90 days. Strike 5 closes it.

**Suspending or banning.**
1. An admin gives a reason. The climber reads it.
2. A suspension lasts 1 to 365 days. The climber can still read the app.
3. A ban also blocks signing in.
4. With *remove content*, their messages, crew messages, group posts, events, comments, logs, groups, topos, topo lines, lists and vouches are taken down.
5. Open reports about that climber are closed as acted on.

**Appealing.** The database checks that there is something of mine to appeal. A second appeal about the same thing replaces the words of the first while it is still open.

**Removing a photo.** The row goes first, then the file. If the row cannot be removed, the file is left alone.

## States and edge cases

- **No database.** Reads do not run. Reporting says "Reporting needs a connection to ClimbMatch.", flags say "Flags need a connection to ClimbMatch." and appeals say "Appeals need a connection to ClimbMatch."
- **A queue count that fails.** All 14 counts are asked together. If one fails, the whole read is an error, so a queue never looks empty by mistake.
- **A suspension that has run out** reads as no restriction, though its row remains. A pause on editing that has run out reads as `warned`.
- **Reporting the same photo twice** counts as success.
- **A refused change** often comes back from the database as "nothing matched". The code checks for that and says so, for example "That report could not be updated — reviewing is admin-only."
- **A photo row gone but its file still there.** This is not shown to the climber, because the photo has left every screen.
- **The AI's suggestions table is missing.** That reads as no suggestions. Any other failure is an error.
- **The lock mark on edits is missing from the database.** The queue is read again without it, so the desk still works.

## Rules

- **Reviewers** may approve and reject edits and close flags. **Admins** may also act on reports, content, accounts and locks.
- An edit to a locked detail can be approved only by the owner. So can an edit that takes something off a page. The automatic reviewer is refused both.
- Reports of content need a session. Own content is refused: "you cannot report your own content". Over 30 in a day: "you have filed a lot of reports today — try again tomorrow".
- Photo reports need a session: "Sign in to report a photo." The reason is one of four: not this route, inappropriate, not their photo, other.
- Flags: 5 to 1,000 characters, 5 in 24 hours: "You’ve flagged a lot today — try again tomorrow." A new flag on the same detail replaces my open one.
- An appeal is 1 to 2,000 characters.
- An admin cannot suspend themselves or another admin.
- A profile can only be *removed*: its bio, avatar and photos are cleared. It cannot be held or restored.
- A pause on editing lasts 90 days unless a number from 1 to 365 is given.
- Only the drawer may change or delete a line: "Couldn't delete that line — only the climber who drew it can." Only the uploader may delete a topo: "Couldn't delete that photo — only the climber who posted it can."
- A line drawn on somebody's topo must be for a climb at the same place.
- A caption has no length limit, but a blocked word is refused: "That caption can't be posted. Please reword it."
- A climber may mark a notice read or delete it, but not rewrite it: "a notice cannot be rewritten".
- Accepting terms with nothing to record says "Nothing to accept." A failed save says "That could not be recorded — try again."

## Reads and writes

**Tables read**
- Queues: `contributions`, `route_flags`, `user_reports`, `content_reports`, `moderation_appeals`, `accessibility_reports`, `app_feedback`, `gps_submissions`, `route_base_pin_changes`, `data_requests`.
- Standing: `account_standing`, `contribution_standing`.
- Decisions and advice: `moderation_actions`, `safety_ai_suggestions`, `user_notices`.
- Details: `contribution_fields`, `routes`, `areas`, `profiles`.

**Tables written directly**
- `contributions` (delete a photo), `topos` (delete), `topo_lines` (add, change, delete).
- `content_reports` (add, dismiss), `user_reports` (change status).
- `user_notices` (read mark, delete), `profiles` (`terms_accepted_version`, `terms_accepted_at`).

**Through database functions**
- `report_content` and `file_appeal`. They look at `messages`, `crews_messages`, `crews`, `crew_members`, `group_posts`, `group_events`, `groups`, `comments`, `climb_logs`, `topos`, `topo_lines`, `user_lists`, `profiles` and `vouches`.
- `moderate_content` and `set_account_standing`. They change those same content tables, plus `account_standing`, `moderation_actions` and `user_reports`.
- `approve_field_contribution`, `reject_field_contribution`, `set_contribution_standing`, `set_route_field_confidence`, `route_field_confidence_map`: these use `contributions`, `contribution_standing`, `route_field_confidence`, `route_field_evidence`, `moderation_actions` and `user_notices`.
- `file_route_flag`, `resolve_route_flag`: `route_flags`.
- `set_route_photo_caption`: `contributions`.
- `my_profile`: `profiles`.

**Storage bucket:** `topo-photos` (deleting files).

**Background function:** `notify-safety-report`, which sends email through Resend.

**Outside service:** Supabase sign-in, to know who is signed in (`getSession`). A ban also sets the sign-in account's `banned_until`.

**How often lists refresh by themselves.** Queue counts and notices every 2 minutes. Both kinds of standing every 5 minutes. The list of editable details is kept for an hour.

## What else changes

- **An approved edit** changes the climb or area page for everyone, locks the detail, and earns the author points.
- **A decision** is written to `moderation_actions`, so the desk has a history.
- **Taking content down** closes every open report about that item.
- **Bringing an account back** lets the climber post again. It does not bring back content that was removed.
- **Deleting a topo** deletes every line drawn on it.
- **Taking down a reported photo** deletes its reports too, because they hang on that row.

## Limits and known gaps

- Looks wrong: `lib/db-moderation.js:625`. The number of earlier reports about a climber is counted from rows, asked with a limit of 5,000. The server gives 1,000 at most, so the numbers can come out low once there are more.
- Looks wrong: `lib/db-moderation.js:575`. When a topo is deleted, the answer about deleting its file is not looked at, so a file left behind is not noticed.
- Looks wrong: `supabase/functions/notify-safety-report/index.ts:36`. The list of content names has no entry for a vouch, so the email about a reported vouch says "a climber".
- *Remove content* does not touch photos on climbs or suggested edits, and it does not clear the profile.
- Reporting content does not refresh my own list of filed reports by itself.
- A photo report sends no email. Admins get the notice in the app.
- Emails go out only when the mail key is set on the server. Not confirmed: whether it is set today.

## Where the code is

- `lib/db-moderation.js`: everything on this page.
- `lib/db-contributions.js`: sending edits, and the lists of answers to refresh.
- `lib/db.js`: the one place screens import these functions from.
- `review/ReviewDesk.jsx` and `review/SafetySection.jsx`: the desk.
- `src/components/SuggestFix.tsx`: the edit sheet, which shows a paused climber the way to appeal.
- `supabase/functions/notify-safety-report/index.ts`: the report email.
- `SUPABASE_FUNCTIONS.sql` and `SUPABASE_SCHEMA.sql`: the database rules.
