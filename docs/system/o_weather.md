# Weather providers

These are outside services the app asks about the weather: the forecast, the weather that already happened, smoke in the air, official alerts and how high a stream is running. The climber's phone or computer asks them directly. No key or password is needed for any of them, and no request carries the climber's name, email or account.

## What it does

What is sent is a place: a latitude and longitude of the climb, crag or waypoint, sometimes with its height. It is not the climber's own location.

| Address | What we ask it | What we send | When |
| --- | --- | --- | --- |
| `api.open-meteo.com` | The main forecast, the free-air wind high up, the six-model comparison, the week's rain at several peaks, and the height of the ground under a drawn line | Latitude and longitude to 4 decimals (the forecast panel sends them as stored), height in metres. The drawn line sends up to 100 points along it, to 5 decimals | Opening a route, its Conditions or Safety tab, an area page, a group event, "Compare peaks", "Draw the approach" |
| `ensemble-api.open-meteo.com` | 82 slightly different runs of the forecast, to show how sure it is | Latitude, longitude (4 decimals), height | With the six-model comparison |
| `archive-api.open-meteo.com` | The last five full years of daily highs, lows, rain (and snow for mountains) | Latitude, longitude, the five years; height for mountains | The climate section |
| `air-quality-api.open-meteo.com` | Smoke particles and the US air quality index, 5 days | Latitude, longitude | The crag score card and the alpine card |
| `api.weather.gov` | The US forecast grid, the forecast office and zone, active alerts at a point, and the text of one fire warning | Latitude, longitude (4 decimals); for the warning text, only its record address | Forecast panel, alpine card, the "NWS hourly graph" link, the fire warning sheet |
| `api.met.no` | A second forecast from Norway's weather service | Latitude, longitude (4 decimals), height | Forecast panel |
| `geo.weather.gc.ca` | Measured rain over the past four days, in 6-hour blocks, from a Canadian radar-and-gauge analysis | A tiny box around the point and a time | Crag score |
| `mesonet.agron.iastate.edu` | Measured rain by the hour, where the Canadian one has nothing | Latitude, longitude (4 decimals), a date | Crag score, only east of 104° West |
| `waterservices.usgs.gov` | Stream gauges near the trailhead, then one gauge's last 24 hours | A box around the point; then the gauge's number | "Stream flow near the approach" on mountain climbs |

## Step by step

**The forecast panel**
1. A route opens. The app starts the forecast for the panel's points before the tab is tapped.
2. It asks `api.open-meteo.com` for 16 days, hour by hour.
3. Alongside, it asks `api.weather.gov` (two requests in a row) and `api.met.no`.
4. The panel draws as soon as the first answer arrives. The other two only add a "differs" line under a day.

**Above 3,500 metres**
1. The main model reads too warm up high. So the app reads at 3,500 m and cools the temperatures by 6.5 °C per kilometre.
2. A second read at the real height supplies wind, rain, snow and cloud.
3. Rain that falls at 32 °F or colder is shown as snow.

**The crag score**
1. It asks for 14 past days and 7 coming days.
2. It asks for measured rain. The Canadian windows are asked all at once. The app answers with what it has after 2.5 seconds, and gives up on measured rain after 4 seconds.
3. Measured rain replaces the model's past rain. With none, the model's is kept.

**The alpine card**
1. It asks for one forecast at the high point.
2. It asks three models for wind at that height and takes the middle one. It waits at most 10 seconds.
3. It asks separately for the six-model table, the air quality and the US alerts.

## States and edge cases

**How long answers are kept**

| Answer | Kept |
| --- | --- |
| Forecast panel | 10 minutes, in memory |
| Crag forecast (shared read) | 10 minutes; the crag score card then keeps it until the app is closed or reloaded |
| Alpine forecast, air quality, six-model table | Until the app is closed or reloaded |
| US alerts | 10 minutes |
| Climate | 30 days, on the device |
| Canadian rain: finished windows | On the device; "this place is not covered" for 30 days |
| Gauge list | Until reload, for each area of about 0.1 degree; the flow itself is not kept |
| Drier peaks (within 60 miles) | 30 minutes |
| Event day forecast (events up to 6 days ahead) | 10 minutes |

**When a service does not answer**
- Offline, the forecast section says: "The forecast needs a connection." A forecast is never saved with a climb.
- Forecast panel: "Forecast unavailable — check your connection." If only the US or Norwegian read fails, the "differs" line is missing.
- Crag score: "Couldn’t load the forecast, so there is no score. This is not a rating of the conditions."
- Alpine card: "Couldn’t load the forecast, so no flags are shown. This is not a reading of the conditions."
- Air quality: "Couldn’t load air quality, so smoke is not measured. This is not a clean-air reading."
- Climate: "Couldn’t load the climate. This says nothing about the season."
- Streams: "Couldn’t load stream gauges, so stream flow is not measured. This is not a report that streams are low." No gauge within 25 km is said as such.
- Drier peaks: "Couldn’t compare the peaks. This says nothing about their weather."
- Group event: "Couldn’t load the forecast for that day just now."
- Alerts outside the US: the service refuses the point, and the card treats that as "not checked", never "no alerts".
- A six-model or ensemble failure adds nothing. It is never read as "the models agree".

Most of these have a "Try again" button.

## Rules

- A failed read is never shown as good weather.
- Anyone, signed in or not, can see these; there is no sign-in check in the reads.
- No key variable exists. No charge appears in the code.
- The team manager on the owner's Mac also tries `api.open-meteo.com`, `api.weather.gov` and `api.met.no` with a fixed test address (`lib/system-map-parts.mjs`). A problem is raised only after 25 minutes of failing.

## Reads and writes

No database table is read or written for these. The device's browser storage holds climate averages and measured rain. The other answers live in memory.

## What else changes

- The same numbers feed the flags, the crag score, start-time advice, the Home tile, group event lines and the models table.
- The fire warning readers on `api.weather.gov` are shared with the fire features (see the fire page).

## Limits and known gaps

- The hourly measured rain is used only east of 104° West.
- The US alerts and the US second forecast cover the United States only.
- Looks wrong: `src/components/ForecastBox.tsx` (lines 101 and 146) and `src/components/ConditionsScoreCard.tsx` (line 124) keep a forecast with no age limit for as long as the app stays open. The crag card prints the time it was read.
- Not confirmed: the usage limits, terms and price of these services. The code states none.

## Where the code is

- `lib/forecast.js`: `fetchForecastRaw()`, `fetchCragForecast()`, `fetchMeasuredRain()`, `fetchAlpineForecast()`, `fetchAlpineSpread()`, `fetchCragAir()`, `fetchPointAlerts()`, `fetchGaugeSites()`, `fetchGaugeFlow()`, `fetchNwsZone()`, `fetchDryWeeks()`
- `lib/DrawRoute.jsx`: the ground-height read
- `src/components/WeatherPanel.tsx`, `src/components/ForecastBox.tsx`, `src/components/ConditionsScoreCard.tsx`, `src/components/SeasonSection.tsx`, `src/components/StreamsSection.tsx`, `src/components/BackupPeaks.tsx`
- `lib/eventForecast.js`: `useEventDayForecast()`
