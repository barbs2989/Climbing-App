# New mountaineering routes: full pages (2026-12-17)

Owner, 2026-12-16: "write the descriptions for the new routes", then "add anything else you can for the new
routes". These 231 routes (walk-ups, scrambles, snow routes) were added on 2026-12-16 (PR #4499) with facts only:
name, grade, discipline, summit, sometimes gain and distance. Their pages are empty.

The work is in two steps, by two different agents, so the page text can never be copied from a source:

1. **Research** (`ctx/ctx-NN.json` → `facts/facts-NN.json`): find FACTS, each with the page it came from. No prose.
2. **Writing** (`facts/facts-NN.json` → `batch/batch-NN.json`): write the page in our own words from the facts
   alone. The writer never opens a source.

## Step 1: research (one ctx file)

Each ctx entry is one route: `route` on the peak `peak` in `state`, its `grade`, its `summit`, and `fill` (the
sections to research). `earlier_research` is what the first pass found (trailhead name, source URLs, a note). Use
it as a starting point, not as evidence.

**How to read pages.** WebFetch does not work for you. Use curl through the page reader:
`node /Users/nathanbarber/.claude/jobs/f18ab06f/tmp/readpage.mjs <url> [regex]`. It prints the page text, or
only the lines matching the regex. Find pages with WebSearch. A search summary is NOT evidence: open the page.
SummitPost and some sites refuse scripted reads. If a page will not load, move on.

Good sources: land agencies (NPS, USFS, BLM, state parks, Parks Canada), peakbagger.com, 14ers.com, listsofjohn,
hikingproject/mountainproject (Hiking Project and Mountain Project count as ONE publisher), regional hiking clubs,
AllTrails or Outdoor Project trail pages, well-written trip reports, Wikipedia.

Collect, for each route:

| key | facts to find |
|---|---|
| `overview` | what the route is: start, line, terrain, the crux or hardest part and where it is, the summit. Notable features (a named ridge, a fixed cable, a false summit). |
| `approach` | the trailhead name and the road it sits on; trails and junctions in order with distances; where the trail ends and the off-trail or scrambling starts. |
| `descent_text` | how parties get down: reverse the route, or a named alternative (a loop, a different trail, a glissade). |
| `season` | the months the route is normally done without winter gear, or when it is in condition (snow routes). |
| `hazards` | hazards a page states for THIS route or peak: loose rock in a named gully, exposure at a named spot, lightning on an exposed ridge, a river crossing, cornices, altitude, a road closure. Never generic filler. |
| `approach_logistics` | the trailhead's name, how to DRIVE there (from which town or highway, which roads, how far, road type, 4WD or high clearance), parking, fees or permits. Its coordinate ONLY if a page states it (degrees). |
| `gain_ft` | total elevation gain trailhead to summit (only if `fill` lists it). |
| `dist_km` | ONE-WAY distance trailhead to summit (only if `fill` lists it). Record what the page says in miles, round trip or one way; the lead converts. |

Rules:
- **Every fact carries the URL of the page you read it on.** A fact with no page is dropped.
- A figure must be for THIS line from THIS trailhead: never a loop over other peaks, never another route.
  Check it is possible: gain >= summit elevation minus trailhead elevation.
- Write each fact as a short plain note in your own words ("trail is 4.1 mi one way to the saddle",
  "class 3 scramble on the final 300 ft of the north ridge"). Do NOT paste the page's sentences.
- If pages disagree, record both and say which page says what.
- If you find nothing for a section, record nothing. That is fine.
- If the route as named looks wrong (not a real route, wrong grade, wrong peak), say so in `doubts`.
- Do not run any script except readpage.mjs. Do not read or write the database.

Output `facts/facts-NN.json` (NN = your ctx number):

```json
{
  "<route id>": {
    "area": "<area_id from ctx>",
    "facts": {
      "overview": [ { "fact": "...", "url": "https://..." } ],
      "approach": [ ... ], "descent_text": [ ... ], "season": [ ... ], "hazards": [ ... ],
      "approach_logistics": [ ... ],
      "trailhead": { "name": "...", "lat": 40.1, "lng": -111.2, "coord_url": "https://..." },
      "gain_ft": [ { "value": 4500, "fact": "4,500 ft gain from Aspen Grove TH", "url": "https://..." } ],
      "dist": [ { "miles": 8.2, "kind": "round trip|one way", "fact": "...", "url": "https://..." } ]
    },
    "sources": ["every URL you read a fact on"],
    "doubts": "anything uncertain"
  }
}
```

Leave `trailhead.lat/lng` out unless a page states the coordinate.

## Step 2: writing (one facts file)

You get ONLY `facts/facts-NN.json` and the ctx file. Do not open any web page. Every sentence must come from a
fact in the list; a sentence with no fact behind it is cut. Every number must equal a fact's number.

Write `batch/batch-NN.json`:

```json
{
  "<route id>": {
    "area": "<area>",
    "set": {
      "overview": "...", "approach": "...", "descent_text": "...", "season": "Jun-Sep",
      "hazards": ["...", "..."],
      "approach_logistics": { "trailhead": "...", "trailheadDirection": "..." }
    }
  }
}
```

| key | shape |
|---|---|
| `overview` | 2-4 sentences, 200-700 characters: what the climb is, where it goes, the terrain, the crux and where it is. |
| `approach` | trailhead to where the climbing or summit push starts: trails, junctions, distances in miles. At least 150 characters. Ends where the route begins; the summit push belongs in overview. |
| `descent_text` | top to trailhead. At least 100 characters. |
| `season` | a WINDOW only: `Jun-Sep`, `May-Oct`, `Mar-Jun`. Three-letter months and a hyphen, nothing else. |
| `hazards` | 2-5 short phrases, each specific: "Loose rock in the upper gully", "Lightning on the open ridge after midday". |
| `approach_logistics.trailhead` | the trailhead's name, and the road it is on if short: "Aspen Grove Trailhead (Alpine Loop Road)". |
| `approach_logistics.trailheadDirection` | how to DRIVE there, from a town or highway, ending AT the trailhead: roads, turns, distances, road surface, parking, fee. Never the walk. |

Voice: a direct guidebook. Short sentences, numbers first, the climber's next decision first. Imperial units
(miles, feet). Sentence case. No emoji, no ALL CAPS.

Never:
- name a source, website, book, author or agency as a source ("per the Forest Service", "according to",
  "reportedly");
- write testimony ("parties report", "most hikers say", "one group took");
- use first person, or pipeline words ("verify", "TBD", "data", "source");
- use opinion words (classic, stunning, beautiful, best, popular) unless two facts from different pages say it;
- invent a distance, a time, a junction or a hazard.

Leave out a key you have no facts for. A short accurate page is better than a full invented one.
