# Route page

The route page is the page for one climb. This page describes what surrounds the seven tabs: how a climb is opened and loaded, the header, the figures, the buttons, the tab bar, and what every tab shares. Each tab has its own page.

## What it does

**Header, top to bottom**

- A Back arrow, the climb's name (the letters shrink from size 32 to 16 so a long name fits), and its stars. The stars here are for reading only. They are read aloud as "Rated 4.2 out of 5 stars, N votes" or "No votes yet".
- The peak or crag the climb is on. Tapping it opens that place in the Climbs tab.
- One line of facts: the grade, a protection stamp (red for R or X), pitches, length and the peak's elevation. A missing pitch count on a roped climb reads "Pitches —" and a missing length "Length —". A boulder problem shows its rock instead.
- One line of labels: the discipline, "★ Classic" when it is one, and the climb's tags. Tapping a tag shows its explanation.
- On a wide screen, a large photo with "See all N photos", which opens the Photos tab. The photo is the first from a trip report, else a shared one, else one just added.

**Figures row.** A boulder problem shows approach, height and stars. Other climbs show distance (labelled Round trip, Total distance or Distance by `headlineDist()`; not shown on a crag climb), gain, and stars. Gain comes from `routeAscentFt()`: the stored figure, else the days of the trip plan added up. Sport and trad climbs show no gain. An empty figure says "Add" and opens the edit form at that field. An empty star cell says "Rate".

**Neighbouring climbs.** On a crag, the climbs to the left and right on the wall (it needs at least two climbs in wall order). On a boulder, the previous and next problem.

**Buttons**

| Button | What it does |
|---|---|
| Save / Saved | Adds the climb to My Objectives, or takes it off |
| Rate / Rated | Opens a 1 to 5 star panel, "How good is this climb?" |
| Share | Sends the climb to a friend, shares a link, or makes a PDF |
| Log / Logged | Opens the log sheet |
| Find | Opens the Find tab |
| Draw approach | Traces a way in on a map |

**Tab bar.** Overview, Plan, Conditions, Reports, Safety, Find, Photos. (The System map calls the second one Planner; the screen says "Plan".) The bar sticks to the top as you scroll. When it does not fit, small arrows move it 70% of its width at a time.

**On the tabs themselves.** Overview ends with the top contributors and the discussion. Plan, Conditions, Reports, Safety and Find end with a link to that discussion; Photos has none. Overview and Plan also end with a "Know this route?" card that lists what is missing and has a Contribute button.

**Save offline.** Beside the map, "⤓ Save offline" keeps the page, its map and its photos on the device. It counts up as "Saving… N%" and ends as "✓ Saved offline" with how long ago, plus Remove, and Retry if part of the map is missing.

**Tracks & trip reports.** A full page listing climbers' logs and recorded GPS tracks for this climb. It has filters for season, outcome and year, and "GPS track only" starts switched on. Up to 6 tracks can be drawn on the map together.

## Step by step

**Opening a climb**

1. You tap a climb. `openRoute()` closes any open chat, group or event and adds the climb to the recent list on the device.
2. If you were already on a climb, that one is remembered, so Back steps through climbs in order. Otherwise the tab you came from is remembered.
3. The page opens on Overview. If only the name is known so far, it shows "Loading climb…" while `fetchRouteRow()` reads the full row from `routes`.
4. If the climb's area is not known, `fetchRouteArea()` reads it from `areas`.
5. The view is counted by the database function `record_route_view`, using a random key kept on the device. A failure is ignored.
6. The forecast is fetched early so the Conditions tab opens quickly.

**Opening a shared link.** A link holds the climb and, if one was picked, the way in. The app opens the climb and removes those words from the address. For someone not signed in, it is kept on the device and opened again once they are in. After an app update reloads the page, the same climb and tab come back.

**Saving**

1. The button and the list change at once.
2. Signed in, `saveObjective()` or `removeObjective()` changes `objectives`. If that fails the change is undone and a message says so.
3. The message is "Saved to My Objectives (Logbook › Objectives) — find partners who want it too", or "Removed from My Objectives".

**Rating.** Tap a star. `setRouteRating()` writes one row per climber and climb in `route_ratings`. "Remove my rating" deletes it. Tapping the star you already gave closes the panel. A failed save is undone.

**Sharing with a friend.** Type at least two letters of a name (`profile_search_ids`, then `profiles`; eight people are shown). Send writes a direct message to `messages` with the climb's name, grade and link.

**Suggesting an edit**

1. A pencil or Contribute opens the edit form, `SuggestFix`, at the right field.
2. Each changed field becomes its own row in `contributions`. The page then shows that your edit is waiting for review.
3. Removing something, or correcting a locked field, needs a reason of at least 10 characters.
4. You see "Sent for review — you’ll be told when it’s checked". "Take back" withdraws a waiting edit through `withdraw_my_field_edit`.

**Drawing an approach.** Tap points on the map. Six tenths of a second after the last tap, heights are read from Open-Meteo and the length, gain and loss appear. With two or more points you can download a GPX file. On a crag, "Suggest this as the trail" sends it for review.

