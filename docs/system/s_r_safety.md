# Route: Safety

The Safety tab gathers what could hurt you on this climb, who to call, whether a phone works there, and a place to leave a float plan. A float plan is a note for someone at home saying where you are going and when you will be back.

## What it does

From top to bottom:

1. **Fire card.** Shown only when there is a fire or a fire warning near the climb. It reads "Active fire nearby" or "in the area" and opens the fire map.
2. **Report a bolt or anchor** (sport climbs). "Spot a bolt or anchor problem?" with buttons: Rusted, Spinner / loose, Missing hanger, Worn / sharp, Needs replacement.
3. **Known hazards.** The hazards on file. One that climbers' reports back up says "✓ confirmed · N reports"; an older one says it may have changed. A line says how many hazards climbers reported recently and links to Reports.
4. **Wildlife and seasonal notices** (alpine and mountaineering).
5. **Seasonal hazards:** exposure, crevasses, typical weather and storm timing, when on file.
6. **Avalanche.** How the danger usually runs by month, and a link to the avalanche center that covers the place. "This app doesn't pull a live danger rating — check the forecast below before you go."
7. **Cell and satellite coverage.** The note on file, with "No service", "Spotty signal" or "Good signal" worked out from its words by `commsCoverage()`.
8. **Emergency and rescue.** The number to call, the county, and the local dispatch number when there is one on file, marked "VERIFY BEFORE YOU RELY ON IT".
9. **Float plan.** A fold that opens the float plan form.

Each section has a pencil that opens the edit form at that field.

## Step by step

**Reporting a bad bolt**

1. Tap a chip such as "Rusted".
2. The edit form opens at the hazards field with "Fixed gear: …" already typed.
3. You send it. It goes to `contributions` and waits for review, like any edit.

**Finding the right rescue number**

1. The card uses the climb's state or province and its position.
2. If the county is not known, the app asks the US government's county service at `geo.fcc.gov` and keeps the answer on the device.
3. `sarFor()` looks up the state and county in a table that ships with the app.
4. Without a match, the card shows the general number: 911, the local police in Nunavut, or 112 elsewhere.

**Filing a float plan**

1. Tap the float plan heading to open the form. If you have a crew for this climb, it says the plan is for that crew and shows on the crew card.
2. Fill it in. What you type is kept on this device by `saveFloatPlan()`, so it is there when you come back.
3. Share it, email it, or save it as a PDF.

## States and edge cases

- **No hazards on file:** "No route-specific hazards recorded", followed by a line saying that this is missing information and not a clean bill of health.
- **No coverage note:** "No coverage report yet — Nothing says whether a phone works here or if you need a satellite messenger." with "Add coverage".
- **Fire check running:** "Checking federal fire reports…". **It failed:** "Couldn't check for …" with Try again. **No fire near:** the card is not drawn.
- **Rescue card:** drawn only when the climb's area is known.
- **Float plan:** shown for alpine, mountaineering, ice, mixed and scrambling, and for any climb with 3,000 ft or more of gain or 1,000 ft or more of length. Its wording is "File a float plan before you lose cell service.", or "File a float plan in case something still goes wrong." where the signal is good.
- **Offline:** what was saved with the climb still shows. The fire check needs a connection.
- **Guest:** can read everything here. Sending an edit needs an account.

## Rules

- The app gives no live avalanche rating here. It sends you to the forecast center.
- Dispatch numbers always carry the warning to verify them.
- Climbers' hazards are voted on in Reports, not here.
- An edit to a hazard changes nothing until ClimbMatch has checked it.

## Reads and writes

- `routes`: hazards, coverage and seasonal notes, read.
- `areas`: where the climb is, read.
- `climb_logs`: the reports that confirm a hazard, read. `route_private_conditions` adds private ones without names.
- `contributions`: bolt reports and edits, written.
- `crews`: read to tie a float plan to your crew. `crew_float_filings` records that a crew's plan was filed.
- **Outside services:** `geo.fcc.gov` (county), `services3.arcgis.com` (US fire perimeters), `services9.arcgis.com` (satellite hot spots) and `mapservices.weather.noaa.gov` (fire weather warnings and smoke). Avalanche centers are links.
- **On the device:** the float plan text and the county found for the climb.
- No file store and no background function.

## What else changes

- A crew's float plan shows on that crew's card.
- A bolt report or hazard edit joins the Review desk's queue. Once approved, it shows to everyone.
- The same hazards feed the warning line on Overview.

## Limits and known gaps

- There is no weather forecast on this tab. It is on Conditions.
- There is no descent section here. The descent is on Plan.
- `lib/SafetyTab.jsx`, `src/components/Questionnaire.tsx` and `src/components/RiskBadge.tsx` are filed under this part on the map, but they draw the crew's safety check, not this tab.
- Fires are looked for within 100 km of the climb.
- Not confirmed: whether the fire card covers climbs in Canada.

## Where the code is

- `src/components/RouteSafetyTab.tsx`: the tab. `src/components/SafetyMatrix.tsx`: hazards, seasons and avalanche.
- `src/components/CragSafetyNotes.tsx`: the bolt and anchor buttons. `src/components/FloatPlanFold.tsx`: the float plan fold.
- `lib/commsCoverage.js`: `commsCoverage()`. `lib/rescueCounty.js`: `sarFor()`. `lib/sarByCounty.js`, `lib/sarTable.js`: the numbers.
- `EmergencyRescueCard()` is in `ClimbMatchCore.jsx`.
- `lib/FireNearRoute.jsx`, `lib/fire.js`: the fire card.
- Crew safety check: `lib/SafetyTab.jsx`, `src/components/Questionnaire.tsx`, `src/components/RiskBadge.tsx`.
- `RouteDetail.jsx`: chooses what the tab is given.
