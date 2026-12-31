# Route: Planner

This tab reads "Plan" on screen. It is everything you need to do the trip: the drive, the parking, the rules, the map, the walk in, the climb section by section, the way down, the gear, the time it takes, where to sleep, and your own itinerary.

## What it does

A climb on a peak shows its sections in this order. A crag climb has a shorter list: road, parking, access, map, walk in, base of the climb, the climb, rack, camping, crowds and tracks.

- **How you get there.** When there are two or more ways in, a list to choose from. Picking one swaps the trailhead, the map and the numbers.
- **Getting there.** Drive time, road, drive notes, road status, when it was last checked, and what climbers last reported about the road.
- **Trailhead.** Name, directions, copy the coordinates, and driving links to Google Maps and Apple Maps. Beside it, two cards give distance, gain, drop and time, up and down. "≥" means the true figure is at least that.
- **Access & regulations.** Closed to start with. Permit, fees, seasonal closures, rules, group size, land manager, pass and parking, with permit links. It ends "Confirm current permits and closures with the land manager before you go."
- **Route track** (or **Crag map**). A map with satellite, street and topographic layers, a 3D view, full screen and pins. Under it, the height chart, and buttons to open the place in Gaia GPS, CalTopo, Google Maps or Apple Maps.
- **Waypoints.** The points along the way, each with its distance and climb from the last. Tapping one centres the map.
- **Approach.** The walk in: hours, one-way distance, gain, stream crossings, finding the base, hazards.
- **Route breakdown.** Pitches or sections with grade, length and the crux marked. Opening one shows bolts, belay, anchor, gear, photos and comments.
- **Descent**, and **Rappels** for one rope only.
- **Gear.** Rack, safety gear and ropework. A Class 1 to 3 climb shows no rack.
- **Trip shape** (Out and back, Loop, Point to point) and **Trip profile** (each leg up and down).
- **Full trip time.** A calculator, described below.
- **Trip plan.** Suggested day-by-day plans, and My itinerary for your own.
- **Camping & bivy.** Overnight permit, night by night, and each site with height, distance and the walking time to it.
- **Crowds & solitude.**
- **Base of the climb** (sport, trad, top rope). Check in when you stand at the start.
- **Recorded tracks.** The three latest, and a way to send your own.

## Step by step

**How the trip time is worked out**

1. You set fitness (starts at Intermediate), pack weight (starts at 10 kg), party size (1 to 12, starts at 2) and departure (starts at 6 AM, or 4 AM leaving a camp).
2. Published times for the climb, when there are any, are used first.
3. Otherwise `scarfHrs()` works out the walking time:

| Fitness | Flat, km/h | Up, m/h | Down, m/h |
|---|---|---|---|
| Beginner | 3.5 | 400 | 600 |
| Intermediate | 4.8 | 600 | 800 |
| Advanced | 5.5 | 750 | 900 |
| Expert | 6.5 | 900 | 1,000 |

4. A heavier pack slows this; 10 kg is about 8% slower. Rest is added: 10 minutes for each hour moving.
5. `techHrs()` works out the climbing: about 10 minutes for each pitch, plus its length at a speed that falls as the grade rises.
6. Each person above two adds 5% to the walking and 5 minutes to each roped pitch.
7. With no pitch count on an alpine, ice, mixed or trad climb, pitches are estimated at 35 m each. With no descent time, rappelling is taken as 70% of the climbing time.
8. When the published approach ends at a camp (the trip plan's day hours say so, and the day's title says which camp), Trip profile gives the walk to that camp exactly those hours, and the camp's card prints the same time.
9. `planTimes()` puts these together and every section prints its figures. "Leave earlier" shows if you would reach the top after 1 PM, "After dark" if you would be back after 6:30 PM, and "Overnight" if it runs past midnight.

**Making your own itinerary**

1. Tap "+ Plan your own itinerary", or start from a suggested plan.
2. Save my plan writes to `user_itineraries` and adds the climb to My Objectives: "Saved your plan — added to My Objectives".
3. You can share it, save it as a PDF, or share it with your crew, which uses `share_crew_itinerary` and adds a line to the crew chat.

**Checking in at the base**

1. Stand at the start of the climb and tap to check in.
2. The phone takes GPS readings for 6 seconds. It wants five good ones and accepts three, each within 50 m, staying within 30 m of each other while you stand still. It gives up after 30 seconds.
3. `check_in_at_route_base` stores it. After three climbers check in within 25 m of each other, the spot is confirmed.
4. A spot more than 25 m from the start on file is held for checking.
5. With no signal it is kept on the phone and sent later.

**Sending a GPS track**

1. Choose a GPX file, or on a crag draw the trail.
2. The background function `validate-gps` checks it and stores it in `gps_submissions`.
3. `notify-gps-climber` and `notify-gps-admin` send the emails. A person reviews it before it shows.

