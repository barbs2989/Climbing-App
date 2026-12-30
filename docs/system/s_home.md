# Home

Home is the first tab. It greets you, says what your next climb is, shows what is waiting on you, and gives short ways into the rest of the app.

## What it does

From top to bottom. A section with nothing to say is left out, unless noted.

- **Greeting.** "Good morning" before noon, "Good afternoon" before 6 pm, "Good evening" after that, then your first name, with today's date under it. The hour is the device's own. A guest gets no name.
- **Set up your climbing profile.** A banner for an account with no username, or one that has not finished setup and has no disciplines. A tap opens the setup walk. The ✕ closes it until the next reload.
- **Your next climb.** Drawn here when there is a plan, or when your crews or objectives could not be read. With no plan it moves down, under *Jump back in*.
  - With a crew: the month and day as large figures, the place, and "Locked in" (green), "Proposed" (amber) or "No day picked yet". The whole row opens the crew. With more than one crew, a link reads "All N crews".
  - With no crew but an objective that has a target day ahead: the climb, "Target day", the weekday and "no crew yet", then "Only you see this day." Buttons: *Start a crew for that day*, *Find partners*.
  - With neither: "No climb planned yet. Start a crew and invite climbers into it, or join one." Buttons: *Start a crew*, *Find a crew or partner*. If you have asked to join a crew, the text says the organizer has not answered yet and a *Your crews* button is added.
- **First pitches.** For signed-in climbers: three things to do once, drawn as knots on a rope: *Save a climb you want to do*, *Find a climbing partner*, *Log your first climb*. The heading counts "N of 3". A finished row reads "Tied"; an open one unfolds to a hint and a button (*Open Climbs*, *Open Find*, *Log a climb*). The section goes for good once all three are done.
- **Finish setting up.** A list of gaps with "N left" and a ✕. The possible rows, in order: *Take the quick tour*, *Add your climbing grades*, *Write a short bio*, *Set your availability*, *Verify your email*, *Add your home zip code*, *Add your home city*, *Join a group*, *Add a profile photo*, *Set your conditions*, *Download a state for offline*, *Log your first climb*. The tour and first-log rows are held back while First pitches is showing.
- **Notifications.** One row with a count of new items; a tap folds it open. What waits on you comes first (amber icons), then up to 8 other notifications. Each can be swiped or unfolded. *View all N notifications* opens the full list. At full website width this row is left out, because the panel on the right shows the same list. See `docs/system/s_notifs.md`.
- **Find.** *Explore climbs*, *Near me*, *Find partners*, *Find crews*. *Near me* is on the phone width only.
- **Jump back in.** Four tiles: *My objectives*, *My crews*, *Log a climb*, *Saved*.
- **Get started.** Rows for what you have none of: answer a friend request, find a partner, save a climb, answer a crew invite. No ✕; a row leaves when the thing is done.
- **Climbing lists.** For signed-in climbers: the lists you follow with your count, "Complete" when finished, and *Edit*. With none followed: "Follow the Fifty Classics, the Bulgers or any list, and your progress shows here." and *Choose a list*.
- **Friend activity.** A folded heading that says "N updates". Opened, each row has the friend (opens their profile), the climb and stars (opens the report), and *Kudos*, *Message* and *Vouch*. *Vouch* shows only when the database says you two share a climb, or you have already vouched.
- **Pinned states** (or provinces, by region). A to Z, with when each was last saved to this device, *Update* or *Download*, *Update all*, and *Manage areas →*.

## Step by step

**Choosing "Your next climb".**
1. Home waits for your crews, and shows nothing here until they answer.
2. Crews you only asked to join are not plans and are set aside.
3. For each other crew it takes the day everyone confirmed, or else the day the organizer locked, if that day is still ahead; otherwise the soonest proposed day still ahead. A crew whose days have all passed is skipped.
4. The soonest wins; a crew with no day comes last. It reads "Locked in" when the day is agreed and the crew has company, or the organizer locked it.
5. With no crew left, the soonest target day ahead on an unfinished objective is used, unless you already have a crew for that climb or that crag.
6. With no day to name, it says "No climb planned yet" only when that is known. A failed read of your objectives always says they could not be loaded. A failed read of your target days says so only when you have an objective left to climb: with none, there is no day they could hold, and "No climb planned yet" is said whether or not they were read. When a target day is ahead, a failed read of the climb's details or of the list of finished objectives says so too.

**Giving kudos.**
1. Tap *Kudos*. The button changes at once and a row is written to `kudos` with the climb's name (cut at 200 characters).
2. If the write fails, the button goes back and you are told it could not send kudos.
3. Tap again: "Take back your kudos to <name>?" with *Take back*. Yes deletes the row.

**Update all.**
1. The button lists every state on this device, then every pinned state not on it that has climbs.
2. Offline, it stops: "You're offline — your saved states still open. Update all when you have signal."
3. States are fetched one at a time; the button reads "Updating 2 of 5…".
4. One message at the end, for example "All 5 states updated". A state that failed is named, and its saved copy stays.

