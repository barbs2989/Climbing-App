# Forecasts and snow

This is the code that asks outside weather services for numbers and tidies them up. It covers the forecast, air quality, stream flow, weather alerts, snow stations and avalanche danger. It draws nothing itself: the screens (mostly a climb's Conditions tab) call it and print what comes back. Nothing here reads or writes our own database.

## What it does

**The forecast file, `lib/forecast.js`, by job**

- `fetchForecastRaw()` reads the 16-day forecast for one point. It feeds the forecast panel on a climb's page.
- `fetchCragForecast()` reads 14 past days and 7 coming days at a crag. `fetchCragForecastMeasured()` is the same read with real measured rain written over the model's own past rain. Every crag score uses the second one.
- `fetchMeasuredRain()` finds how much rain actually fell in the last 96 hours.
- `fetchAlpineForecast()` reads 14 past days and 7 coming days at the high point of an alpine climb.
- `fetchFreeAirMiddle()` and `freeAirMiddle()` read wind and temperature in the open air at summit height from three models and keep the middle one. `freeAirSeries()` works out one model's figure between two pressure levels.
- `fetchAlpineSpread()` reads the same 7 days from six models, side by side. `fetchEnsemble()` reads two "ensembles" (one model run many times from slightly different starts) so the card can say how sure the forecast is.
- `fetchCragAir()` reads air quality and fine smoke particles, hourly, for 5 days.
- `fetchPointAlerts()` reads active US weather alerts at a point.
- `fetchGaugeSites()` lists stream gauges near a point. `fetchGaugeFlow()` reads one gauge's last 24 hours.
- `fetchCragClimate()` and `fetchAlpineClimate()` read the last five full years and boil them down to twelve monthly averages.
- `fetchDryWeeks()` reads the coming week's rain at many points in one request, for *Drier peaks nearby*.
- `fetchNwsZone()` finds the US weather office and zone for a point. `nwsGraphUrl()` builds the address of the hourly graph picture from them.

**Helpers in the same file**

- `blendModels()` merges two models into one series, hour by hour.
- `heightRead()` decides which height to ask for. `shiftToHeight()` cools the temperatures for the rest of the climb.
- `trueHeightUrl()` and `atTrueHeight()` make and apply a second read at the real summit height.
- `capSnowToWater()` and `snowCapRatio()` stop the snow total being larger than the water in it allows.
- `frozenToSnow()` and `snowRatio()` turn rain into snow when it is 32°F or colder, only on a height-shifted read.
- `zoneLocalTimes()` puts each hour on the place's real clock across a clock change.
- `visibilityInMetres()` converts visibility from feet, and drops it if the unit is unknown.
- `nwsHeightShiftF()` corrects the US weather service's temperature for height: 3.57°F per 1,000 ft.
- `sideRead()`, `within()` and `onHours()` let a slow extra read be given up without spoiling the main one.

**Snow stations, `lib/snotel.js`**

- `fetchSnotelStations()` lists every active US snow station. `nearestStation()` picks the closest within 30 km.
- `fetchSnotelDepth()` reads the last 8 days of snow depth. `snowReading()` gives the newest depth and its change over one day and one week.

**Avalanche danger, `lib/avalanche.js`**

- `fetchAvyMap()` reads every US forecast zone as a shape on a map. `zoneFor()` and `inGeometry()` find the one a climb is in.
- `fetchAvyProduct()` reads that zone's forecast. `avyReading()` turns it into one of five answers: outside every zone, off season, no rating, one overall rating, or ratings by height band. `zoneName()` cleans the zone's name.
- `DANGER_NAME` holds the words: 1 Low, 2 Moderate, 3 Considerable, 4 High, 5 Extreme.

## Step by step

**The forecast panel**

1. When a climb opens, `RouteDetail.jsx` starts `fetchForecastRaw()` for the points the panel will draw. It does not start when the phone is offline.
2. The code asks `api.open-meteo.com` for two models at once: the US National Blend of Models, and Open-Meteo's own best pick. The blend is used first. The best pick fills every hour or field the blend leaves empty.
3. At the same moment it asks `api.weather.gov` (two requests, one after the other) and `api.met.no` for second opinions.
4. The panel draws as soon as Open-Meteo answers. The second opinions are added when they land. If either fails it is simply left out.

**A high summit.** The US blend stops cooling above 3,500 m. So above that height the code asks for 3,500 m and takes off 11.7°F per 1,000 m (6.5°C). Wind, rain, snow, cloud and visibility come from a second read at the summit's own height, given up after 10 seconds.

**The crag score**

1. The crag forecast and the measured rain are asked for together. This starts when the climb opens, or when an area page lists climbs that can carry a score.
2. Measured rain asks Canada's `geo.weather.gc.ca` for sixteen 6-hour totals at once. It covers Canada and the northern US. It answers with whatever is back after 2.5 seconds.
3. If that service does not cover the crag, and the crag is east of 104°W, the code asks `mesonet.agron.iastate.edu` for hourly totals, day by day.
4. The whole rain read is given up after 4 seconds. The score then uses the forecast model's own past rain.

**The alpine card**

1. `fetchAlpineForecast()` makes the main read at the climb's height.
2. Beside it, `fetchFreeAirMiddle()` asks for the American (GFS), European (ECMWF) and German (ICON) models at seven pressure levels. At least two must answer, or the main read's own wind is used.
3. If a side read fails the answer is marked `partial`. The card shows it but does not keep it.

**Snow on the ground.** The station list is read, the nearest within 30 km is picked, then its depth is read. **Avalanche today.** The zone map is read, the zone is found, then its forecast is read. If only the second read fails, the map's own overall rating is still shown.

## States and edge cases

How long an answer is kept:

| Answer | Kept where | How long |
|---|---|---|
| Forecast panel, per point and height | memory | 10 minutes |
| Crag forecast with measured rain, per crag | memory | 10 minutes |
| Finished 6-hour rain totals | the device | no time limit; replaced at the next complete read |
| "Outside the Canadian analysis" | the device | 30 days |
| Monthly climate averages | the device | 30 days |
| Snow station list | the device | 30 days |
| Avalanche zone map | memory | until the app is reloaded |
| Stream gauge list, per 0.1° square | memory | until the app is reloaded |
| US weather office and zone | memory | until the app is reloaded |

- The cards keep copies too. The alpine card holds its forecast, models and air quality until the app reloads, and its weather alerts for 10 minutes. The crag card holds its forecast until the app reloads and prints when it was read.
- A failed read is not kept, so **Try again** really asks again.
- **Offline:** a forecast is never saved for later. Every forecast section says it could not load.
- **Outside the US:** the alert service answers "out of bounds". That is passed on as "outside", not as "no alerts".
- **No stream gauge nearby:** the service answers "not found", which is treated as an empty list and not as a failure. The search box is 0.3° north and south and 0.45° east and west. The screen then uses the nearest within 25 km.
- **A snow station that has not reported** gives an empty list. The screen says "It has not reported this week."
- **No height on file** for an alpine climb: the forecast model's own ground height is used for the wind.
- **A summit below the lowest pressure level or above the highest:** no summit wind is given, never a guess.
- Snow is held to between 10 and 20 times the depth of its water, in 6-hour blocks.

## Rules

- A guest gets the same reads as a signed-in climber. No account and no key is used.
- A failed read must never look like good news. The snow section says "Couldn’t load the snow station. This says nothing about the snow." The avalanche section says "Couldn’t load the avalanche forecast. This is not a rating."
- An avalanche zone named after its forecasting centre is shown as "this zone".
- **Units.** Every request asks for one fixed set: °F, miles per hour, inches. The screens turn them into the climber's units when printing, through `uTemp()`, `uWind()`, `uPrecip()`, `uSnowfall()` and `uElev()` in `ClimbMatchCore.jsx`. Changing the setting needs no new read. The one exception is `nwsGraphUrl()`, which asks for a metric or US picture.
- Privacy: each service is sent the climb's coordinates, never the climber's account.

## Reads and writes

No table, no file store and no background function. Outside services:

- `api.open-meteo.com`: forecasts, the six models, open-air wind, dry weeks.
- `ensemble-api.open-meteo.com`: the ensembles (ECMWF and GFS).
- `air-quality-api.open-meteo.com`: air quality.
- `archive-api.open-meteo.com`: five years of past weather.
- `api.weather.gov`: second opinion, alerts, office and zone.
- `forecast.weather.gov`: the hourly graph picture, opened as a link.
- `api.met.no`: second opinion.
- `geo.weather.gc.ca` and `mesonet.agron.iastate.edu`: measured rain.
- `waterservices.usgs.gov`: stream gauges.
- `wcc.sc.egov.usda.gov`: snow stations.
- `api.avalanche.org`: avalanche zones and forecasts.

On the device it uses browser storage under `climbmatch-hrdpa-…`, `climbmatch-clim-…`, `climbmatch-aclim2-…` and `climbmatch-snotel-stations`.

## What else changes

- The stars on a crag card and the flags on an alpine card are worked out from these reads, in `lib/conditionsScore.js` and `lib/alpineConditions.js`.
- A group event's page shows the forecast for its day through `lib/eventForecast.js`, which joins the same shared crag read.
- Nothing is sent to anybody, and no count changes.

## Limits and known gaps

- Snow stations, stream gauges, weather alerts and avalanche zones are US services.
- Measured rain does not reach the southern, south-western and other uncovered states west of 104°W. The model's own rain is used there.
- The main reads have no time limit of their own in this file. Only the side reads (10 seconds) and the rain (2.5 and 4 seconds) do.
- Only the American and German models send a freezing level.
- Looks wrong: `src/components/ForecastBox.tsx:99` reuses the alpine forecast for as long as the app stays open, with no age limit. An app left open for a day shows yesterday's read, while its alerts refresh after 10 minutes.
- Not confirmed: whether each outside service is answering today. No address was called for this page.

## Where the code is

- `lib/forecast.js`: every forecast, rain, air, stream, alert and climate read above.
- `lib/snotel.js`: `fetchSnotelStations()`, `nearestStation()`, `fetchSnotelDepth()`, `snowReading()`.
- `lib/avalanche.js`: `fetchAvyMap()`, `zoneFor()`, `fetchAvyProduct()`, `avyReading()`.
- The screens that print them: `src/components/WeatherPanel.tsx`, `src/components/ForecastBox.tsx`, `src/components/ConditionsScoreCard.tsx`, `src/components/SnowSection.tsx`, `src/components/AvalancheSection.tsx`, `src/components/StreamsSection.tsx`, `src/components/SeasonSection.tsx` and `src/components/BackupPeaks.tsx`.
