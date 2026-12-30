# Logbook

The Logbook is your own record: climbs you want to do, climbs you have done, challenges, and places and plans you saved. It also holds the form for logging a climb, the import from other apps, the Calendar, the trip report page and Year in Climbing.

## What it does

**Objectives** (`src/components/ObjectivesList.tsx`, `lib/ListsManager.jsx`)

- *My Objectives* is the list your Save button fills. Below it are lists you make yourself.
- Filter by discipline or state. Sort by newest, target day, name or grade. A search box appears with more than four climbs. Eight show, then the rest.
- Open a row for *Find partners* (or the state of your crew: Forming, Ready ✓), a *Target day*, "Start a crew for" that day, and *Log*. A climb already done says "✓ Logged ›", and "Still want it" puts it back in play for partners and alerts.
- *Select* picks several climbs to share or remove. Swiping left removes one.
- "+ Create custom list": a name (80 characters), a description (500), then climbs. Each list can be renamed, shared, saved as PDF, deleted, or switched to "Show on my profile".
- *Recent condition reports*: reports from the last 90 days on your objectives, three climbs first.

**Completed.** "Log a past climb", "Import climbs" and "Download as CSV". A strip of the last 12 months (`LogMonthStrip`) shows summits, sends and attempts; tap a month to see only that month. The list can be filtered and sorted. Each climb can be viewed, edited, deleted or given a trip report. A line says whether partners confirmed it: "Waiting on …", "Confirmed by …" or "Disputed by …".

**Challenges.** Peak lists, classic climbs and milestones, with your progress worked out from your logs.

**Saved.** *Areas*, *Peaks*, *Itineraries* and *Offline*. Add a place by name or by browsing (`SavedPlaceAdd`). *List me* beside a place puts you in partner search there. Itineraries are day plans you wrote; share them, save as PDF, copy to a crew or delete. Offline lists the climb maps on this device.

**Logging a climb** (`LogClimbSheet`, drawing `lib/LogAscent.jsx`). The top of the form names the climb, its grade and where it is, so climbs that share a name can be told apart. The short form asks for the date, the style (Lead, Redpoint, Summit, Attempt and so on) and stars. After saving you can add more: your grade, the road, the walk in, conditions, hazards, times, camps, rappels, a write-up, beta, gear, photos, a topo, a GPS track and who you climbed with. *Report conditions* files only what you found, without logging a climb.

**Trip report page** (`lib/TripReport.jsx`). Shows only what the climber entered, with photos, track, partners, comments, Kudos, Share and Report.

**Calendar** (`lib/Calendar.jsx`). A month grid (`lib/MonthGrid.jsx`) and a list by day: agreed crew days, days being discussed, your target days, and group events. "Add to calendar" saves a file your phone's calendar can open.

**Year in Climbing** (`src/components/YearInClimbing.tsx`), opened from the Menu. Days out, climbs, pitches, summits, areas and partners, compared with the year before; hardest climbs; a ridge drawn from your months; home area; and first and last climb. "Save image", "Copy my year" and Share.

## Step by step

**Logging a climb**

1. Open a climb and tap Log, or use "Log a past climb" and find it (`LogRoutePicker`).
2. Fill in the date and style, and save.
3. The climb appears in your logbook at once. A copy is kept on this device until your account has it.
4. Photos are uploaded with their location removed, then the row is saved in `climb_logs`.
5. The form then says "It's in your logbook." Anything you add after that saves as you go.
6. If you ticked "I'd climb with them again" for a friend, a vouch goes on their profile once the climb is saved.

**Importing** (`LogImportSheet`)

1. Choose a CSV file from Mountain Project, theCrag or 8a.nu.
2. Check which column is which. If dates could be read two ways, say which is right.
3. "Find these climbs" looks up every name, five at a time, and compares the place.
4. Review: *Found*, "Which climb did you mean?", *Not added* and *Skipped* (already logged that day, unreadable date, or a date in the future).
5. Choose who can see them: your usual setting, or "Just me".
6. They are added 50 at a time. If the connection drops, running the same file again skips what went in.

**Setting a target day.** Pick a day on an objective. It is saved to `objective_target_days` and kept on the device too. If it cannot be saved, it goes back to what it was, with a message.

**Reading a shared list.** A list's link opens `SharedListView`: its name, its owner and its climbs, or "This list is private, or its owner has deleted it."

## States and edge cases

