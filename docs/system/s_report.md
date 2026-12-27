# Reports and safety

This part is every way a climber can tell ClimbMatch that something is wrong, or be told that something is. It covers reporting a person, reporting something a person posted, warning others about a closure or hazard at an area, reading a fire weather alert, and seeing (and appealing) a decision about your own account or content.

## What it does

**Report a climber** (`ReportModal`, opened by `ReportUserSheet`). The link is at the bottom of a climber's profile. The box says "Reports are confidential and reviewed by our team." and shows:

- "WHY ARE YOU REPORTING?" with eight reasons: Harassment or abuse, Unsafe or dangerous behavior, Fake profile or impersonation, Inappropriate or threatening messages, Spam or scam, Faked climbs or rankings, Someone is in danger, Other.
- "DETAILS (optional)", a free text box.
- A tick box "Also block" with the person's first name. It says they will not be able to message you or see your profile, and that you can undo it in Settings.
- A button that reads "Submit report", or "Submit report and block" when the box is ticked. It stays off until a reason is picked.

**Report something posted** (`ReportContentSheet`). The Report control appears on chat messages, comments, trip reports, topo photos, lines drawn on a topo, area photos and vouches. The sheet says the person is not told who reported it, and that a copy of what you report is saved with the report. It has nine reasons: Harassment or bullying; Hate or discrimination; Threats or violence; Sexual or explicit content; A child may be at risk; Spam or scam; Shares someone's private information; Dangerous or false safety information; Something else. Under "ANYTHING ELSE? (optional)" you can write up to 2,000 characters. A note says a person decides, and that an AI service may read the text of the report without your name. The button reads "Send report" or "Report and block", then "Sending…".

**Report an area photo** that came from a climb's own photo list. This has no sheet: the photo strip shows four buttons, "Not this route", "Inappropriate", "Not their photo" and "Something else". One tap files it.

**Raise a warning about an area** (`AreaWarningSheet`). The button on an area page reads "Closure or hazard here? Raise a warning". The sheet asks:

- "What kind?": Closure, Nesting closure, Loose rock, Bad fixed gear, Road or gate, Other hazard.
- "What should climbers know?": 10 to 400 characters, with a counter.
- "Show it until": a date. It starts 30 days out and can be at most 180 days out.

**Read a fire weather alert** (`FireAlertSheet`). It opens from the fire map and from the fire panel on a climb. It shows the alert's name, when it is in effect ("In effect …" or "Issued for later, …"), the weather service's own headline, area, description and "What to do", and a link to the weather.gov page for that spot.

**Notices about you** (`lib/SafetyNotices.jsx`):

- Suspended or banned accounts see a red notice at the top of every tab, with the reason and "Appeal this decision".
- A climber whose route edits were turned down sees a notice on the forms for adding or fixing info.
- `AppealSheet` asks "WHY SHOULD WE LOOK AGAIN?" with room for 2,000 characters.

**Reports you've filed** is a list on your Profile (`lib/UserReports.jsx`). It shows the first three, then the rest on request, each with the reason, who it was about, a state (Filed, Being looked at, Closed) and its age in days.

## Step by step

**Reporting a climber**

1. Tap Report on the profile. The profile closes and the box opens.
2. Pick a reason and send. The box closes straight away.
3. If you ticked the block box, the block is made first and separately, so a failed report still leaves the person blocked.
4. `submitReport()` adds a row to `user_reports` with state "open".
5. If you are signed in, the background function `notify-safety-report` is asked to email the reviewer.
6. You see "Report filed — a reviewer sees it in their queue. You can block … from their profile. Nobody is paged, so this won't be instant."

**Reporting something posted**

1. Tap Report on the item. The sheet opens.
2. On send, `reportContent()` calls the database function `report_content`. It checks that you can see the item, finds who wrote it, and copies the text (up to 8,000 characters) and its photos into `user_reports`.
3. If three different climbers now have an open report on the same item, it is hidden at once ("held") until a person decides. A profile is never hidden this way.
4. The email function is asked to alert the reviewer. You see "Reported — it's in the ClimbMatch Safety review queue."

**Raising a warning**

1. Fill the sheet and tap Send. `submitAreaWarning()` adds a `contributions` row of kind `area_warning`.
2. The sheet changes to "Warning raised" and "It is on the page now".
3. The banner (`AreaWarningsBanner`) shows it on that area, on every area inside it and on every climb there. It reads "Reported by a climber · date · until date". No name is shown.
4. A reviewer later keeps it up or takes it down with `resolve_area_warning`. You get a notification either way.

**Appealing**

1. Tap Appeal on the notice, or on your own hidden message, comment, vouch or topo.
2. `fileAppeal()` calls `file_appeal`, which checks the thing really is yours and really is hidden or restricted, then adds a `moderation_appeals` row.
3. You see "Appeal sent — a person at ClimbMatch Safety will review it." If it is granted, the account, editing right or content is restored.

## States and edge cases

