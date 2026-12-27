# Place lookups

Two small lookups that turn a coordinate into words. One fills in your home town from the phone's location when you set up a profile. The other finds which county a climb is in, because in the US the county sheriff runs search and rescue.

## What it does

**Home town, `lib/homeFromDevice.js`**

- `homeFromDevice()` asks the browser where you are and returns a city, a state or province code, both joined as "City, ST", and a five-digit US zip if one was found.
- It is used by one button: **Use my current location**, on the home step of setting up a profile (`lib/Onboarding.jsx`).

**County and rescue line, `lib/rescueCounty.js`**

- `countyAt()` asks which US county a point is in.
- `useCountyAt()` is the same for a screen. It reports one of four states: none, loading, ok, failed.
- `climbPoint()` picks the coordinate that stands for a climb.
- `countyPlace()` cleans up a county written any way ("Okanogan", "Okanogan County, WA") into one form.
- `sarFor()` finds that county's dispatch line in our own list.
- `setSarTable()` hands that list in. It is loaded with the route page by `lib/sarTable.js`, so the phone number never waits on a later download.

## Step by step

**Use my current location**

1. The browser asks your permission. The code asks for a rough position, waits up to 12 seconds, and accepts one up to 10 minutes old.
2. The position is rounded to two decimals, about a kilometre, before it leaves the phone.
3. `nominatim.openstreetmap.org` is asked for the place name at city level.
4. The first of these that exists becomes the city: city, town, village, hamlet, municipality, county.
5. The state or province becomes its two-letter code.
6. In the US, if no zip came back, the same rounded point is asked once more at address level. If there is still no zip, none is offered. The code never guesses one.
7. The answer goes into the box for you to check and change. The screen then tries to match it to a town in our own town list.

**The Emergency & rescue card**

1. `climbPoint()` takes the first usable coordinate, in this order: the climb's own, its area's, the area's parking, the first waypoint with one. A coordinate of 0, 0 is skipped.
2. `useCountyAt()` asks `geo.fcc.gov` for the 2020 census county at that point.
3. The county stored on the climb wins. The lookup is used when none is stored, or when the stored text does not begin with a county.
4. `sarFor()` looks the county up in `lib/sarByCounty.js`. If it is there, the card shows it under "NON-EMERGENCY DISPATCH · VERIFY BEFORE YOU RELY ON IT".

The printed route sheet asks for the county the same way, through `src/components/RouteShareSheet.tsx`.

## States and edge cases

Home town, in the exact words shown:

- No location support: "This browser can’t share its location — type your town instead."
- Refused: "Location is turned off for ClimbMatch — type your town instead, or allow location in your browser settings."
- No position, or too slow: "Couldn’t find where you are just now — type your town instead."
- Position found, lookup failed: "Found you, but couldn’t look up the town name — check your connection, or type it instead."
- No town at that point: "Couldn’t name the town you are in — type it instead."
- While it works the button says "Finding you…".
- A failed second question, for the zip, is ignored. The town is still filled in.

County:

- **No coordinate:** nothing is asked.
- **Loading or failed:** the card names a county only if one is stored. It still says to dial 911.
- **Outside every US county:** the answer is "no county". This is remembered and is not a failure.
- **Offline:** a county looked up before is still known. Answers are kept on the device per square of about 100 m, up to 400 squares, with no time limit. The oldest go first. A failure is never kept.
- **Two counties named together** ("Skagit and Chelan counties") show both names and no dispatch line.
- **Boroughs, census areas, municipalities, parishes and cities** keep their own word instead of "County".
- **A stored sentence** that says the climb "straddles" or "lies" somewhere is not read as a county. The coordinate decides.
- **A county with no line on file** shows none, never a neighbour's.

## Rules

- The home lookup happens only when you press the button. The lookup itself saves nothing.
- The exact position never leaves the phone. Only the rounded one is sent, and it is not stored.
- The county lookup sends the climb's coordinate, not yours.
- Anyone, including a guest, gets the county card.
- In Canada the card does not use a sheriff or a county dispatch line. It says 911, or in Nunavut the local police.

## Reads and writes

No table, no file store and no background function in these two files. Outside services:

- `nominatim.openstreetmap.org`: town name and zip for a point.
- `geo.fcc.gov`: county for a point.

On the device it keeps `climbmatch-county-cache` in browser storage.

## What else changes

- The town and zip go into the profile when the climber finishes the step. The zip is what partner search measures from. That saving is done by the setup screen, not here.
- The county changes the wording of the Emergency & rescue card and of the printed route sheet.

## Limits and known gaps

- Neither lookup has a time limit on its network request. Only the phone's own position has one (12 seconds).
- The dispatch list covers only counties someone has checked.
- One county is chosen from one point. A long approach can cross a county line, and the card cannot say so.
- The county lookup is also sent for a climb in Canada, where the answer is not used for the emergency number.
- Not confirmed: whether either outside service is answering today. Neither was called.

## Where the code is

- `lib/homeFromDevice.js`: `homeFromDevice()`.
- `lib/rescueCounty.js`: `countyAt()`, `useCountyAt()`, `climbPoint()`, `countyPlace()`, `sarFor()`, `setSarTable()`.
- `lib/sarByCounty.js` and `lib/sarTable.js`: the dispatch list and the line that loads it.
- `ClimbMatchCore.jsx`: `EmergencyRescueCard` and `emergencyFacts()`, which print it.
- `lib/Onboarding.jsx`: the button.