## States and edge cases

- **Climb could not load:** the page closes with "Couldn’t load this climb — check your connection and try again."
- **Shared link could not load:** "Couldn’t open that climb — check your connection and try the link again."
- **Area could not load:** Overview says the peak, range and walk-in are missing until the connection returns.
- **Offline, climb saved:** "No service. This is the copy saved on this device", with its age. **Offline, not saved:** "Showing what is on this device. Anything else needs a connection."
- **A crash on this page** shows an error card for the climb and leaves the rest of the app working. The crash report names the tab.
- **Guest, Save:** kept on the device, with "Saved on this device — sign in to save objectives to your account". **Rate**, **Log** and reporting conditions: the sign-in window opens. **Share to a friend:** "Sign in to share climbs with friends". **Edit:** "Log in to suggest an edit — nothing was sent".
- **Stars:** the average of all votes from `route_star_summary`; without one, the average of the reports' stars; without those, the stored figure.
- **Limits:** the page reads the 60 newest reports and 30 newest tracks. "Load more" on the tracks page adds the same again.
- **Reduced motion:** changing tab normally slides the page 40 pixels in a fifth of a second. With reduced motion set on the device it does not.

## Rules

- Anyone can read the page. Rating, sending to a friend and suggesting edits need an account.
- No edit changes the page straight away; ClimbMatch checks it first.
- A locked name, discipline or rock style cannot be edited by a climber. It can only be flagged.
- The line on the map is a recorded track or, on a crag, the traced walk-in. The app never builds a route line from pins.
- Reports kept private to friends or crews are not listed. Their conditions are counted without a name.
- "Viewing now" shows your name and picture only if your setting allows it. Otherwise you count as an unnamed viewer.

## Reads and writes

- **Reads:** `routes`, `areas`, `climb_logs` (reports and tracks), `profiles`, `contributions`, `route_ratings` (your own), `comments`, `route_field_confidence` (which facts are locked).
- **Database functions read:** `route_star_summary`, `route_stats`, `route_difficulty_votes`, `route_private_conditions`, `profile_search_ids`, `area_top_contributors`.
- **Writes:** `objectives`, `route_ratings`, `contributions`, `messages`, `comments`, `comment_likes`, `comment_reactions`; and `record_route_view`, `withdraw_my_field_edit`.
- **Live channel:** who has this climb open, through Supabase's presence service. Nothing is stored.
- **On the device:** recent climbs, the view key, the climb to reopen, and saved offline copies.
- **Outside:** `api.open-meteo.com` for heights when drawing, and the map picture services listed on the Planner page.

## What else changes

- Saving a climb puts it in Logbook › Objectives and lets partner matching use it. It also counts in the climb's "On objectives" figure.
- A rating changes the stars everywhere the climb is listed.
- An edit goes to the Review desk; its sender is told the result and credited.
- Logging a climb feeds Reports, Conditions, the stats and the climber's logbook.
- A shared climb appears as a message in the friend's chat.

## Limits and known gaps

- "Shared … with …" appears before the message has been sent. A failure is only reported afterwards.
- Offline copies never hold the weather, avalanche, snow, air or alerts.
- Looks wrong: `ClimbMatch.jsx` line 1999, `onShareRoute` shows its success message before `sendMsg` has finished, so a failed send first looks like it worked.
- Not confirmed: what the phone's own Back bar does beyond the page's arrow.

## Where the code is

- `RouteDetail.jsx`: the page, `RouteDetail()`. `ClimbMatch.jsx`: `openRoute()`, `openSharedLink()`, `toggleWish()`, `submitAreaEdits()`.
- Header: `src/components/FitText.tsx`, `src/components/RouteStars.tsx`, `src/components/Stamp.tsx`, `src/components/SaveMark.tsx`, `lib/locationText.js`, `lib/fa.js`.
- Sheets: `src/components/RateClimbPanel.tsx`, `src/components/RouteShareSheet.tsx`, `src/components/SuggestFix.tsx`, `lib/DrawRoute.jsx`, `lib/routeSheet.js` (the PDF).
- Neighbours: `src/components/WallNeighbours.tsx`, `src/components/BoulderNeighbours.tsx`.
- Tracks: `lib/RouteTracksPage.jsx`, `lib/RouteTracksPanel.jsx`, `lib/routeTracks.js`.
- Map and heights: `src/components/RouteMapProfile.tsx`, `src/components/ElevChart.tsx`, `lib/elevGain.js`.
- Shared sections: `src/components/TechStats.tsx`, `src/components/RoadReports.tsx`, `src/components/CragFactSection.tsx`, `src/components/EmptyPanel.tsx`.
- Season: `src/components/SeasonalGuidancePanel.tsx`, `src/components/ClimateSeasonCard.tsx`, `lib/seasonText.js`, `lib/seasonWindow.js`.
- Rescue table: `lib/sarByCounty.js`, `lib/sarTable.js`. Connection check: `lib/online.js`. Offline copy: `lib/SaveMapOffline.jsx`.
