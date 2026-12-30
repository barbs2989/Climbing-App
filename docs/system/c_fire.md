# Fire and smoke

This code answers two questions: is anything burning near this climb, and what does the fire picture look like across a region? It draws the Fire map, the fire panel on a climb's Safety tab, and supplies the fire alerts for saved objectives. The data comes from US federal services and a satellite feed.

## What it does

**The panel on a climb, `lib/FireNearRoute.jsx`.** `FireNearRoute` is a dropdown on the Safety tab. It appears only when a fire matters to the climb, when fire weather covers it, or when a check failed. Closed, it says how many fires and how far the nearest is. Open, it lists up to 4 fires and a card that opens the Fire map.

**The Fire map, `lib/FireMap.jsx`.** `FireMap` is a full-screen map with a list under it. Its five buttons switch layers on and off, and all start on:

- **Fires:** a dot where each fire started, sized by acres.
- **Perimeters:** the mapped edge of a fire, where one exists.
- **Red flag:** areas under a Red Flag Warning or a Fire Weather Watch.
- **Heat:** hot spots seen by satellite in the last 48 hours, from zoom 7.
- **Smoke:** a forecast of smoke near the ground. ‹ and › step 3 hours at a time.

It also has base layer buttons, **Me**, full screen, **↺ Reset view** (once you have located yourself), and a folded **Map key**. It opens on Topo when close in (zoom 12 or more) and on Street otherwise.

**The reads, `lib/fire.js`.** This file holds React hooks: small functions a screen uses to ask for data and be told when it lands.

- `useFiresNear()`: fires within a distance of a point, 100 km by default.
- `useFireWeatherAt()`: fire weather over one point.
- `useActiveFires()`, `useFirePerimeters()`, `useFireWeather()`, `useHeat()`: what is in the map's view.
- `useSmokeWindow()`: which hours the smoke forecast holds.
- `useFireAlert()`: the full text of one warning.
- `useObjectiveFireAlerts()`: alerts for saved objectives.

The file also passes on everything in `supabase/functions/_shared/fireData.js`, where the readers and rules live. The main ones:

- Readers: `fetchFiresNear()`, `fetchActiveFires()`, `fetchFirePerimeters()`, `fetchFireWeather()`, `fetchFireWeatherAt()`, `fetchFireAlert()`, `fetchHeat()`, `fetchSmokeWindow()`.
- Rules: `fireMatters()`, `fireIsClose()`, `fireIsCurrent()`, `fireNearPlace()`, `topFireZone()`, `zoneInEffect()`, `firePlaces()`, `fireAlertsFor()`.
- Sums: `fireRadiusMi()`, `fireReachMi()`, `fireEdgeMi()`, `fireDistMi()`.
- Smoke: `smokeHours()`, `smokeTileUrl()`, `fmtSmokeHour()`.
- Words and colours: `fireLevel()`, `fireColor()`, `fmtAcres()`, `fmtContained()`, `fmtDiscovered()`, `fmtReported()`, `fmtEnds()`, `fmtStarts()`, `fmtHoursAgo()`, `nwsPointPage()`.

## Step by step

**Which fires count for a climb**

1. The code asks for wildfires that started within 100 km of the climb's area. Planned burns are left out.
2. It estimates each fire's edge: the distance to where it started, less the radius of a circle of its acreage.
3. A fire counts if that edge is within its reach:

| Size | Reach |
|---|---|
| Under 10 acres, or not reported | 5 miles |
| Under 100 | 10 miles |
| Under 1,000 | 15 miles |
| Under 10,000 | 25 miles |
| Larger | 35 miles |

4. A fully contained fire never counts.
5. A fire must also be current: found in the last 14 days, or reported on by its crew in the last 7.
6. The panel turns red when a fire's edge is within 10 miles and it is under 50% contained (or containment is not reported). It also turns red when a Red Flag Warning is in effect now. Anything else listed is amber.

**The Fire map opens**

1. It works out what ground the map will show before the map library has loaded, so fire data starts at once.
2. It asks for fires, perimeters, fire weather and heat in that box, for smoke hours, and for fires near the place it was opened from.
3. Moving the map asks again for the new box, snapped outward to about 1 km so a small nudge reuses the last answer.
4. Tapping a fire centres it and opens its county, agency and note.

**Full text of a warning.** *Full text →* opens `lib/FireAlertSheet.jsx`, which reads the warning's own record. If the record is gone it says "This product has expired or been replaced, so its text is no longer published."

**Alerts for objectives.** Saved objectives are grouped by place, to 0.01°, up to 15 places. A place makes an alert only for a current fire that would be red, or a Red Flag Warning in effect now. One fire or warning gives one alert, naming the nearest objective and counting the rest.

