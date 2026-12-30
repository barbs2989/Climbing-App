# Place and trail lookups

Outside services that turn a typed name into a place, a position into a town or county, follow mapped footpaths, and say how the ground was surveyed. The climber's device asks them directly. None needs a key.

## What it does

| Address | What we ask it | What we send |
| --- | --- | --- |
| `nominatim.openstreetmap.org` | Search: "where is this town, county or zip?" | The words typed, and the map's current box to 4 decimals. US and Canada only, 5 results |
| `nominatim.openstreetmap.org` | Reverse: "what town is at this spot?" | The device's own position rounded to 2 decimals (about 1 km) |
| `elevation.nationalmap.gov` | Shaded-ground pictures (the "Relief" layer), and which survey lies under the middle of the map | Each map square's box; one point rounded to 4 decimals |
| `brouter.de` | A hiking path between two points a climber tapped | The two points, as tapped, and the word "hiking-mountain" |
| `geo.fcc.gov` | Which US county is this? | The climb's latitude and longitude |

The reverse lookup is the one lookup here that is given the climber's own location. It happens only when they tap the button that uses their current location while setting a home area, and the browser asks permission first.

## Step by step

**Searching a place on the area map**
1. The climber types and submits. Nothing is sent while typing.
2. The map moves to the first result; up to three others are offered under "Not it?".

**"Use my current location" at sign-up**
1. The browser gives a position (12-second limit; a position up to 10 minutes old is accepted).
2. It is rounded, then sent for a town name at city level.
3. In the US, if no zip code came back, the same rounded point is asked again at address level.
4. The town fills the field, where it can be changed before saving.

**Drawing a trail with "Follow trails"**
1. Each new leg is sent to the router, at most 3 at once, with an 8-second limit each.
2. The returned line is thinned to 3 m accuracy and drawn.
3. Legs over 10 km are not sent. A path more than 8 times the straight line (plus 1 km) is rejected as a detour.

**Rescue county**
1. A route's emergency card uses the county already stored on the route.
2. Otherwise it asks `geo.fcc.gov` for the county at the climb's position.
3. The printed route sheet asks the same.

## States and edge cases

**How long answers are kept**
- Place search and town names: not kept.
- County: saved on the device, per point to 3 decimals, up to 400 entries, with no expiry.
- Trail legs: in memory, up to 200; "no trail here" for 5 minutes.
- Survey kind: in memory per point to 2 decimals.

**When there is no answer**
- Search: "Couldn't search places just now — check your connection and try again." No match: "No town, county or zip/postal code called “…” found."
- Town: "Found you, but couldn’t look up the town name — check your connection, or type it instead." A refused permission or no position has its own sentence that says to type the town.
- Trail: the leg stays a straight line. Only real "no path" answers are remembered; a busy or silent server is asked again.
- Relief: the key falls back to "Relief: lidar where surveyed, US only".
- County: the card goes on without a looked-up county, and shows no county's dispatch number that it cannot match.

## Rules

- Place search runs only on submit, because that service forbids lookups on every keystroke.
- The relief layer appears from zoom 11 and has tiles to zoom 17.
- No key variable exists and no charge appears in the code.

## Reads and writes

No server table is read or written by the lookups. The county answers are kept in the device's storage under `climbmatch-county-cache`. The town a climber accepts is saved with their profile by the sign-up screen, not here. The team manager on the owner's Mac tries `brouter.de` and `geo.fcc.gov`.

## What else changes

The county decides which search-and-rescue line a route shows. The zip offered at sign-up is used for partner search only if the climber keeps it.

## Limits and known gaps

- County lookup answers for the US only.
- Relief outside the US is coarse or blank.
- A developer script, `scripts/audit-camp-elevations.mjs`, also searches `nominatim.openstreetmap.org` for camp names.
- Not confirmed: the rate limits of these public servers. The code only limits trail requests to 3 at a time.

## Where the code is

- `lib/mapKit.jsx`: `searchPlaces()`, `fetchReliefKind()`, the relief layer
- `lib/homeFromDevice.js`: `homeFromDevice()`
- `lib/Onboarding.jsx`: the button that calls it
- `lib/trailRouting.js`: `routeLeg()`
- `lib/TrailDrawMap.jsx`: the drawing screen
- `lib/rescueCounty.js`: `countyAt()`, `useCountyAt()`
- `src/components/NearMePanel.tsx`, `src/components/RouteShareSheet.tsx`
