# Safety and moderation

These ten database tables hold what keeps climbers safe: the reports people file, the decisions made about them, appeals, who is suspended or banned, the notices a climber is sent, the words that are screened, and who has blocked or restricted whom.

## What it does

A table is a list of rows. "Admin" means an account marked `is_admin` on its profile. "Reviewer" means an admin, or a climber marked `is_reviewer` whose account is in good standing. "Service key" is the server's own key, which skips all the rules.

Much of this content has a `moderation` value: `visible`, `held` (hidden until someone decides) or `removed`.

**`user_reports`: one report about a climber or about something they posted.**
- `reporter`: who filed it. Empty when a signed-out person filed it, or when the automatic screen did.
- `reporter_label`: says `signed-out` or `Automatic screening` when there is no reporter.
- `reported_id`, `reported_name`: who it is about. `reason`, `detail`: why.
- `status`: `open` (default), `reviewing`, `actioned` or `dismissed`.
- `reviewed_by`, `reviewed_at`: who handled it and when.
- `target_kind`, `target_id`: the thing reported. Kinds: `message`, `crew_message`, `group_post`, `group_event`, `comment`, `trip_report`, `group`, `topo`, `topo_line`, `list`, `profile`, `vouch`. Both are empty for a report about a climber in general.
- `snapshot`, `snapshot_media`, `snapshot_at`: a copy of the words and pictures, taken by the database when the report was filed. An edit or delete afterwards does not change the copy.

**`content_reports`: one report about one route photo.**
- `contribution_id`: the photo (a row in `contributions`). `route_id`: the route.
- `reason`: `not_this_route`, `inappropriate`, `not_their_photo` or `other`.
- `status`: `open` or `dismissed`. One report per climber per photo.

**`moderation_actions`: the log of decisions.** One row per decision: `actor` (empty when automatic), `action`, `target_kind`, `target_id`, `target_owner`, `report_id`, `note`. Actions cover content (`remove`, `hold`, `restore`, `auto_hold`), accounts (`suspend`, `ban`, `reinstate`, `remove_all`), route edits (`approve_contribution`, `reject_contribution`, `contrib_warn`, `contrib_restrict`, `contrib_ban`, `contrib_reinstate`, `lock_field`, `unlock_field`, `flag_fixed`, `flag_dismissed`, `withdraw_approval`) and reviewers (`grant_reviewer`, `revoke_reviewer`).

**`moderation_appeals`: a request to look again.** `appellant`, `target_kind`, `target_id`, `message` (1 to 2,000 characters), `status` (`open`, `upheld` or `reversed`), `decided_by`, `decided_at`, `decision_note`. Only one open appeal per person per thing.

**`account_standing`: at most one row per account.** `status` is `active`, `suspended` or `banned`. `until` is only allowed on a suspension. `reason` is shown to the climber. `set_by`, `set_at`. No row means the account is fine.

**`user_notices`: one message from ClimbMatch to one climber.** `kind` is one of: `contribution_approved`, `contribution_rejected`, `contribution_warning`, `contribution_restricted`, `contribution_banned`, `contribution_reinstated`, `contribution_withdrawn`, `flag_resolved`, `safety_report`, `group_approved`, `group_event_cancelled`, `crew_joined`, `crew_request_declined`, `crew_invite_declined`, `crew_reminder`, `crew_member_left`, `crew_removed`, `crew_disbanded`, `crew_full`, `crew_filled`. `title` is 1 to 200 characters, `body` up to 2,000, `link` says where it opens, `read_at` marks it read (archived).

**`safety_ai_suggestions`: one AI suggestion per report.** `report_id`, `report_hash` (so a changed report is looked at again), `summary` (up to 600 characters), `rule` (`threat_or_danger`, `harassment_hate_or_private_info`, `spam_scam_or_fake`, `unsafe_or_false_information`, `not_a_rule_break`, `unclear`), `content_action` (`remove`, `hide`, `keep`, `none`), `account_action` (`none`, `suspend`, `ban`), `urgent`, `reasoning` (up to 1,200), `model`, `checked_at`. It is advice only.

**`screening_terms`: the blocked-word list.** `term` (lower case, 2 to 60 characters) and `category` (`hate`, `sexual`, `threat`, `self_harm`, `spam`).