These alerts are asked for again while the app is open: every 10 minutes in front (`lib/alertRefresh.js`), when a notification list opens and the answer is over 5 minutes old, and on coming back to the app or to a signal once it is past its fresh time below. If the app was opened with no signal and stays in front, the next of those asks, not the signal itself, fills them in. The panel on an open climb and the Fire map's nearby fires use the same reads, so they are asked again too. An alert keeps its place in the list when the reads repeat: it is placed by when the app first had it (`keepSince()`).

## States and edge cases

- **Loading.** The panel says "Checking federal fire reports…". The map list says "updating…".
- **Nothing found.** The panel is not drawn at all. The map says "No active wildfires near" the place, or "No active wildfires reported in this view."
- **Failed.** The panel says "Couldn't check for nearby fires" or "fire-weather warnings", then "The federal service didn't answer. This is not a report that nothing is burning." with **Try again**.
- **Offline.** The panel says the check needs a connection. The map says there is no downloaded copy of it.
- **No coordinate** for the climb: the panel draws nothing and asks nothing.
- **The map library fails**, or takes over 9 seconds: the map area says "Map couldn't load" and the list still works, using a fixed box.
- **Smoke fails:** "Couldn't load the smoke forecast, so smoke is not shown. This is not a clean-air reading."
- **Near Canada** it says fires in Canada are not on the map and links to the Canadian fire map.

How long an answer is treated as fresh: fires 10 minutes; perimeters and heat 15; fire weather and warning text 5; smoke hours 30.

The most asked for at once: 400 fires in view, 120 perimeters, 200 weather areas, 3,000 heat spots, 50 fires near a point, 20 warnings at a point. When a map layer hits its limit the map says so. The list shows 60 fires.

Older or contained fires in view are hidden and counted, with a **Show** button.

## Rules

- Anyone can see the panel and the map. Alerts for objectives need a signed-in climber with the Objectives notifications switch on; otherwise nothing is asked for.
- Red means under 50% contained or not reported, orange 50 to 99%, grey fully contained.
- A failed read never makes an alert, and never reads as "all clear".
- The panel says distances are to where a fire started, and that a large fire's edge can be far closer.
- Both screens say they do not show closures or fire restrictions, and link to the Forest Service. The map also links to National Park alerts and InciWeb.
- Distances follow the climber's units. Times follow their date setting.
- The services are sent coordinates or a map box, never an account.

## Reads and writes

No table and no file store. Outside services:

- `services3.arcgis.com`: the National Interagency Fire Center's current fires and perimeters.
- `mapservices.weather.noaa.gov`: fire weather areas, and the smoke forecast pictures.
- `services9.arcgis.com`: satellite heat.
- `api.weather.gov`: the text of a warning. `forecast.weather.gov` is linked for the place's own page.
- `cwfis.cfs.nrcan.gc.ca`: the Canadian fire map, a link only.
- `a.tile.opentopomap.org`: the small picture on the panel's map card. The Fire map's own base pictures and Leaflet come through the Maps part.

The background function `send-push` uses the same shared rules file for phone alerts.

## What else changes

- `ClimbMatch.jsx` turns objective alerts into rows in Home's Notifications. Each row carries the first climb it names.
- An alert and the climb's own panel share one stored answer, so opening the climb asks nothing twice.
- The Climbs area page also opens the Fire map. A state opens at zoom 6, a range at 8, a canyon at 10. A range counts fires near its edge, 25 miles out from its point.

## Limits and known gaps

- The United States only.
- The edge is an estimate from a circle. Real fires stretch with the wind.
- Smoke is a regional forecast, not a reading at the climb. Under 9 µg/m³ paints nothing.
- Fire size is always in acres, whatever the units setting.
- Fires near a point are capped at 50, largest first, within 100 km. If more than 50 are listed there, a small close one can be left out, and neither screen says so.
- The panel and the map's banner do not drop a warning whose end time has passed while the service still lists it. The objective alerts do.
- Looks wrong: `supabase/functions/_shared/fireData.js:592` writes the acre count in the device's own number style, not the climber's setting.
- Not confirmed: whether the outside services are answering today. None was called.

## Where the code is

- `lib/fire.js`: the hooks.
- `lib/FireMap.jsx`: `FireMap`.
- `lib/FireNearRoute.jsx`: `FireNearRoute`, and `MapCard` inside it.
- `lib/FireAlertSheet.jsx`: the warning's full text.
- `supabase/functions/_shared/fireData.js`: the readers and every rule and number above.
