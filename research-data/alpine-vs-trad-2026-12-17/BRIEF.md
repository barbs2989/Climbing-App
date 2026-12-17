# Brief for an alpine-vs-trad research agent

You classify climbing routes in a climbing app as **alpine**, **trad**, **sport**, or **toprope**, area by area.
Read-only research: web search + fetching pages. Do NOT touch the database or any repo file other than your output file.

## The rule (owner's, already settled — apply it, don't reargue it)
- Trad is a protection style; alpine is a setting. "Trad" in our app means **a crag day**: the base is a short approach from
  the road (about an hour or less on foot, ~2-3 miles) and the party comes back to the base (walk-off, lower-off or rappels
  to the pack), however tall the wall. Valley/canyon walls (Yosemite Valley, Squamish, Index, Eldorado, Black Canyon, Zion),
  desert towers, and **roadside formations high on a mountain** are TRAD. A commitment grade (III+), route length, or
  elevation alone never makes a route alpine.
- **Alpine** = a mountain day, shown by at least one of: (a) the line tops out on/near the summit or ridge crest of a mountain,
  peak or alpine spire (not a valley-wall rim); (b) getting there/back needs mountain travel — glacier, snow, crampons/axe, a
  high camp or bivy, or a long backcountry approach (multi-hour, roughly more than an hour or two, or over a pass/off trail);
  (c) a face on a high peak or alpine cirque reached by backcountry travel where weather/objective hazards rule the day.
- **sport** only if the route is bolted-protected per a source (bolts, quickdraws); **toprope** only if the source says it is only
  climbed on top rope. Otherwise a short single-pitch crag route with gear is trad.
- A route's own character decides, but the AREA's character (a roadside crag vs a backcountry mountain face) usually decides all
  its routes; give exceptions per route (e.g. a 1-pitch bolted route in an alpine zone).
- Our current label may be wrong in EITHER direction. The importer tagged many crag routes "alpine" (a Mountain Project type
  checkbox) and left many mountain routes "trad". Judge fresh; do not defer to the current label.
- Facts must come from pages you actually open (guidebook pages, Mountain Project / theCrag / SummitPost / agency pages, club
  trip reports). Prefer two independent sources for the approach time/length. Record approach time and whether it tops out on a
  summit. If you cannot find enough, say verdict "unsure" with low confidence — never guess. Write nothing copied; reasons are
  your own words, one sentence.

## Input / output
Input file: a JSON array of areas, each with `area_id, area, path (area < parent < ... ), elevation_ft, approach_min, why, routes[]`
(route: id, name, disc = current primary, list, grade, pitches, length_m, approach text, descent text; a 0 pitch count means unknown).
Output file (path given in your task): JSON array, one object per input area:
```
{"area_id":"…","area_character":"crag|mountain|mixed","approach":"~35 min trail from X road (or 'unknown')","tops_out_on_summit":true|false|null,
 "confidence":"high|medium|low","routes":[{"id":"…","verdict":"alpine|trad|sport|toprope|unsure","reason":"one sentence in your own words"}],
 "sources":["url","url"]}
```
Every input route id must appear exactly once. Verdict `unsure` leaves the label as it is. Write the file as you finish (after every
2-3 areas, overwrite with the cumulative array) so partial work survives. Return a 3-line summary: areas done, counts per verdict, any area skipped and why.
