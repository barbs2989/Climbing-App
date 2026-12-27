# Fire and smoke data

Outside services that say where wildfires are burning, where fire-weather warnings are in force and where smoke is forecast. The app uses them for the fire map, the route page's fire panel, the fire alerts in Notifications and the fire push to a phone. All are public government services and need no key.

## What it does

| Address | What we ask it | What we send |
| --- | --- | --- |
| `services3.arcgis.com` | Active US wildfires (points) and their mapped outlines | The map's box, or one point and a radius of 100 km |
| `mapservices.weather.noaa.gov` | Red Flag Warnings and Fire Weather Watches; the hourly smoke forecast as map pictures | The map's box or one point; for smoke, each map square's box and an hour |
| `services9.arcgis.com` | Satellite heat detections from the last 48 hours | The map's box |
| `cwfis.cfs.nrcan.gc.ca` | Nothing. It is a link a climber can tap to see fires in Canada | Nothing, unless they tap it |

The points sent are climbs, saved objectives, areas and the part of the map on screen. No name or account goes with them. The full text of one warning comes from the US weather service (see the weather page).

Planned burns are left out. A heat detection marked "low" confidence is left out.

**Caps per request:** 400 fires, 120 outlines, 200 warnings, 3,000 heat points, and 50 fires near one point. Outlines are simplified to about 100 m and warning zones to about 500 m. The biggest fires are kept first.

## Step by step

**The route page panel**
1. The route opens. The app takes its area's position.
2. It asks for fires within 100 km and for warnings over that point.
3. A fire is listed only if it is less than fully contained and its estimated edge is close enough for its size (5 miles for a fire under 10 acres, up to 35 miles for the largest).
4. The panel turns red for an uncontained fire within 10 miles, or a Warning in force now.

**The fire map**
1. Each time the map stops moving, it asks for the fires, outlines and warnings in view.
2. Heat points are asked only from zoom level 7.
3. Smoke, when switched on, is painted hour by hour, for now and then every 3 hours.
4. Old fires are hidden: a fire counts as current if it was found in the last 14 days or has a crew report from the last 7. A line says how many are hidden, with a button to show them.

**Alerts**
1. In the app: saved objectives are grouped by place, at most 15 places, and asked about. Only the red cases make a Notification.
2. On the phone: once an hour the database calls the push sender, which reads at most 200 places, 8 at a time, with the same rule. Each event is sent to a climber once.

## States and edge cases

| Answer | Treated as fresh for |
| --- | --- |
| Fires near a point, and in view | 10 minutes |
| Outlines, heat | 15 minutes |
| Warnings | 5 minutes |
| Smoke: which hours exist | 30 minutes |
| A warning's text | 5 minutes, one retry |

- Route panel, both reads failed: "Couldn't check for nearby fires or fire-weather warnings." It adds either "You're offline. This check needs a connection" or "The federal service didn't answer", and says this is not a report that nothing is burning.
- Fire map: "Couldn't load fire data." with "Try again".
- Smoke: "Couldn't load the smoke forecast, so smoke is not shown. This is not a clean-air reading."
- Warning text: "Couldn't load the text — the weather service didn't answer." A warning that has been withdrawn is said as gone, not as a failure.
- Cut-off answers: the app is told the list was capped and says so.
- Alerts: a failed read makes no alert. The hourly job counts failed reads in its log and tries again next hour.
- A climb with no position shows no fire panel at all.

## Rules

- An empty list and a failed read must never look the same.
- The data cannot tell whether a road or forest is closed, and the app does not claim to.
- Distances are measured from where a fire started; the edge is estimated from its size.
- No key variable exists and no charge appears in the code.

## Reads and writes

The app reads and writes no table for the feeds themselves. The hourly scan uses the database functions `push_fire_targets` and `push_fire_alert`, and the table `push_fire_sent`, which remembers what was sent for 60 days. The team manager on the owner's Mac tries `services3.arcgis.com` to see that it answers.

## What else changes

A fire or warning can add a row to Notifications and send a phone notification.

## Limits and known gaps

- The fire data is US only. Near or in Canada the map says Canadian fires are not on it and gives the `cwfis.cfs.nrcan.gc.ca` link.
- A fire with no outline shows as a point only.
- There is no offline copy.
- Not confirmed: rate limits or terms of these services. The code states none.

## Where the code is

- `supabase/functions/_shared/fireData.js`: `fetchFiresNear()`, `fetchActiveFires()`, `fetchFirePerimeters()`, `fetchFireWeather()`, `fetchFireWeatherAt()`, `fetchHeat()`, `fetchSmokeWindow()`, `smokeTileUrl()`, `fireAlertsFor()`
- `supabase/functions/_shared/fireScan.js`: `runFireScan()`
- `supabase/functions/send-push/index.ts`: the hourly call
- `lib/fire.js`: the app's hooks
- `lib/FireMap.jsx`, `lib/FireNearRoute.jsx`, `lib/FireAlertSheet.jsx`