**Closing Finish setting up.**
1. The ✕ hides it and stores that on this device, for this account.
2. If grades, bio, availability or verification are still missing, the bell then carries "Finish setting up your profile — add grades, a bio and availability." It waits until the profile has been read, and an email check that has not answered does not count as unverified.

## States and edge cases

- **Name.** For a signed-in climber the greeting line stays invisible until the profile is read, then shows once with the right name. A name remembered on the device is used meanwhile.
- **Loading.** Finish setting up waits for the profile, verification, zip, groups, logbook and downloads. First pitches waits for partners, objectives and logs. Get started waits for partners, objectives and crews.
- **Could not load.** Your next climb says "Couldn't load your crews. Check your connection and try again." or, with no crew to show, "Couldn't load your objectives and target days. Check your connection and try again." The *My objectives* and *My crews* tiles add "couldn't load". Climbing lists says your progress is safe because it comes from your logs. First pitches hides itself. Finish setting up leaves out its grades, bio, availability, home city and photo rows until the profile can be read. A read that failed never counts as "you have none".
- **Guest.** No name, no next climb, no First pitches, no lists. Notifications says "Sign in to get notifications" with a *Sign in* button. Pinned states explains that downloads live in this browser.
- **Offline.** Saved states still open.
- **A section crashes.** Only that section is replaced, with "Something went wrong loading this section" and *Try Again*. The crash is reported.
- **Limits.** Setup shows 2 rows (4 as tiles at website width) before "View N more suggestions". Notifications shows 6 waiting rows when there are more than 7, and 8 others. Friend activity reads the 40 newest shared logs and shows up to 12, using only those of the last 45 days if there are any. Climbing lists shows 5 when there are more than 6.

## Rules

- Your target day and your zip code are visible only to you.
- Friend activity holds only logs whose report visibility is public, crew or friends.
- Kudos can only be given as yourself, on a log that belongs to the person receiving it, and not to someone who blocked you. Only the giver and the receiver can read a kudos row. A restricted account cannot give any.
- A sent friend request counts as having a partner on Home, even after it was declined, so Home does not reveal a decline. Incoming requests older than 90 days are not counted.

## Reads and writes

Home itself asks the database only which friends you may vouch for; the rest is read by `ClimbMatch.jsx` and handed in.

- Reads: `profiles` (through `my_profile`), `profile_zips`, `verification_records`, `objectives`, `objective_target_days`, `climb_logs`, `crews` with `crew_members`, `crew_day_acks`, `connections`, `blocked_users`, `restricted_users`, `group_members`, `kudos`, `profile_tracked_lists`, `areas` and `routes`, plus everything the notification list reads.
- Database functions: `vouchable_among`, `my_done_objectives`, `routes_with_named_lists`, `state_classics`, `respond_to_log_tag` (answering a climb tag), `file_app_error` (a crashed section).
- Writes: `kudos` (give and take back), `notification_state` (seen, archived, cleared).
- On the device: downloaded states (browser storage named by `lib/offlineStore.js`), `climbmatch-home-dismiss.<account>` for a closed setup card, `cm.greetName.<account>` for the greeting.
- Background functions and outside services: none called from here.

## What else changes

- Kudos appears in the other climber's notifications.
- Rows shown in the open Notifications list are saved as seen, so the bell's count drops everywhere.
- *Download* also pins the state to your account when you are signed in.
- *Start a crew* opens the create sheet on Crews; *Open Climbs* turns on the hint that points at Save.
- Opening the tour, from here or the Menu, removes *Take the quick tour*.

## Limits and known gaps

- There is no list of recent condition reports on Home. The map's one-line description of this part mentions "recent reports", but `src/components/TodayTab.tsx` draws none; that block is on the Logbook.
- There are no climb suggestions here.
- The ✕ on *Set up your climbing profile* lasts only until reload. That is on purpose.
- Looks wrong: *Take the quick tour* comes back after every reload, even for someone who has taken it. Opening the tour only marks it in memory, because `lib/homeDismiss.js` line 19 keeps just the `setup` key.
- Friend activity says nothing when its read fails; the section is simply missing.

## Where the code is

- `src/components/TodayTab.tsx`: the whole screen, `TodayTab()`.
- `src/components/NextClimbCard.tsx`: Your next climb. `src/components/FirstPitches.tsx`: the three knots.
- `src/components/TrackedLists.tsx`: Climbing lists. `src/components/FirstFew.tsx`: "Show all N". `src/components/SwipeRow.tsx`: swiping.
- `lib/SectionErrorBoundary.jsx` and `lib/chunkReload.js`: one section failing without taking the screen down, and reloading after an update.
- `lib/homeDismiss.js`: closed cards. `lib/feedVerb.js`: the words of the friend feed.
- `lib/nextClimb.js`: Your next climb. `lib/crewAsk.js`, `lib/partnerAsk.js`: what Get started asks. `lib/alertsList.js`: the notifications list and its count.
- `ClimbMatch.jsx`: `giveKudos()`, `updateAllStates()`, `accountNeedsOnboarding`.
- `lib/db-crews.js`, `lib/db-logs.js`, `lib/db-social.js`, `lib/db-profile.js`, `lib/db-contributions.js`: the reads and writes.
