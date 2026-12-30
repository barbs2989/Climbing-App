# Your data export

This builds the copy of your data that you can download from Settings. It gathers what your account holds into one file, on your own device, there and then. No person is involved, and the file is not sent to anybody.

## What it does

- `buildMyDataExport()` in `lib/dataExport.js` reads your profile, 64 tables and three special lists, and puts them in one object.
- `downloadMyData()` turns that into a file and saves it. The file is named `climbmatch-my-data-` and the date, and ends in `.json`. JSON is plain text laid out with labels.
- `lib/dataExportTables.js` is the list of what is read, and of what is left out and why.

**What the file starts with:** a line saying what it is and that photos and videos are listed but not included; the time it was made; your account id and email; and your whole profile row.

**What is in it, by table:**

- **Climbing:** `climb_logs`, `climb_log_partner_names`, `climb_log_confirmations`, `climber_resumes`, `objectives`, `objective_target_days`, `saved_areas`, `user_lists`, `user_itineraries`, `partner_areas`, `route_partner_listings`.
- **Profile settings:** `profile_zips`, `profile_condition_prefs`, `profile_tracked_lists`, `profile_emergency_contacts`.
- **People:** `connections`, `blocked_users`, `restricted_users`, `messages` (sent and received), `kudos` (given and received).
- **Crews:** `crews` you made, `crew_members`, `crews_messages` you sent, `crew_email_invites` you sent, `crew_day_acks`, `crew_float_filings`, `crew_rides`, `crew_safety_answers`.
- **Groups:** `groups` you made, `group_members`, `group_join_answers`, `group_posts`, `group_events` you host, `group_event_rsvps`, `group_event_invites`, `group_join_declines`, `group_member_prefs`, `group_post_reactions`, `group_post_saves`.
- **What you added:** `comments`, `comment_likes`, `comment_reactions`, `photo_likes`, `contributions`, `topos`, `topo_lines`, `route_ratings`, `route_difficulty_ratings`, `hazard_votes`, `route_base_checkins`, `gps_submissions`, `route_flags`.
- **Safety and support:** `verification_records`, `user_reports`, `content_reports`, `group_reports`, `moderation_appeals`, `account_standing`, `contribution_standing`, `user_notices`, `app_feedback`, `accessibility_reports`, `data_requests`.
- **Phone notifications:** `push_subscriptions`, but only its id, channel, browser type and two dates. The keys that deliver to your phone are left out.
- **Through database functions:** vouches you gave (`vouches_you_gave`), vouches about you (`vouches_about_you`), and crewmates' trip reports about you that have been revealed to you (`trip_reports_about_you`).

## Step by step

1. In Settings, open **Export my data**. The sheet explains what you will get.
2. Press **Download my data**. The button says "Collecting your data…".
3. Your profile is read first, through the database function `my_profile()`.
4. The 64 tables are read four at a time. Each is read in pages of 500 rows. `messages` and `crews_messages` use pages of 50 and `climb_logs` pages of 100, because a message can hold a photo.
5. The three special lists are read one after another.
6. Tables with nothing in them are left out of the file. The rest go in alphabetical order.
7. The browser saves the file, and a message says "Your data was downloaded."

## States and edge cases

- **Any one read fails:** nothing is downloaded. The sheet says "Couldn’t read all of your data, so nothing was downloaded. Check your connection and try again." A file with a hole in it would look like you never had that data.
- **Not signed in:** the sheet says "You're not signed in, so there's no account to raise a request against. Sign in first." The code itself refuses with "Sign in to download your data."
- **Offline:** it fails as above. No part of it is kept for later.
- **A second tap** while it is working does nothing.
- **No email on the account:** tracks in `gps_submissions` are skipped, because that table is matched by email and not by account id.
- **A new account:** you get your profile and very little else.
- **Row limits:** tables have none. The database functions stop at the newest 500 vouches each way and the newest 200 trip reports.

## Rules

- Every read runs as you, under the same database rules as the rest of the app. The file can only hold what you may already read.
- It is matched to your account id, or to your sign-in email for GPS tracks.
- Things kept back on purpose:
  - **Bookkeeping:** `conversation_state`, `crew_past_state`, `crew_reads`, `notification_state`, `connection_events`, `vouch_marks`.
  - **Sending queues:** `push_comment_pending`, `push_fire_sent`, `push_outbox`, `gps_notifications`.
  - **What other people said or did:** `crew_trip_reports` not yet revealed, `crew_trip_replies`, `crew_departures`, `crew_removal_votes`, `group_bans`.
  - **Our own records:** `app_errors`, `contribution_sends`, `moderation_actions`, `review_bot_accounts`, `review_worklist`, `system_incidents`, `system_team`, `route_field_confidence`.
- The sheet also has a box under "Need something that isn’t in it? Ask us. A person answers, by email."

## Reads and writes

- **Table `profiles`**, through `my_profile()`.
- **The 64 tables listed under What it does.** All are read only.
- **Database functions:** `vouches_given()`, `vouches_about()`, `my_trip_reports_about_me()`. They read `vouches` and `crew_trip_reports`.
- It writes nothing. No file store, background function or outside service is used.
- The "Ask us" box is a separate thing. It saves a row in `data_requests` through `raiseDataRequest()`.

## What else changes

Nothing. The download leaves no record in the database, sends no notice, and changes no other screen.

## Limits and known gaps

- Photos and videos are listed by address or file name. The pictures themselves are not in the file.
- A photo inside a chat message is stored in the message, so it is in the file as text and can make it large.
- The whole file is built in the browser's memory before it is saved.
- Tables are read by page number, not in one frozen moment. If you change something while it runs, the file can mix before and after.
- Chat messages from other people in your crews are not included, only your own.
- Not confirmed: how long it takes, or whether it finishes, for an account with a very large message history.

## Where the code is

- `lib/dataExport.js`: `buildMyDataExport()`, `downloadMyData()` and the page reader `readAll()`.
- `lib/dataExportTables.js`: `EXPORT_TABLES`, `EXPORT_FUNCTIONS`, `EXPORT_LEFT_OUT`.
- `src/components/DataRequestSheet.tsx`: the sheet and its button.
- `src/components/SettingsDataSheet.tsx`: the Settings page that opens it.
