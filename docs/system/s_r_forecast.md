# Route: Conditions

This tab says whether the climb is likely to be in shape over the next week. A crag climb gets a score out of five stars for each day. A mountain climb gets no score: it gets warnings, and a time to start by.

## What it does

**Which card you see**

- Sport, trad, top rope, bouldering and most aid climbs: the score card.
- Alpine, mountaineering, scrambling, ice, mixed and big-wall aid: the warnings card. An aid climb counts as a big wall at commitment grade IV or more, with eight or more pitches, or when it is on a peak.
- Anything else, such as a hike: the forecast, aspect and season only.

**The score card**

- Right now: temperature, friction, humidity, wind, cloud, rain, air quality.
- Best time to climb: a button for each of seven days, a bar for each hour, and why an hour scores as it does.
- "Your conditions", where you set what you like.
- Day by day, forecast models, hour-by-hour charts, the forecast at the crag, rock and drying, sun on the wall, and a shade map.

**The warnings card**

- A day picker for seven days, with a list of warnings and cautions.
- "Start by", or "Leave camp by", with the reason.
- Your own limits against the day, high and low, freezing level, gusts and new snow. A switch reads them at the top or halfway up.
- Day by day, weather alerts (United States only), six forecast models, hour by hour, snowfall and snow level, air quality, sun and shade.
- Drier peaks nearby (up to five within 60 miles, when you tap), avalanche today, snow on the ground, stream flow near the approach, recent outcomes, how recent the reports are, and climate at the top.

**On both**

- The forecast at key points: trailhead, camp or midpoint, and summit. On a crag, the crag.
- Links to other forecasts: the National Weather Service, Environment Canada, Mountain-Forecast.com, AirNow, InciWeb and the avalanche center.
- **Aspect & sun:** which way the climb faces, when it has sun, and climbers' sun reports.
- **Season:** the best months, a 12-month grid and the usual climate.

## Step by step

**How a crag day is scored** (`scoreForecast()`)

1. Each hour can earn 100 points: temperature 30, dry rock 25, humidity 20, sun or shade 15, wind 10. Something unknown is left out rather than counted as bad.
2. Temperature is full marks inside your range and fades to nothing 25°F below it or 20°F above. The ranges are cool 35 to 58°F (the start for bouldering), mild 45 to 68°F (the start for the rest) and warm 55 to 78°F.
3. Humidity is full marks up to 40% and nothing at 90%. Wind is full marks up to 10 mph.
4. Dry rock uses how long that type of rock takes to dry after rain.
5. Some things cap the hour whatever else is good:

| Condition | Most it can score |
|---|---|
| Rain or snow in the past hour, or snow on the rock | 1 star |
| Wet sandstone | 1 star |
| Rock under 30% dry | 1 star |
| Rock under 70% dry | 2 stars |
| Rock not fully dry | 3.5 stars |
| Air quality index above 150 | 2 stars |
| Air quality index above 200 | 1 star |

6. The day's score is its best three daylight hours in a row. Four stars or more is Good, 2.5 or more is Fair, less is Poor.

**How a mountain day is judged**

1. The forecast for the top is checked against fixed limits. A gust of 30 mph is a caution and 50 mph a warning. Wind chill at or below −18°F, thunder, new snow of 6 and 12 inches (2 and 4 on ice), thick cloud under 1 km, no overnight freeze, wet rock and smoke are checked too.
2. The start time counts back from the hour the snow softens, the sun reaches the face, or thunder is due, using the times from Plan (`planTimes()`).
3. If the forecast models disagree a lot, the card says so.

**Setting Your conditions**

1. Change a slider. The page uses it at once and keeps it on the device.
2. Signed in, it is saved to your account six tenths of a second later.
3. Mountain limits are shown beside the day's figures. They never remove a warning.

**Adding a sun report.** Choose more sun, about as described, or more shade, with an optional note. Your earlier one is replaced by the new one.

## States and edge cases