- **Child at risk, or threats or violence** (posted content) and **Someone is in danger** (a person): the block box is not offered. A box tells you to contact emergency services first and that a report here does not reach them. For a child it also names the NCMEC CyberTipline.
- **Already blocked**: the block box is replaced by "You've already blocked …".
- **Fire alert**: "Loading…"; "Couldn't load the text — the weather service didn't answer."; "This product has expired or been replaced, so its text is no longer published."; "No text was published with this product." The text is kept five minutes and a failed read is tried once more.
- **Warning banner**: nothing is drawn when there are none. A failed read says "Couldn't check for access warnings", so it is never mistaken for "none". Up to 50 warnings come back, newest first, and they are kept five minutes.
- **Signed out**: Report controls on posted content are not drawn. The warning button reads "Closure or hazard here? Sign in to raise a warning". A person report can be stored without an account; it is marked "signed-out" and sends no email.
- **Offline**: the save fails and the sheet stays open with what you typed, for posted content, warnings and appeals. A failed report about a person says "Couldn't file that report — check your connection and try again." and its text is gone, because that box closes before the answer arrives.
- **Sending twice**: reporting the same item again updates your first report and reopens it. A second appeal while one is open replaces its text. Reporting the same photo twice from the area strip is accepted quietly.
- **A build with no database**: a report about a person says it was "Saved on this device only", though only the block is kept.
- Your account's state is read again every five minutes.

## Rules

- You cannot report your own content ("you cannot report your own content") or something you cannot open ("that content is not available to report").
- At most 30 reports in a day on posted content: "you have filed a lot of reports today — try again tomorrow".
- At most 5 warnings in 24 hours: "You've raised a lot of warnings today — try again tomorrow." A warning starts today, is checked against the blocked-words list ("That wording can't go on a page. Please rephrase it."), and is refused if your editing is paused. Admins skip these checks.
- Warnings are not offered on the world, a country or a state.
- You can read your own reports and appeals. Only an admin reads everyone's. Nobody but an admin can change one.
- The reviewer's decision about another climber is never shown to you; your list only says "Closed".
- A suspended account "can read, but … can't post, message, comment, send friend requests or edit your profile". Three turned-down edits pause editing for 90 days; five close it.

## Reads and writes

- `user_reports`: written by both report sheets; read for your own list (latest 50).
- `content_reports`: written by the four-reason area photo report.
- `contributions`: written for a warning (kind `area_warning`); read through the function `area_warnings_at`.
- `moderation_appeals`: written by `file_appeal`.
- `account_standing` and `contribution_standing`: read for the notices.
- `moderation_actions`: a row is added when three reports hide an item.
- `blocked_users`: written when you also block.
- `screening_terms`: the blocked-words list, read by the database only.
- `user_notices`: the result of a warning is sent here.
- Hidden state is written on the item's own table: `messages`, `crews_messages`, `group_posts`, `group_events`, `comments`, `climb_logs`, `groups`, `topos`, `topo_lines`, `user_lists` or `vouches`.
- Background function `notify-safety-report`: emails the reviewer. It acts only for the report's own author, only within 30 minutes, once per report, and 30 times a day per person.
- Outside service: `api.weather.gov` for the alert text, and links to `forecast.weather.gov` and `www.weather.gov`.

## What else changes

- Every report about a person, a photo or an appeal puts a notification in each admin's bell and adds to the Review desk's Safety count.
- Blocking also removes the person from your friends and friend requests.
- A held item disappears for others. Its author sees "Hidden while ClimbMatch Safety reviews it", or "Removed by ClimbMatch Safety — only you can see it", with an Appeal link.
- A warning appears on every climb page under that area until its last day, unless it is taken down first.

## Limits and known gaps

- Nobody is paged. The review target written in the alerts is 24 hours.
- A person report has no daily limit in the app's own code; the 30-a-day limit is in `report_content` only.
- Suspending, banning and deciding reports happens on the Review desk, not here.
- Groups have their own report box, on the group's page: a post or comment can go to the group's managers (`group_reports`), to ClimbMatch, or both; the group itself goes to ClimbMatch. `report_content` also accepts `group_event`, `list` and `profile`, but no Report control that sends those was found in the app's code.
- Looks wrong: `supabase/functions/notify-safety-report/index.ts:36` has no words for a reported vouch, so the email to the reviewer calls it "a climber".

## Where the code is

- `src/components/ReportUserSheet.tsx`, `src/components/ReportModal.tsx`: reporting a person.
- `lib/ReportContentSheet.jsx`: reporting something posted. `lib/reportBus.js` lets any screen open it.
- `lib/AreaWarningSheet.jsx`, `lib/areaWarnings.js`, `src/components/AreaWarningsBanner.tsx`: warnings.
- `lib/FireAlertSheet.jsx`, `lib/fire.js`: the fire alert text.
- `lib/SafetyNotices.jsx`: `AccountStandingNotice()`, `ContributionStandingNotice()`, `AppealSheet()`.
- `src/components/AreaPhotoStrip.tsx`, `lib/photoReasons.js`: the four-reason photo report.
- `lib/UserReports.jsx`: the list of reports you filed.
- `lib/db-moderation.js`: `reportContent()`, `reportPhoto()`, `fileAppeal()`, `useMyStanding()`; `lib/db-contributions.js`: `submitReport()`, `submitAreaWarning()`, `useAreaWarnings()`.