**`blocked_users`: one row per block.** `blocker`, `blocked`, `created_at`. Nobody can block themselves. One row per pair.

**`restricted_users`: a quieter block.** `restrictor`, `restricted`. The restricted climber is not told. In the app, their direct messages stay out of the inbox and badges and their friend requests stop alerting. One row per pair, never yourself.

## Step by step

**Reporting a post, message, comment or other content**
1. The climber taps Report and picks a reason. The app calls the database function `report_content()`.
2. It refuses a guest, an empty reason, a 31st report within 24 hours, something the reporter cannot see, and their own content.
3. It copies the content into `user_reports` (reason cut at 120 characters, detail at 2,000, copy at 8,000). Reporting the same thing again reopens the same row.
4. If 3 different climbers have open reports on it (never for a profile), the content becomes `held` and `auto_hold` is logged.
5. Admins get a `safety_report` notice. The app also asks `notify-safety-report` to email.

**Reporting a climber from their profile**
1. The app inserts straight into `user_reports`, with no thing and no copy.
2. If "block" was ticked, the block is made first, whether or not the report saves.

**Automatic screening of new content**
1. Before content is saved, it is compared with `screening_terms`, whole words only. A match saves it as `held`.
2. After saving, a held item gets a report from `Automatic screening` and an `auto_hold` log row.
3. Otherwise, if a screening address is set in `app_settings`, the database calls `screen-content`, signed with a secret from `app_secrets`. That function can hold the item through `screening_hold()`. It cannot remove anything.

**A decision**
1. On the Review desk an admin picks Remove, Hold or Restore. `moderate_content()` changes the content, logs it, and closes every open report about it (`dismissed` for restore, otherwise `actioned`).
2. For a profile only Remove works: it clears bio, avatar and photos.
3. For an account, `set_account_standing()` suspends for 1 to 365 days, bans, or reinstates. A reason is required. A ban also stops sign-in for 100 years. "Remove content" marks everything they posted `removed`. Open reports about them are closed.

**An appeal**
1. The author of hidden content, or a restricted climber, writes why. `file_appeal()` checks there is something of theirs to appeal and saves it. Sending again replaces the message.
2. Admins get a notice.
3. `decide_appeal()` upholds or reverses. Reversing restores the content, reactivates the account, or clears the route-editing pause.

**The AI suggestion**
1. `scripts/review-autopilot.mjs` reads open reports with the service key.
2. It skips any that may concern a child or sexual content. Those are never sent.
3. It asks for up to 10 suggestions per run and saves them.

## States and edge cases

- A guest can report a climber but cannot report content, appeal or block.
- A lapsed suspension keeps its row. It counts as active once `until` has passed.
- An admin cannot be suspended or banned with `set_account_standing()`, and nobody can set their own standing.
- The app re-reads your standing every 5 minutes, your notices every 2 minutes, and shows your newest 50 notices.
- "Reports you've filed" lists your newest 50.
- The desk reads up to 300 open reports, oldest first, 100 closed ones, 200 photo reports and 150 appeals.
- Holding content twice does nothing: the screen only holds what is still `visible`.
- A private trip report is not screened. Making it shared screens it then.
- Blocking twice is treated as already blocked. Reporting the same photo twice counts as success.
- A reminder to a crew invite is limited to one a day. If the person blocked or restricted the sender, the sender is told it worked and nothing is sent.

## Rules

Who may do what, as the database policies say:

| Table | Read | Add | Change | Delete |
|---|---|---|---|---|
| `user_reports` | your own; admin all | anyone, guests too: status must be `open`, you may only name yourself or nobody, and no thing or copy | admin | nobody |
| `content_reports` | your own; admin all | signed in, as yourself, `open` | admin | nobody |
| `moderation_actions` | admin; reviewers only route-edit and route-flag rows | functions only | nobody | nobody |
| `moderation_appeals` | your own; admin all | functions only | functions only | nobody |
| `account_standing` | your own; admin all | functions only | functions only | nobody |
| `user_notices` | your own | functions only | your own | your own |
| `safety_ai_suggestions` | admin | service key only | service key only | service key only |
| `screening_terms` | admin | admin | admin | admin |
| `blocked_users` | the blocker | the blocker | nobody | the blocker |
| `restricted_users` | the restrictor | the restrictor | nobody | the restrictor |

"Functions only" means a database function writes the row after its own checks. The service key can do anything.