- **Offline:** "The forecast needs a connection. Weather, avalanche, snow, air and alerts are never saved with a climb, because they go stale within hours. Check them before you lose service."
- **Loading:** "Loading the forecast…"
- **Forecast failed, crag:** "Couldn’t load the forecast, so there is no score. This is not a rating of the conditions."
- **Crag with no location:** "No score for this climb: the crag it is on has no location on file yet, so there is no forecast to score."
- **Wet sandstone:** "Wet sandstone is weak — holds can break. Stay off it until it’s dry"
- **Account not reached:** "Couldn’t reach your account, so this is kept on this device for now."
- **No aspect:** "No aspect recorded". **No season:** "No season information for this climb yet".
- **Guest:** sees everything. Settings stay on the device.
- **How far it looks:** seven days; air quality about five. Snow stations within 30 km and stream gauges within 25 km are used; none nearer means no reading.
- **How fresh:** a forecast is reused for 10 minutes. Climate figures are kept on the device for 30 days.

## Rules

- A mountain climb never gets stars.
- A failed read is never shown as good weather. Each section says it could not check.
- Your settings change the crag score. They cannot switch off a mountain warning.
- Temperatures, speeds and heights are shown in the climber's own units.
- Sun reports from private logs are counted as "A climber".

## Reads and writes

- **Read:** `routes`, `areas` (position, nearby peaks), `climb_logs` (outcomes and freshness), `contributions` (sun reports), `profile_condition_prefs`.
- **Written:** `profile_condition_prefs` (Your conditions), `contributions` (sun reports).
- **Outside services:**
  - `api.open-meteo.com`, `ensemble-api.open-meteo.com`, `air-quality-api.open-meteo.com`, `archive-api.open-meteo.com`: forecasts, model agreement, air quality and past climate.
  - `api.weather.gov`: US forecasts and alerts. `api.met.no`: a second opinion.
  - `geo.weather.gc.ca` and `mesonet.agron.iastate.edu`: measured rain.
  - `api.avalanche.org`: avalanche danger.
  - `wcc.sc.egov.usda.gov`: snow stations. `waterservices.usgs.gov`: stream gauges.
  - `s3.amazonaws.com`: ground heights for shade. `server.arcgisonline.com`, `tile.openstreetmap.org` and `tile.opentopomap.org`: map pictures.
- No file store and no background function.

## What else changes

- A sun report shows to every visitor of the climb.
- Your conditions follow you to every climb, and to another device once signed in.
- Nothing here sends a notification.

## Limits and known gaps

- Weather alerts cover the United States only.
- A forecast is for a point on a map, so a sheltered or shaded spot can differ.
- The forecast is never kept for offline use.
- The fire card is not on this tab. It is on Safety.

## Where the code is

- `src/components/ConditionsScoreCard.tsx` and `lib/conditionsScore.js`: the score.
- `lib/AlpineConditionsCard.jsx`, `lib/alpineConditionsShared.js`, `src/components/ForecastBox.tsx`: the warnings.
- Your conditions: `lib/CondPrefs.jsx`, `lib/condPrefsSplit.js`, `lib/condLimits.js`, `lib/condLimitReads.js`, `lib/RangeSlider.jsx`, `src/components/RangeLine.tsx`, `src/components/ReadAtSwitch.tsx`.
- Days and hours: `src/components/DayByDay.tsx`, `src/components/DayHead.tsx`, `src/components/HourByHour.tsx`, `src/components/HourChartCard.tsx`, `src/components/HourlyChart.tsx`, `lib/HourTiles.jsx`, `lib/dayStyles.js`, `lib/wxDayLabel.js`, `lib/wxColors.js`, `lib/weatherIconKind.js`, `src/components/WeatherIcon.tsx`.
- Forecasts: `lib/forecast.js`, `src/components/WeatherPanel.tsx`, `src/components/ForecastModels.tsx`, `src/components/AlertsSection.tsx`, `src/components/AirSection.tsx`.
- Snow and water: `src/components/SnowSection.tsx`, `src/components/SnowfallSection.tsx`, `src/components/AvalancheSection.tsx`, `lib/avalanche.js`, `lib/snotel.js`, `src/components/StreamsSection.tsx`, `lib/streams.js`.
- Sun and shade: `src/components/AspectSunPanel.tsx` with `sunReadout()`, `src/components/SunShadeSection.tsx`, `src/components/SunCorrect.tsx`, `lib/ShadeMap.jsx`.
- Season and reports: `src/components/SeasonSection.tsx`, `src/components/SeasonChart.tsx`, `src/components/TypicalConditions.tsx`, `lib/typicalPatterns.js`, `src/components/OutcomesSection.tsx`, `src/components/ReportFreshness.tsx`.
- Nearby peaks: `src/components/BackupPeaks.tsx`, `lib/backupPeaks.js`.