- **Loading:** "Loading your climbs…", "Loading your objectives…", "Loading your lists…", "Loading your saved places…".
- **Failed:** "Your logged climbs didn't load, so this is not an empty logbook — check your connection and try again." Import and CSV are switched off until they load.
- **Empty:** "Log your completed climbs here" with "Log your first climb"; "Nothing here yet. Open a climb and tap Save…"; "No saved areas yet."; "Nothing on the calendar yet."
- **No signal:** the log stays on the device and is marked "Not in your account yet. It's kept on this device and sends itself".
- **The account refused it:** "Not saved to your account. Open it and check the date and numbers".
- **Typed partner names not loaded:** the log form says "Names you typed on this climb before haven’t loaded. They’re safe." It takes no new typed name until they have; tagging people works, and saving leaves the stored names alone.
- **A delete that fails:** the climb comes back: "Couldn't delete that — it's still in your logbook. Try again."
- **Guest:** nothing keeps a guest's log, so *Log*, *Log a past climb* and *Report conditions* open the sign-in window instead of the form, with "Sign in first — climbs and reports are saved to your account."
- **Import:** a climb that could not be looked up because of the connection is counted apart from one that is not in the catalog.
- **Private climb:** its link opens the climb's page, not the report.
- **Year with no climbs:** "Nothing logged in 2026 yet."
- **Calendar:** past days are left out. A group event you have not said yes to is under "Other events".

## Rules

- You can only change or delete your own logs.
- Who can see a report comes from one setting in Settings › Privacy & safety: everyone, friends, crew or only you. The form has no chooser.
- A private report still feeds the climb's conditions, without your name.
- A date more than a day ahead is refused.
- Limits: 1 to 99 pitches, up to 60 nights out, up to 10 camps, up to 200 rappels, 1 to 5 stars. An imported note is cut at 4,000 characters.
- Changing the climb, date or style clears partners' confirmations. Taking a partner off clears theirs.
- A partner you type by name cannot confirm a climb; one picked from ClimbMatch can.
- Conditions reports are never counted as climbs.
- Notes are checked for banned words when saved.

## Reads and writes

- `climb_logs`: every logged climb and conditions report. `climb_log_confirmations`: partners' answers. `climb_log_partner_names`: names you typed.
- `objectives`, `objective_target_days`: what you want to climb, and when.
- `user_lists`, `user_itineraries`, `saved_areas`: lists, day plans and saved places.
- `partner_areas`: the *List me* switch.
- `crews` and `crew_members`: the Calendar, plan sharing and tagging crewmates. `group_events` and `group_event_rsvps`: Calendar events.
- `vouches`: from "I'd climb with them again". `kudos` and `comments`: on trip reports.
- `contributions`: a sun vote, an offered GPS line or a new map point from a log. `topos`: a topo photo you attached.
- `routes`, `areas`, `profiles`: names and grades, places, people.
- `topo-photos`: the public file store for log photos.
- `user_notices` and `push_outbox`: notices and phone alerts.
- On this device: logs not yet sent (`lib/unsentLogs.js`), your sort choices and target days.
- Background functions: `screen-content` can look at a saved report, and `send-push` delivers alerts.
- No outside service is used by the import; you bring the file.

## What else changes

- Logging a climb marks the objective as done, and updates your profile, challenges, badges and Ranks.
- Other climbers with that climb on their objectives may get "… logged it. It's on your objectives." If they may not see your report, it says "A climber". This is only for climbs dated in the last 14 days.
- Partners you tag are asked to confirm.
- Stars change the climb's rating. Conditions and hazards change its Conditions and Reports tabs.
- Logging a crew's climb asks you who showed up, and offers vouches (`PostClimbSheet`).
- Year in Climbing keeps your top partner's name out of what you share.

## Limits and known gaps

- The Calendar does not send reminders of its own, and says so.
- Import reads CSV files only, and matches exact names. A climb filed under another name must be logged by hand.
- The CSV download holds nine columns; it does not include photos, times or conditions.
- Year in Climbing gives no total of feet climbed.

## Where the code is

- `src/components/LogbookTab.tsx`: the four tabs. `lib/MyAscents.jsx`: Completed. `src/components/Challenges.tsx`: Challenges.
- `src/components/ObjectivesList.tsx`, `lib/ListsManager.jsx`, `src/components/SharedListView.tsx`, `src/components/ShareExportRow.tsx`: lists.
- `src/components/LogClimbSheet.tsx`, `lib/LogAscent.jsx`, `src/components/LogRoutePicker.tsx`, `src/components/PostClimbSheet.tsx`, `lib/deleteLogEntry.js`, `lib/unsentLogs.js`: logging.
- `src/components/LogImportSheet.tsx`, `lib/logImport.js`: import.
- `lib/Calendar.jsx`, `lib/MonthGrid.jsx`, `lib/calendarAgenda.js`, `lib/targetDayWrites.js`: Calendar and target days.
- `src/components/SavedPlaceAdd.tsx`, `src/components/ListMeSwitch.tsx`: saved places.
- `lib/TripReport.jsx`, `src/components/YearInClimbing.tsx`, `src/components/LogMonthStrip.tsx`, `src/components/DiscBadges.tsx`.
- `lib/DesktopShell.jsx`: `downloadLogbookCsv()`. This file also holds the website's search box and page titles.
- `lib/db-logs.js`, `lib/db-lists.js`, `lib/db-crews.js`: the database calls. `ClimbMatch.jsx`: `syncLogToDb()`.
