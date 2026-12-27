# Settings

Settings is where you choose who sees you and who can reach you, what you are notified about, how figures and dates are written, and what happens to your data. It opens from the Menu.

## What it does

A small box with four rows. Each opens its own page with a ← to come back; tapping outside or pressing Escape closes it too.

**Privacy & safety**

| Setting | Choices | What it does |
|---|---|---|
| Show me on leaderboards | on / off | off keeps you out of every ranking |
| Show mutual friends | on / off | off stops you being named as a mutual friend, and hides the ones on your profile |
| Who can send you friend requests | Everyone, Friends of friends, Nobody | the database refuses the others |
| Who can invite you to a crew | Everyone, My friends, Nobody | the database refuses the others; invites you already have stay |
| Who can read your trip reports | Everyone, My friends, Just me | used for every new report |
| Show my name when I'm viewing a climb | on / off (starts off) | off still counts you among those viewing, with no name or photo |
| Show my real name publicly | on / off | off shows your username; the row names both |
| List me in partner browse | on / off | off removes you from browsing; people can still search for you by name |
| Show my photos on my profile | on / off | hides the strip from others, does not delete it |
| Which messages reach my inbox | Show me every message, Send non-friends to Message requests, Show friends & crew only | filters what you see; anyone can still write |
| Show my résumé | on / off | headline, courses, conditioning and the climbs you added by hand |

Under *Safety*: restricted climbers, with *Unrestrict* beside each (3 shown, then "Show all"), and *Blocked climbers*, which says how many and opens the list.

**Notifications.** *Phone notifications on this device*, when this device and account can use them. Then five switches: *Crew updates*, *Condition reports*, *Your objectives*, *Requests & vouches*, *Discussion*. All start on.

**Your data & account**
- **Account:** the address you signed in with and *Sign out*; a guest gets *Sign in*.
- **Climbing profile:** *Edit profile*, and *Edit climbing & grades*, which opens the setup walk.
- **Your conditions:** the weather you like. Pick a kind of climbing, then a temperature range. Crag kinds also have wind, drying time after rain, humidity, sun or shade, smoke and the hours of the day. Mountain kinds have their own limits. There is no save button; it says "Saving…" and "Saved."
- **Crew safety check:** your usual risk tolerance, *Conservative*, *Moderate* or *Aggressive*. A second tap clears it. Each crew's safety check starts from it.
- **Display:** units (*ft · mi* or *m · km*); also show grades in French, UIAA, Ewbank or Font; date and time format (*Match my device*, *US*, *International*), with an example written out.
- **Your data:** *Export my data*, *Opt out of non-essential processing*, *Delete my account & data*. For a guest the last reads *Stop browsing as a guest*.

**Legal & help.** Community Guidelines, Terms of Service, Privacy Policy, Accessibility, *How ClimbMatch works*, *Support and contact*.

*How your data is used* is a separate sheet, opened from the Menu, with 12 short sections in plain words.

## Step by step

**Changing a privacy switch.**
1. It moves at once.
2. The new value is written to your `profiles` row.
3. If that fails, it moves back and says so, for example "Couldn't save that — your leaderboard setting is unchanged."

**Changing who can read your trip reports.**
1. The choice is saved for new reports.
2. If earlier reports have another setting, you are asked "Make your N earlier reports “My friends”?", with a line on what that means.
3. *Apply to all N* changes them all in `climb_logs` and says how many changed. *Leave them as they are* changes none, and says the earlier ones keep their own setting.
4. While some differ, a button "Apply to my N earlier reports too" stays on the page.

**Downloading your data.**
1. *Export my data*, then *Download my data*.
2. The app reads your profile and every kind of row that is yours, four tables at a time.
3. A file named `climbmatch-my-data-<date>.json` is saved: "Your data was downloaded." Photos and videos are listed in it, not included.
4. If any one read fails, nothing is saved: "Couldn't read all of your data, so nothing was downloaded."
5. To ask for something that is not in it, write what is missing and press *Send request*. The opt-out sheet works the same way, but the note is optional. You see "Request sent. We'll reply by email."

**Deleting your account.**
1. *Delete my account & data*, then *Delete* on "Delete your account?".
2. The background function `delete-account` checks who you are and that the request says DELETE. An admin account is refused.
3. It removes your files from the `topo-photos` and `chat-videos` stores, and removes your suggested edits. Approved edits stay without your name; approved GPS tracks stay as "Anonymous".
4. It deletes the login, which takes the rest of your rows with it, and checks that the profile is gone.
5. You are signed out: "Your account has been deleted." If it fails you are told, and stay signed in.

**Turning phone notifications on or off** works as described in `docs/system/s_notifs.md`.

## States and edge cases