On `user_notices` a trigger refuses any change to the owner, kind, title, body, link or date ("a notice cannot be rewritten"). In practice only `read_at` can change.

Refusal messages include "sign in to report content", "you cannot report your own content", "you have filed a lot of reports today — try again tomorrow", and "only ClimbMatch Safety can take content down".

A block is one-way in the table, but some effects reach both sides: friend requests and vouches are refused either way. Messages from the blocked person to the blocker are refused. A crew invite is refused both ways; the organizer is told why only when the block is their own (0706).

## Reads and writes

- `user_reports`: filed by the profile report sheet, `report_content()` and the screens; read by the climber, the desk, the email function and the AI script; updated by the desk and the decision functions.
- `content_reports`: filed from the photo viewers; read and dismissed on the desk.
- `moderation_actions`: written by the decision functions; read by the desk's History and appeals.
- `moderation_appeals`: written by `file_appeal()` and `decide_appeal()`.
- `account_standing`: written by `set_account_standing()`; read by the app to show a restricted account.
- `user_notices`: written by `_notify()`; read by the notification list.
- `safety_ai_suggestions`: written by the autopilot script; read by the desk.
- `screening_terms`: read by `screening_match()`.
- `blocked_users`: written from the block list; read by many database functions (messages, crews, partners, leaderboards, push).
- `restricted_users`: written from the restrict list; read by the push queue and crew reminders.

The background functions `notify-safety-report` and `screen-content` work with these tables.

## What else changes

- A new row in `user_reports`, `content_reports` or `moderation_appeals` sends a notice to every admin, with a 24-hour target.
- The email goes only if a mailer is configured, only for your own open report under 30 minutes old, once per report. Limits: 30 per hour per network address and 30 per day per climber. Reasons "A child may be at risk", "Threats or violence" and "Someone is in danger" are marked URGENT.
- A block ends any friendship or pending request between the two, cancels a crew invite or a request to join still waiting between them (0705, 0706), and silences vouches between them.
- Content turned `held` or `removed` is broadcast on the live channel `moderation`, for tables that carry that trigger (comments among them), so open screens drop it.
- Deleting an account: `blocked_users`, `restricted_users`, `account_standing`, `moderation_appeals` and `user_notices` rows go with it. In `user_reports` and `content_reports` the reporter is emptied and the report stays. Reports about the person stay too. `moderation_actions` keeps the row and empties `actor`. Deleting a report deletes its AI suggestion and leaves the log row. Deleting a photo deletes its `content_reports` rows.
- Your data export includes your blocks, restrictions, reports, appeals, standing and notices, not the decision log.

## Limits and known gaps

- Looks wrong: the message after reporting a climber says "Nobody is paged, so this won't be instant", but admins get a notice and the app asks for an email (`src/components/ReportUserSheet.tsx`, line 24; `lib/db-contributions.js`, `submitReport()`).
- The 30-a-day limit applies to `report_content()` only, not to direct inserts.
- The table of rules has no delete policy for reports: they are kept.
- Not confirmed: whether a screening address and the AI keys are set in the live project.
- Not confirmed: how often the autopilot script is scheduled to run.
- Not confirmed: whether any screen lets an admin edit `screening_terms`.

## Where the code is

- `lib/db-moderation.js`: `useMyFiledReports()`, `reportContent()`, `reportPhoto()`, `useMyStanding()`, `fileAppeal()`, `useMyNotices()`, `useSafetyReports()`, `moderateContent()`, `setAccountStanding()`
- `lib/db-contributions.js`: `submitReport()`
- `lib/db-social.js`: `blockUser()`, `unblockUser()`, `restrictUser()`, `unrestrictUser()`
- `lib/db-admin.js`: `useModerationHistory()`, `decideAppeal()`
- `lib/reportBus.js`, `lib/ReportContentSheet.jsx`, `lib/safetyRules.js`, `lib/photoReasons.js`
- `src/components/ReportUserSheet.tsx`, `src/components/ReportModal.tsx`
- `supabase/functions/notify-safety-report/index.ts`, `supabase/functions/screen-content/index.ts`
- `scripts/review-autopilot.mjs`, `scripts/lib/safety-ai.mjs`
- `SUPABASE_SCHEMA.sql`, `SUPABASE_FUNCTIONS.sql`
