# Settle a trip time that two places on a route page give differently

Each item in your input file is one climbing or mountaineering route. Its page gives a time for the same stretch
in two places and they differ (`conflict` says which, in words). This is an accuracy question: RESEARCH it online,
never guess and never settle it from our own data alone.

What the item holds:
- `shown`: hours Full trip time and TRIP PROFILE print now (`approach` car to the base, or car to the summit on a
  walk-up; `climb`; `descent` summit to car; `total`). `shownFrom` says "stored" (the route's own `timing`) or
  "modelled" (estimated from the stored distance, gain and pitch count for an average party, with rests).
- `timing`: the stored PUBLISHED TIMES, hours for a fit party in good conditions: `approachTimeHrs` (car to the
  base of the climb; on a multi-day trip, car to camp), `summitTimeHrs` (base or camp to the summit),
  `descentTimeHrs` (summit to the car; on a multi-day trip that stores a summit DAY, camp to the car),
  `totalHrs` (the whole trip's moving time, all days added).
- `plan`: the day-by-day trip plan with each day's hours. `waysIn`: each way in with its own hours to the base.
- `figures`: stored distance (`dist_km`; may be one way or the round trip), `gain_ft`, `loss_ft`, `pitches`.
- `texts`: the page's own sentences that state times.

## Research
- Find real published pages for THIS route (same peak, same line, same grade; beware namesakes): the land
  agency page, a guidebook or club route page (Mountaineers, Mazamas, WTA, SummitPost, Mountain Project,
  Peakbagger, CascadeClimbers, AAC), and timed trip reports. Read the FULL page, not a search snippet:
  `curl -sL -m 40 -A "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36" <url>`
  (pipe through `sed 's/<[^>]*>/ /g'` and grep for hour / hr / time). If a site refuses, use another source; never
  work around a bot check.
- You want the time for the stretch in conflict: car to base, base to summit, summit to car, or car to car.
  A published route figure wins. Without one, use timed trip reports: at least two that agree within about a
  third (three is better). Note the party's style (day trip or overnight).
- Two independent sources where they exist. If you find only one, say so.

## Decide
Write one object per item, same order, every `i` present:
  { "i": <i>, "id": "<id>",
    "verdict": "stored_wrong" | "text_wrong" | "figures_wrong" | "both_ok" | "unresolved",
    "correct": "<the time you found for the stretch, e.g. 'descent 4-5 hr summit to car'>",
    "set_timing": { "approachTimeHrs": 2.5, ... },      // optional: only the keys to change; null clears a key
    "set_plan_hours": [ { "day": 1, "hours": 9 } ],     // optional: day is 1-based
    "set_way_in_hours": [ { "name": "<way in name exactly>", "hours": "2-3" } ],   // optional
    "set_figures": { "gain_ft": 4600 },                 // optional: gain_ft, loss_ft only, and only if a source states it
    "text_edits": [ { "col": "<column>", "find": "<exact run of words now in that column>", "replace": "<the same run with the smallest change>" } ],
    "evidence": "<one to three sentences: what each source says, with its numbers>",
    "sources": ["url", ...] }
- "stored_wrong": the stored `timing` (or a plan day's hours, or a way in's hours) is wrong; give the `set_...`.
  Use the middle of a published range, rounded to a quarter hour. Keep the legs and the total consistent:
  if you change a leg and a total is stored, change the total too (approach + summit + descent, plus stops if
  the sources count them).
- "text_wrong": the sentence is wrong and the printed figure is right. `find` must be copied exactly from the
  text (a short run that occurs once); `replace` changes only the number words, or drops the clause. Our own
  words only: never paste a source's sentence, add no new facts, name no source, no person, no website.
- "figures_wrong": the printed time is MODELLED and is off because a stored distance or gain is wrong, or because
  no published time is stored. Prefer giving `set_timing` with the published times you found (that makes every
  section print them). Give `set_figures` only when a source states the gain or loss outright.
- "both_ok": on a full reading the two do not time the same stretch (a part, another start, a variation, a
  record, a summit day against a whole trip), or the sources support both within a third. No change.
- "unresolved": no full page could be read or the sources split. No change; say what you found.
- You may combine `set_timing` with `text_edits` when both need it.
- Never touch a database or the repository. Scratch files only under the scratch folder you are given.

Write the output file with the Write tool as valid JSON, re-read it once to confirm it parses and has every `i`.
Final message: counts per verdict, nothing else.