- **Guest:** Privacy & safety shows only an explanation and *Sign in*. The data sheet says to sign in first. Crew safety check is hidden.
- **Loading:** "Loading your saved settings…". The switches that live on your account are not drawn until they are known, so none shows a wrong position.
- **Could not load:** "Couldn't load your saved settings. Nothing has changed: they still apply." with a retry.
- **Always available** while the account's settings load: viewing a climb by name and the inbox filter, because they live on the device.
- **Phone notifications:** four other faces. "Couldn't check phone notifications" with *Try again*; "Add ClimbMatch to your Home Screen first" on an iPhone in Safari; "Blocked in this browser"; and nothing at all when the device cannot do it.
- **Your conditions could not be saved:** "Not on your account yet." The choice stays on the device and is sent later.
- **Blocked list failed:** "Couldn't load your blocked climbers".
- **Defaults:** feet and miles; the device's date format; no extra grade scales; every message in the inbox.

## Rules

- Friend request, crew invite and trip report choices are enforced by the database, not only hidden on screen.
- A private or friends-only report still adds its conditions to the route for everyone, without your name or words. The setting says so.
- Restricted and blocked climbers are never told.
- Only you can write your own settings. Only you and an admin can read your data requests, and only an admin can close them.
- The download leaves out other people's private records about you, such as votes to remove you from a crew. The list of what is left out and why is in `lib/dataExportTables.js`.

## Reads and writes

- `profiles`: `show_on_ranks`, `mutuals_visible`, `requests_from`, `crew_invites_from`, `trip_reports_default`, `show_name`, `discoverable`, `photos_public`, `resume_public`.
- `climb_logs`: the visibility of your earlier reports.
- `profile_condition_prefs`: Your conditions, saved 0.6 seconds after the last change.
- `notification_state`: the five notification switches.
- `restricted_users`, `blocked_users`: read; a restriction can be lifted here.
- `data_requests`: a new request.
- `push_subscriptions`, with `push_config`, `push_subscribe`, `push_unsubscribe`.
- The download reads more than 60 tables, named in `lib/dataExportTables.js`, plus `my_profile`, `vouches_given`, `vouches_about` and `my_trip_reports_about_me`.
- Background function: `delete-account`. It also clears `contributions`, `gps_submissions`, `gps_notifications` and `crew_email_invites`.
- On the device: `climbmatch-units`, `climbmatch-datefmt`, `climbmatch-grade-scales`, `climbmatch-inbox-filter`, `climbmatch-visible-browsing`, `climbmatch-notif-prefs`, `climbmatch-risk-<account>`, `climbmatch-cond-prefs-v2`.
- Outside services: none, apart from the browser maker's push service when phone notifications are turned on.

## What else changes

- Units, dates and extra grade scales change every screen at once.
- Your conditions change the score and the day checks on every climb's Conditions tab.
- Turning off a kind of notification hides those rows in the bell and on Home.
- A data request appears on the Review desk.
- Leaving partner browse removes you from other climbers' Find lists.

## Limits and known gaps

- Units, date format, extra grade scales, the inbox filter, the viewing-by-name switch and risk tolerance stay on one device. They do not follow you to another.
- Three more controls are written but switched off (`PRIVACY_CONTROLS_LIVE` in `ClimbMatchCore.jsx` is false): approximate location only, who can see my full profile, and show my online status.
- A deletion that fails part of the way may already have removed your files, since they go first. Running it again finishes the job.
- *How your data is used* says ClimbMatch does not run ads. The code can show ads, and does so only if an advertising account is set in the website's settings (`lib/Ads.jsx`). Not confirmed: whether one is set. If it is, that text is wrong.
- The legal pages call the row "Settings → Your data → Delete my account"; on screen it is "Your data & account" and "Delete my account & data".

## Where the code is

- `src/components/SettingsMenuSheet.tsx`: the four rows.
- `src/components/SettingsPrivacySheet.tsx`, `src/components/SettingsNotifsSheet.tsx`, `src/components/SettingsDataSheet.tsx`, `src/components/SettingsLegalSheet.tsx`: the four pages.
- `src/components/PrivacySheet.tsx`: How your data is used.
- `src/components/DataRequestSheet.tsx`: export and opt out. `src/components/DeleteAccountConfirm.tsx`: the delete question.
- `lib/browse-visibility-pref.js`, `lib/inbox-pref.js`, `lib/units-pref.js`, `lib/date-pref.js`, `lib/grade-scales-pref.js`, `lib/risk-pref.js`, `lib/notif-pref.js`: choices kept on the device.
- `lib/CondPrefs.jsx`: `CondPrefsControls()`. `lib/dataExport.js`: `downloadMyData()`.
- `supabase/functions/delete-account/index.ts`: the deletion.
- `lib/auth.js` `saveProfile()`, `lib/db-admin.js` `raiseDataRequest()` and `deleteMyAccount()`, `lib/db-logs.js` `setAllMyTripReportVisibility()`, `lib/db-social.js`, `lib/db-partners.js`, `lib/db-profile.js`.
- `ClimbMatch.jsx`: `changeTripReportsDefault()`, `applyTripVisToPast()`, `toggleRestrict()`.
