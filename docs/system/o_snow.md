# Avalanche and snow

Two outside services that the app asks about snow on mountain climbs: the avalanche danger published for the area, and the snow depth at the nearest automatic snow station. The climber's device asks them directly. Nothing about the climber is sent, and no key is needed.

## What it does

| Address | What we ask it | What we send |
| --- | --- | --- |
| `api.avalanche.org` | A map of every US avalanche forecast zone with its overall rating; then one zone's forecast, with danger by height for today and tomorrow | First nothing at all. Then the forecast centre's code and the zone's number |
| `wcc.sc.egov.usda.gov` | The list of automatic snow stations (called SNOTEL) in all states; then one station's daily snow depth for the last 8 days | First nothing about a place. Then the station's code and two dates |

The climb's position is never sent to either. The app works out on the device which zone or station it falls in.

Both show on the alpine conditions card of a route, which is used for alpine, mountaineering, scrambling, ice and mixed climbs.

- The avalanche section is left out when the route's own data says there is no avalanche terrain. If that is unknown, it shows.
- The snow section shows for any such climb that has a position.

## Step by step

**Avalanche**
1. The card opens. The app reads the zone map once.
2. It finds which zone polygon contains the climb.
3. It asks for that zone's forecast.
4. It shows the rating for each height band (above, near and below treeline), from 1 "Low" to 5 "Extreme". The headline number is the highest of the three.

**Snow station**
1. The app reads the station list, or takes the copy saved on the device.
2. It picks the nearest station within 30 km of the climb.
3. It reads that station's depth for 8 days.
4. It shows the latest depth and the change over 1 day and 7 days.

## States and edge cases

**How long answers are kept**
- Zone map: in memory until the app is closed or reloaded. A failed read is not kept.
- One zone's forecast: not kept; read again each time the section is drawn.
- Station list: 30 days, saved on the device under `climbmatch-snotel-stations`.
- Snow depth: not kept.

**Different answers, worded differently**
- The avalanche map does not load: "Couldn’t load the avalanche forecast. This is not a rating." with "Try again".
- The climb is in no zone: "This climb is outside the avalanche forecast zones the app reads. That is not a rating — check the local forecast before you go."
- A zone out of season, or with no rating published, is shown as that, not as "Low".
- Some zones give only one overall rating with no height bands. That rating is shown.
- The snow read fails: "Couldn’t load the snow station. This says nothing about the snow." with "Try again".
- No station within 30 km, or a station that has not reported, is said as such.
- Offline, the whole forecast area is replaced by "The forecast needs a connection."

## Rules

- "No answer" is never shown as "low danger" or "no snow".
- A zone's name is hidden when it is really the name of the forecasting centre, because the app prints no source names. It then reads as "this zone".
- One station is one point, usually well below the climb, so the card says how far away and how much lower it is.
- No key variable exists and no charge appears in the code.

## Reads and writes

No database table is read or written. The station list is the only thing saved on the device. The team manager on the owner's Mac also tries the zone map address on `api.avalanche.org` to see that it answers (`lib/system-map-parts.mjs`); it does not try `wcc.sc.egov.usda.gov`.

## What else changes

The readings are shown on the card only. A different "Avalanche forecast" link on the route page opens the forecast centre's own website.

## Limits and known gaps

- Avalanche zones are US only.
- The snow station network used here is the US one.
- Looks wrong: `src/components/AvalancheSection.tsx` line 26 treats a failed zone forecast like an empty one. The climber then sees the map's overall rating, or "no rating published", and is not told the detail failed to load.
- Not confirmed: rate limits, terms and price of either service. The code states none.

## Where the code is

- `lib/avalanche.js`: `fetchAvyMap()`, `zoneFor()`, `fetchAvyProduct()`, `avyReading()`, `zoneName()`
- `lib/snotel.js`: `fetchSnotelStations()`, `nearestStation()`, `fetchSnotelDepth()`, `snowReading()`
- `src/components/AvalancheSection.tsx`, `src/components/SnowSection.tsx`
- `lib/AlpineConditionsCard.jsx`: decides which sections show
