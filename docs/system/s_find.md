# Crews: Find

Find is one search with two answers: open crews you can ask to join, and climbers you could partner with. You choose a place or a climb once, and switch between the two lists. A climber opens as a full profile, where you can connect, message, invite or vouch.

## What it does

**The top.** The *Mine · Find* switch, the title "Find a crew or a partner", and, if you came from a crew or a climb, a back arrow to it.

**Search climbers by name.** From two letters it lists real accounts, ten first.

**Search by.** Six buttons:

- *My climbs & areas*: places you are listed at, your saved areas (the first 12) and the climbs on your objectives. With two or more places, "Pick places" narrows it to some of them.
- *Friends*: friends listed as partners, and crews a friend is in.
- *By Route*: find a climb by name, by browsing, or from your objectives, recent climbs and crews' climbs. Each row shows how many people want it.
- *By Peak*: one of your saved peaks, or any peak by name (`PeakPicker`).
- *By Area*: any area by name, or country, state and down.
- *Everyone*.

**You.** A line says where you are listed, with "My areas". "I'm free this weekend" is a switch that other climbers can see. A hint may ask for something missing, such as your gender or pace.

**Open crews · Climbers** (`FindViewSwitch`), each with its count. Until you tap one yourself, the page opens on crews when there are any here.

**Narrowing the list.** Discipline; dates (this weekend, next weekend, a date); distance (10, 25, 50, 100, 200 or 500 miles from your zip code or from where you are now, shown in your own units); "Leads … or harder"; and sort (Best match, Nearest, Most experienced, Most climbs logged, Most vouches). *Filters* adds gender, experience, skills for the chosen discipline, speed and usual free time. For crews, Filters has When, Grade, Open spots, Days and "A friend is in it".

**A crew card** (`lib/CrewFinder.jsx`) shows the place, grade facts, day, and "2 of 4 · 1 invited · 1 spot left". Opened, it shows who is in, the organizer's note, how your grade compares, and "Request to join crew".

**A climber card** (`src/components/RealClimberRow.tsx`) shows the name, a ✓ if their email is confirmed, level and years, "● Free this weekend", the match %, and one line on what lines up. Opened, it shows grades, listed areas and note, distance, usual free days, skills, bio, logged climbs and vouches, shared objectives, a way to invite or plan, "+ Add friend" and "Full profile".

**Full profile** (`ClimberProfileSheet`, drawing `src/components/FullProfile.tsx`): Overview, Skills, Vouches and Objectives, with Report, Restrict and Block at the bottom.

**My areas** (`lib/MyPartnerAreas.jsx`): list yourself at a crag, canyon, range or peak, with what you climb there, when you are free, and a note of up to 140 characters. Up to 20 suggestions come from your logged and saved climbs. Climbs you are listed on show here too.

**At the end:** "Start a crew" at the place you searched, how matching works, and safety guidance.

## Step by step

**Asking to join a crew**

1. Tap "Request to join crew". The button turns to "✓ Requested · tap to withdraw".
2. A `crew_members` row is saved as "pending".
3. You see "Asked to join — tap Requested again to take it back." The organizer gets a phone alert and sees you in Requests.

**Connecting**

1. Tap "+ Add friend". A box offers a note of up to 300 characters and a suggested one.
2. The request is saved in `connections`. The other climber gets an alert and must accept.
3. Tapping again takes the request back. If they had already asked you, the same button accepts.

**Filling a crew.** Opened from a crew you organize, Find shows "Inviting to …" and how many spots are left. Tick climbers, then "Invite 3 climbers". Climbers who climb below the crew's grade are folded under a button.

**A shared crew link** (`CrewShareCard`) shows "Crew shared with you" with the place, day, first names and "Ask to join", or "Sign up to join" for a guest.

**How the match % is worked out** (`compat()`)

1. Seven things earn points: closest grade (28), where you climb (24), reliability on past crew trips (24), a shared discipline (16), usual free time (12), hiking pace (10) and confirmed emails (8, half for each of you).
2. Where you climb gets full points for two shared objectives or an overlapping listed area, and three quarters for one shared objective.
3. Grade loses 3 points for each step between you. Pace loses 1 point for each 100 feet an hour.
4. Reliability counts on time as 1, cancelled with notice 0.9, late 0.75, cancelled last minute 0.35 and no-show 0. A short record is pulled toward 0.85, and no record counts as 0.85.
5. Something either of you left blank earns half.
6. The total is stretched to between 20 and 99. It is the same number seen from either side.
7. With three or more things unknown, the card says "Not enough shared info to score a match".

## States and edge cases