## States and edge cases

- **Nothing on file** has its own message in each section, with an Add link: "No driving directions yet", "No approach description", "No route breakdown", "No descent recorded", "No trip plan yet", "No camps or bivy sites yet", "No crowd reports for this climb yet".
- **No recorded tracks:** "No recorded tracks yet. Attach your GPS track when you log this climb."
- **The way in did not load:** the page says the figures below are still the ones stored with this climb.
- **A closure whose end date has passed:** "Check whether the closure was renewed or lifted before you go."
- **Times that are only a minimum** are marked "Lower bounds only".
- **A track shorter than 500 m**, or one covering only part of the climb, has a note under the map.
- **Guest:** can use the calculator and make a plan, but "Plan kept for this visit — sign in to save it to your account". Pitch photos and base check-ins need an account.
- **Offline:** a saved climb keeps its map and figures.
- **Long sections** fold when taller than 620 pixels, showing 400.
- **Busiest days** appear only with five or more logs.

## Rules

- The line on the map is a recorded track, or on a crag the traced walk-in. The page says which.
- Rappels describe one rope, and are left out where no rope is used.
- A trip plan is always day by day.
- A base check-in shows the spot and how many climbers stood there: "never who, or when."
- A base check-in earns 2 contribution points.
- A new track or trail waits "for a person to review it."

## Reads and writes

- **Read:** `routes`, `areas`, `climb_logs` (times, tracks, camps, crowds), `contributions` (pitch photos and edits), `profiles`, `comments`.
- **Written:** `user_itineraries`, `objectives`, `contributions`, `comments`, `route_base_checkins`, `gps_submissions`.
- **Database functions:** `check_in_at_route_base`, `route_base_spots`, `share_crew_itinerary`, `route_private_conditions`.
- **File store:** `topo-photos`, for pitch photos.
- **Background functions:** `validate-gps`, `notify-gps-climber`, `notify-gps-admin`.
- **Map pictures and heights:** `server.arcgisonline.com` (satellite), `tile.openstreetmap.org` (street), `tile.opentopomap.org` (topographic), `s3.amazonaws.com` (ground heights), `cdnjs.cloudflare.com` (the map software).
- **Links only:** Google Maps, Apple Maps, Gaia GPS, CalTopo, `recreation.gov`, `nps.gov`.

## What else changes

- The times here also set the start time on Conditions.
- Saving a plan adds the climb to your objectives. Sharing it posts in the crew's chat.
- An approved track becomes the climb's line for everyone.
- Choosing another way in changes the numbers across the page.

## Limits and known gaps

- Calculator settings last only while the page is open.
- The trip plan and calculator are not shown on crag climbs.
- Where no published approach ends at a camp on the Trip profile, the profile shares the whole time to the summit over its legs, climbing included, so its time to a camp can be longer than the one on the camp's card.
- The way down in Trip profile is shared over its legs by effort, so its time from camp to the car can differ from "Walk out" in Full trip time.
- Looks wrong: `src/components/RoutePlanTab.tsx` line 313, shown when a climb has no waypoints, promises forecasts for each point "on the Safety tab". They are on Conditions.

## Where the code is

- `src/components/RoutePlanTab.tsx`: the tab and its order.
- Times: `lib/planTimes.js`, `src/components/Calculator.tsx`; `scarfHrs()` and `techHrs()` are in `ClimbMatchCore.jsx`.
- Getting there: `src/components/TrailheadCard.tsx`, `src/components/AccessFold.tsx`, `lib/permitMention.js`, `src/components/CragLocationCard.tsx`, `src/components/CragWalkIn.tsx`.
- Map and points: `src/components/GPXMap.tsx`, `src/components/WaypointList.tsx`, `src/components/TripProfileCard.tsx`, `lib/declination.js`, `lib/shortDist.js`.
- The climb: `src/components/RouteBreakdown.tsx`, `src/components/PitchPhotos.tsx`, `src/components/PitchConsensus.tsx`, `lib/routeThread.js`, `lib/fillerText.js`.
- Down: `src/components/DescentLegStrip.tsx`, `src/components/RappelTable.tsx`, `src/components/RappelRow.tsx`.
- Gear: `src/components/RouteGearCheck.tsx`, `src/components/GearSafetyCard.tsx`.
- Plans and camps: `src/components/ItineraryView.tsx`, `src/components/CampingPanel.tsx`, `src/components/CampSite.tsx`, `lib/camps.js` (`campWalkIn()`, the walk to a camp), `src/components/NightByNight.tsx`, `src/components/OvernightPermit.tsx`.
- Base check-in: `src/components/BaseCheckinPanel.tsx`, `lib/baseCheckin.js`.
- Tracks: `lib/RouteTracksPanel.jsx`, `lib/GpsSubmissionModal.jsx`.
