# What goes in each section of a route page, and what does not

Read this before researching a route, writing into any `routes` or `areas` column, or auditing what is already
stored. It is the one list of **what each section and field holds, what must be moved out of it, and what may never
be stored there**. The rules that already existed stay where they are and are linked, not repeated:

- how a fact is verified and locked: `.claude/skills/route-research/SKILL.md` and its `disciplines.md`
- how a sentence is written: `.claude/skills/route-prose/SKILL.md`
- the header-slot and beta-versus-plan rules with their history: [enrichment-prose.md](enrichment-prose.md)
- which fields a discipline has at all: `lib/fieldScope.js`

Written 2026-12-25 from three inputs: the app's own readers (which column each section draws, and which it drops),
a sweep of 2,241 real climbs (`scripts/oneoff/sweep-stored-but-not-shown.mjs`), and what other guides' contributor
rules say (sources at the foot). Where the guides are silent the rule is ours and says so.

## Rules that apply to every field

1. **A field holds one kind of thing.** A value field (grade, season, anchor, a header slot) holds the value. Its
   explanation goes in the prose field beside it. A paragraph in a value field is a defect even when it is true.
2. **Permanent facts only.** A route page describes the route as it always is. What was true on one day (snow
   level, a washed-out bridge, "in" or "thin" ice, a gate that is shut this month) belongs in a dated report, a
   road report or an area warning. Camptocamp states the same rule: route information must be independent of the
   conditions met on one outing. The one exception is a closure with an end date, written with that date.
3. **No filler.** "Verify anchor on site", "Check current access and conditions before climbing", "Rope suitable
   for route length", "Helmet", "Weather changes" say nothing about this route. If nothing specific is known, the
   field is **null**. Null shows the climber an Add button; filler hides the gap.
4. **No research talk.** Never "No route-specific report found", "Inferred from comparable routes", "Confirmed:",
   "per the guidebook", "sources say". If a fact was inferred, it is not a fact: leave the field null.
5. **No `N/A` sentences.** "N/A - no glacier on this route" is null, or the reviewed yes/no field
   (`glacier_travel`, `snow_in_season`).
6. **One fact, one home.** If a sentence fits a more specific field, it goes there and is not repeated in a general
   one. The table under each section says where.
7. **The route's own facts on the route; the place's facts on the area.** Parking, the walk in, rock, facing,
   season and access for a crag are stored once on the area and every climb there shows them. Mountain Project,
   OpenBeta and theCrag all hold the approach on the area.
8. **The shape the reader expects.** Lists are arrays of strings, never an object with keys. `gear`,
   `what_to_bring`, `watch_out` and `pitch_detail` written as objects are dropped by the page (measured below).
9. **Our own words, no copied sentences, no source named in the text** (`check:no-sources`, `audit:copied-prose`).
   This is stricter than the other guides, which allow a credited quote.
10. **Unknown is null. Never estimate** a number, coordinate, phone number, fee or first ascent.

## Section by section

Each entry: the columns, what belongs, what to move out, what is not allowed.

### Header and facts

- **`grade`** (and `rock_grade`, `ice_grade`, `aid_grade`, `alpine_grade`, `commitment`): the grade and nothing
  else. `WI3`, `5.7`, `AI2-3`, `Class 3`. Not allowed: a parenthesis or sentence ("AI4 (up to 65 degrees)",
  "Class 3 (Class 4 late-season)"). The slope goes to `max_angle`, the reason to the overview or seasonal guidance.
  A scramble's class is its `grade`; do not repeat it in `rock_grade`.
- **`pitches`**: a whole number of 1 or more, or null. **`length_m`**: metres, a number. **`bolts`**: a count.
- **`fa`**: names only (the year has its own place). Route FA, FFA and FWA are separate facts. A peak's first
  ascent is not the route's.
- **`season`**: a month window that fits the header ("Jul-Sep"). The sentence explaining it goes to
  `best_season` (now shown under the best window) or `seasonal_guidance.monthBreakdown`.