- **First visit:** with nothing listed, saved or on your objectives, the search starts on Everyone and says why.
- **Loading:** "Finding climbers…", "Checking experience…", "Scoring match…".
- **Failed:** "Couldn't search climbers right now — check your connection and try again."; "Couldn't load open crews, so this is not every crew out there."; "Part of this search failed, so some climbers may be missing." A failed filter says the list is not narrowed by it; a failed gender check shows nobody.
- **Empty:** "Ways to find a partner" with "Search anywhere", a wider distance, "Pick an area" or "See everyone". For crews: "No open crews here yet." or "No open crews match your filters."
- **Limits:** 50 climbers a search and 24 when browsing ("This list stops at …"); the newest 200 crews are read and 10 show before "Show all".
- **Guest:** crews can be browsed, without who is in them or their note. Climbers are for signed-in climbers: that list says "Sign in to see climbers" with a Sign in button, and no count. A climber found by name shows "Sign in to see your match" where the match % goes. Asking to join opens sign-in.
- **No zip code:** a box asks for one. It must be five digits.
- **Location refused:** "Location permission was denied — allow it in your browser, or search near your zip."
- **Shared link:** "This crew link has expired or was turned off by its organizer."
- **Crag climbs:** By Route on a crag climb offers "Find partners at" the crag, because crag partners are found by area.
- **Your search is kept** while the app is open: place, discipline and list are the same when you come back.

## Rules

- You appear unless you turn off partner search in Settings. Banned and suspended accounts, and climbers who blocked you, are left out.
- Nobody sees your zip code. Distances are measured from zip code centres and rounded up to the next 5 miles.
- A whole state, country or the world cannot be listed at or used for a crew: "Too broad to list".
- Private crews, full crews and crews whose day has passed are not shown.
- Friend requests: some climbers accept none, or only friends of friends. After a withdrawn or declined request you wait 21 days. The limit is 50 in 7 days. Unanswered requests expire after 90 days.
- Only a crew's organizer can invite to it.
- **Restrict** is quiet: their messages go to Message requests without a badge. **Block** also ends the friendship.
- A gender filter hides climbers who have not stated one. Your choice is remembered on this device.

## Reads and writes

- `crews` through the view `crew_listings`; `crew_members` for a request or invite; `crew_email_invites` for held spots.
- `profiles`: partner search, grades, skills, gender, free time and "free this weekend".
- `profile_zips` and `zip_centroids`: your zip and the distance sums.
- `partner_areas` and `route_partner_listings`: where you are listed. `objectives` and `saved_areas`: your climbs and saved places.
- `connections`, `connection_events`, `blocked_users`, `restricted_users`: friends, request limits, blocks.
- `vouches`, `climb_logs` and `crew_trip_reports`: counts and the reliability record.
- `user_lists`: public lists on a profile. `group_events`: up to five coming events in the area you search.
- `areas` and `routes`: finding places and climbs.
- Database functions: `partners_near`, `partners_in_area`, `partners_for_my_areas`, `partners_by_objective`, `partner_signals`, `partner_counts`, `reliability_of_users`, `verified_user_ids`, `crew_share_preview`, `mutual_connections`.
- The browser's own location, only after you pick "Near me now". It is rounded to two decimals and not saved.

## What else changes

- A join request raises the organizer's Requests count; an invite lands in the climber's Requests.
- A friend request sends a phone alert.
- Listing yourself puts you in other climbers' results for that place, for places inside it and for wider areas that contain it.
- A new crew opens on Crews: Mine.

## Limits and known gaps

- A distance needs a saved zip code on the other climber's side. Someone without one is not found by a distance search.
- The match % reads only what profiles, listings and trip reports hold. It does not check anyone's skills.
- "Partner requirements" (`PartnerRequirementsPanel`) belongs to a climb's page, not this screen, though the map groups it here.

## Where the code is

- `src/components/DiscoverTab.tsx`: the screen. `lib/PartnerSearch.jsx`: the search and filters. `lib/CrewFinder.jsx`: open crews.
- `src/components/FindViewSwitch.tsx`, `src/components/PeakPicker.tsx`, `src/components/SkillFilter.tsx`, `lib/paceBands.js`, `lib/partner-gender-pref.js`: the controls.
- `src/components/ListMeInAreaBox.tsx`, `lib/MyPartnerAreas.jsx`, `src/components/GroupEventsHere.tsx`: your listing and events in an area.
- `src/components/RealClimberRow.tsx`, `src/components/ClimberProfileSheet.tsx`, `src/components/FullProfile.tsx`, `src/components/ConnectModal.tsx`: climbers.
- `src/components/CrewShareCard.tsx`, `src/components/PartnerRequirementsPanel.tsx`, `lib/crewFit.js` (`crewGradeFit()`).
- `ClimbMatchCore.jsx`: `compatParts()`, `compat()`, `compatUnknown()`. `ClimbMatch.jsx`: `connect()`, `reqJoin()`, `browseForCrew()`.
- `lib/db-partners.js`, `lib/db-social.js`, `lib/db-crews.js`: the database calls.