- **`location`**: where the line starts on its wall or face, in words a climber at the base can use ("Toe of the
  buttress, left of the big corner"). Not allowed: the area path ("Concord Tower, Liberty Bell Group,
  Washington": the page already prints the place), driving or trail directions (Getting there, Approach), or a
  description of the climbing.
- **`crux`**: where the crux is ("bulge above the third bolt"), not a grade.
- **`aspect`**: compass letters (`N`, `SW`, `N/NW`). **`rock`**: the rock type, one or two words.
- **`anchor`**: the anchor at the top, 80 characters or fewer ("2 bolts with chains", "slung tree"). Per-pitch
  anchors go on the pitch rows. Not allowed: advice to inspect it.
- **`sun`**, **`wet`**, **`rock_quality`** (crag): a short fact about this line ("Morning sun, shade after 1 pm",
  "Seeps for two days after rain"). Not allowed: a comfort verdict with no fact.
- **`landing`**, **`pads`**, **`start_type`** (bouldering): the landing as it is ("flat dirt", "sloping, rocks to
  the left"), a pad count, sit or stand. Not allowed: "Bouldering landing", "Inspect landing".

### Overview

- **`overview`** (and the older `description`): what the route is and why it is climbed. Its character, line and
  setting, two to five sentences.
- Move out: statistics (the tiles hold them), driving and trail directions, the rack list, permit rules, the
  descent.
- Not allowed: one party's trip story, dated conditions, how the page was researched.
- **A whole-route figure in a sentence must be the tile's figure.** "A six-pitch route" beside a tile reading 5
  is a contradiction a climber sees. A figure for PART of the route ("three pitches of WI3 follow") is fine and is
  nine in ten of what a pattern finds, so settle each by reading and research, never in bulk
  (`audits/prose-numbers-vs-stored/`, 2026-12-25).
- **No pitch-by-pitch list** (owner, 2026-12-25: "make that standing rule"). "P1: ... P2: ..." goes in
  `pitch_detail`, one row per pitch; the overview may say how many pitches and which is the crux. `hasPitchList()`
  (`lib/pitchListInProse.js`) is the test, `enrich:apply` refuses a `set.overview` that fails it, and the 936
  routes that held one were sorted on 2026-12-25 (`audits/pitch-lists-out-of-descriptions/`).

### Beta and route breakdown

- **`beta`**: how the climbing goes. Moves, crux, rests, route-finding on the climb. **Not a pitch-by-pitch
  list**: the same rule as the overview (`hasPitchList()`, refused by `enrich:apply`). The 20 routes whose beta
  held one, all with a full breakdown already, were trimmed on 2026-12-25 and the facts the list alone carried
  were added to their rows (`audits/pitch-lists-out-of-descriptions/beta/`).
- **`pitch_detail`**: an ARRAY, one row per pitch or section: `{pitch, grade, lengthM, notes, anchor, belay,
  bolts, crux, style}`. `anchor` is the anchor type, `belay` is where the station is.
- Move out of beta: car-to-base travel (`approach`), getting off (`descent` / `descent_text`), what to bring (the
  rack), a named camp (`bivy`). The full table is in [enrichment-prose.md](enrichment-prose.md).
- Not allowed: `pitch_detail` as an object or as prose; a row whose note is filler.

### Getting there (driving and parking)

- **Mountain route**: `road` (the access road, its usual seasonal gate, drive notes), `approach_logistics`
  (trailhead name, directions to it, the pass to park), and the Trailhead waypoint. Closures go in
  `road.status` / `access.seasonal` **with the date they end**.
- **Crag route**: nothing on the route. The crag's `parking_note`, `parking_name`, `parking_lat/lng` on the AREA.
- Move out: the walk from the car (Approach), permit and fee rules (Access).
- Not allowed: a road's state today with no date; a closure that cites an order after the order has ended
  (`check:trailhead-directions` section 11 finds these); coordinates in prose.

### Approach

- **`approach`** (mountain): trailhead to the base of the route or high camp, in travel order, with the
  junctions and landmarks. **`approach_variants`**: each alternate way in as its own entry, one marked `primary`.
- **`areas.approach`** + **`approach_min`** (crag): the walk from the parking to the crag, once per crag.
- Move out: the drive (Getting there), the climbing (Beta), camps (`bivy`), water (waypoints or `bivy.water`).
- Not allowed: a second way in written as a paragraph inside the first; times stated as fact that were derived.

### Descent and rappels

- **`descent_text`** (and the short `descent`): how to get down from the top to the base or the trail.
- **`rappel_detail`**: one row per rappel (length, anchor, station, hazards). **Describe ONE rope only.**
  `rappels` and `rappel_count_note` are prose and are never parsed for a count.
- No DESCENT section on a single-pitch crag line or a boulder: "lower off" stays in beta.
- Not allowed: a turnaround time or bail option (both removed from the app, 2026-10-07): do not research them.

### Gear, rack and rope

- **The rack**, read in this order: `rack_items` (counted rows), else `detailed_rack` (prose), else `rack` /
  `gear` (arrays of strings), else `pro_needs`. Write to the one the route already uses. Adding `rack_items` to a
  route with a prose rack replaces the prose on the card.
- Only gear this route asks for. Camptocamp's rule: mention only gear that is unusual in kind or quantity.
- **`rope_type`**, **`rope_length_m`**: values. `rope_type` is one of `single`, `half`, `twin`, `double` (or the add-a-route
  form's own chips), never a phrase: no length, no "dynamic", no "optional", no "none", no discipline. A route
  that needs no rope, or only an optional one, leaves it blank and says so in `rope_note`
  (`audits/rope-type-values/`). **`rope_note`**: ropework only (rope length, whether pitches
  link, whether parties simul-climb, when a rope is used on a glacier route).
- **`what_to_bring`**: an array of route-specific items for a mountain route (permits to carry, wag bag, glacier
  glasses). The standard kit is added by the app.
- A Class 1 to 3 route or a hike has no rack, and no rope unless it crosses a glacier. A scramble is never roped.
- Not allowed: generic kit ("Helmet", "Approach footwear"); a route description in `rope_note`; rope length
  derived from route length.
- **One rope answer per route.** Every field that names the rope (`rope_length_m`, `rope_note`, `rappels`,
  `rappel_detail`, `rappel_count_note`, gear, rack, `what_to_bring`, `pro_tips`, descent, itinerary) says the
  same thing: the same length, the same number of ropes. "Barely" in one field against "sufficient" in
  another is a contradiction: say it reaches, and state a real limit as a fact ("uses nearly the full length").
  Where pages disagree, state the conservative rope and the lesser option with its limit. A second option is
  fine when the sentence says which descent it is for. Audit and method: `audits/rope-contradictions/`.

### Camping and water

- **`bivy`**: an array of sites: `{name, role, type, elev, capacity, water, permit, notes, why}`. One entry per
  place a party actually sleeps, with a Campsite waypoint where the spot is known.
- Not allowed: camps described only inside the approach paragraph; a campsite coordinate that was guessed.

### Access, permits and rules

- **`access`**: `landManager` (the agency and unit, no phone book), `permitZone` (the permit area's NAME, or
  null), `overnight_permit {what, where, url}`, `seasonal` (the recurring closure pattern).
- **`permit`**, **`permit_url`**: what is required and the official page.
- Group size limits, fire bans, dog rules and registration rules belong here as their own lines. Today 47 mountain
  routes hold a group size limit only inside `access._raw`, which no screen reads.
- One official page is enough for these; they expire after 12 months (road status after 3).
- Not allowed: a place description in `permitZone` ("Alpine granite spire climbing area"); a fee with no year;
  hazards of the climb.

### Season and conditions

- **`seasonal_guidance`**: `optimalWindow` (the window in words, one line) and `monthBreakdown` (per month:
  status and a reason). **`best_season`**: the sentence that says why. **`climate.bySeason`**: typical weather.
- On a crag these are the AREA's (`areas.season_months`, 1 to 12).
- Not allowed: this year's snowpack, a dated closure, anything a forecast answers. An avalanche danger rating is
  never stored: avalanche.org defines a forecast as valid for 24 to 48 hours.

### Hazards

- **`obj_haz`**, **`hazards`**, **`watch_out`**: arrays. Each item names a hazard of THIS route and where it is
  ("Rockfall in the gully below the notch"). **`seasonal_hazards`**: how the hazards change through the season.
  **`areas.avy_zone`**: the forecast zone's name only.
- Not allowed: one-word generics ("Exposure", "Weather changes"), an `N/A` sentence in the avalanche zone, the
  forecast itself.

### Emergency

- **`emergency`**: `sheriffDispatch` (the county sheriff's number; 911 first), `rangerStation`, `county`,
  `nearestHospital`. One official page per number. NPS's own pattern is 911, then the responsible agency.
- **`comms`**: where a phone works and where it does not.
- Not allowed: a number that was not read off an official page; rescue-cost claims.

### Trip plan and times

- **`itinerary`**: day by day or null, never prose (`lib/itineraryShape.js`). **`timing`**: published times.
- Not allowed: one party's actual trip; a plan for a route with no trip data.

### Partner requirements, crowds

- **`partner_requirements`**: `requiredSkills` (an array), `experienceLevel`, `fitnessSpec`. Ask for the grade
  the route IS (`audit:partner-grade`). **`crowds`**: how busy, when.

### Area pages

- **`blurb`**: what the place is. **`rock`**, **`aspect`**, **`season_months`**, **`elevation_ft`**: values.
  **`parking_*`**, **`approach`**, **`approach_min`**: the way in. **`avy_zone`**, **`parent_peak`**: names.
- A region that stores any of these now shows them; before 2026-12-25 only a crag, peak or wall did.

## What the 2026-12-25 sweep found already stored in the wrong shape

Counts are routes in the whole catalog that store the path, from the nightly snapshot. "Dropped" means the page
shows none of it.

- `location` holding the area path: about 1,200 of 1,796 mountain routes (now not printed; still to be cleared).
- `gear` written as an object (`gear.rope` 7,219 crag routes, `gear.anchors` 5,483, `gear.quickdraws` 3,994):
  dropped except its `rack` key. Nearly all of it is filler.
- `what_to_bring` as an object (`essentials` on 10,254 crag routes, 353 mountain): dropped. Filler.
- `watch_out` as an object (`hazards` + `seasonal` on 9,571 crag routes, 317 mountain): dropped. Filler.
- `pitch_detail` as an object with a `note` (12,211 crag routes, 455 mountain): dropped. The note is "Confirm
  route-specific protection, anchors, rope length, and descent." A few hundred mixed routes hold a real grade
  there (`pitch_detail.grade`, 373 mountain routes) that belongs in `grade`.
- `anchor`, `sun`, `landing` holding advice in place of a fact: seen on roughly a third of sampled crag routes
  that store them.
- `ice_grade` / `rock_grade` with a parenthesis or sentence: seen in the sample on Washington mountain routes; not yet counted.
- `seasonal_hazards.avalanche.zone` holding an `N/A` paragraph: seen in the sample; not yet counted.
- `access.permitZone` holding a description or "no permit required".
- `access._raw.*`: the research capture. Its group size limits, seasonal closures and special rules have no reader.
- `rope_note` holding a route description or research talk: 27 routes where it states no rope fact (3 cleared).

## Roadmap

### Auditing what is already stored (cheapest first; none of it needs web research)

0. **Done at the reader, 2026-12-25:** the stock `approach` and `descent_text` sentences are read as nothing on
   file (`lib/fillerText.js` in `dbRouteToCamel`), so the page already shows the Add prompt. The rows still hold
   them; step 1 deletes them, and can reuse that file's patterns.
1. **Clear the filler** by exact-string census: the templated sentences above, per column. One job per column
   through `runDataJob`, previewed, with an undo file. Largest single cleanup; no judgement needed for an exact
   template match.
2. **Fix the shapes**: object-shaped `gear`, `what_to_bring`, `watch_out`, `pitch_detail`. Where the object holds
   only filler, null it; where it holds a real fact (a mixed route's grade), move the fact to its field.
3. **Clear `location` values that are the area path** (about 1,200), using `isAreaCrumb` in `lib/locationText.js`.
4. **Value fields that hold prose**: grades with a parenthesis, `permitZone`, avalanche zone, `anchor` over 80
   characters. Keep the value, move the explanation to its prose field.
5. **Promote what `access._raw` holds** (group size, rules, closure pattern) into `access` lines, re-checked
   against the land manager's page since it is a 12-month fact.
6. **Sentences in the wrong section**: the beta-versus-plan pass was done 2026-11-26; run the same pass over
   `overview`, `approach` and `rope_note` using the tables above.
7. **After each step, rerun the sweep** and `check:field-renders`. A path that still shows "none" is either a
   missing reader (fix the page) or a deliberate omission (record it in the guard's known list).

Order of routes inside each step: most viewed, saved and logged first.

### New research

1. Before a batch, read this page and the ledger. Research only unlocked fields.
2. The researcher returns facts with evidence, keyed by the field names above. A fact with no field here is
   reported, not squeezed into the nearest column.
3. The writer puts each fact in its one field, in our words. Nothing known means null.
4. The batch is refused when a value field holds a sentence, a list is not an array, a filler template or research
   talk appears, or a closure has no end date. Build these refusals into `enrich:apply` as step 1 and 2 of the
   audit define the templates, so the checks and the cleanup use one list.
5. Official facts (permits, fees, road, emergency) carry their date and expire as the research skill says.

## Sources read for this page

Read from the pages themselves on 2026-12-25. theCrag, The Mountaineers, WTA, UKClimbing and the USFS Mt. Hood
page refused automated reading, so nothing here rests on them.

- Camptocamp guidebook help and route fields: https://www.camptocamp.org/articles/106920/en/help-guidebook ,
  https://www.camptocamp.org/articles/1063045/en
- SummitPost route template: https://www.summitpost.org/hiking-route-description-template/1055763
- Colorado Mountain Club route and place instructions:
  https://www.cmc.org/education-adventure/trips/routes-places/1-instructions-for-building-a-new-route-place
- Mountain Project help: https://www.mountainproject.com/help/28/adding-new-climbing-areas-routes ,
  https://www.mountainproject.com/help/29/approach-and-descent-trails
- OpenBeta contributor docs: https://docs.openbeta.io/how-to-contribute/contributing-data/climbs
- OpenStreetMap climbing tags: https://wiki.openstreetmap.org/wiki/Key:climbing
- NPS: https://www.nps.gov/mora/planyourvisit/climbing.htm , https://www.nps.gov/noca/planyourvisit/climb-safely.htm
- Avalanche forecast definition: https://avalanche.org/avalanche-encyclopedia/avalanche-forecast/
