# Triage: does a trip time written on a route page disagree with the time the page prints elsewhere?

Each item in your input file is one climbing route. The route page prints trip times in several places:
- `shown`: what TRIP PROFILE and Full trip time print, in hours, at the app's default settings.
  `approach` = car to the base (on a walk-up or scramble: car to the summit), `climb` = the climbing,
  `descent` = summit back to the car, `total` = the whole trip, `up` = car to summit. 0 means that tile is blank.
  `shownFrom` says where each came from: "stored" (the route's own `timing`, a published figure) or "modelled"
  (worked out from distance, gain and pitches, so it is only an estimate). `wholeDay: true` means the route
  stores ONE car-to-car time and no legs.
- `timing`: the stored hours (approachTimeHrs, summitTimeHrs, descentTimeHrs, totalHrs). On a multi-day route
  `summitTimeHrs` may be the summit day from camp, and approach/descent the walks to and from camp.
- `plan`: the trip plan, day by day, with each day's own hours.
- `waysIn`: each way in's own hours (car to the base).
- `mentions`: sentences a pattern picked out, with the time it read (`said`), the stretch it guessed (`kind`)
  and the printed figure it compared with (`against`). `structured` lists disagreements between the plan's
  hours or a way in's hours and the printed figure.
- `texts`: the full text of the columns the mentions came from.

Most hits are NOT disagreements. The sentence gives a time for a PART of the stretch (trail to the lake, one
section of the approach, the summit day of a three-day trip, the climb from camp), for another start, another
route, a variation, a fast party's record, a first ascent, or the pattern misread a word. A plan's day hours can
differ from a modelled total when the plan includes stops in camp. Those are fine.

A DISAGREEMENT is when two places on the page give a time for the SAME stretch of the SAME outing and a climber
reading both would not know which to believe: for example the text says "about 11 hours car to car" and Full
trip time prints 6.4; the approach text says "allow 1 to 1.5 hours to the base" and the Approach tile prints
4.5; the way in says 4-5 hours and the stored approach is 12; the plan's single day is 8 hours and the total
prints 14. Use a rough bar: the printed figure is outside the stated range by more than about a third, and by
at least 45 minutes.

For every item write one object, same order, every `i` present:
  { "i": <i>, "id": "<id>", "verdict": "fine" | "disagree" | "unclear",
    "stretch": "approach" | "climb" | "descent" | "total" | "summit day" | "days",   // for disagree/unclear
    "printed": "<the printed figure and whether stored or modelled, e.g. 'approach 4.5 hr modelled'>",
    "written": "<what the text / plan / way in says, with its column, e.g. 'approach text: 1 to 1.5 hr to the base'>",
    "why": "<at most 25 words>" }
- A route can have more than one disagreement: give the most important one and name the others in `why`.
- "fine" whenever the written time is plainly for a part, another start, a variation or a record.
- "unclear" only when you truly cannot tell which stretch the sentence times.

Read only the input file. Do not research online, do not touch any database or repository. Write the output
with the Write tool as valid JSON, re-read it once to confirm it parses and has every i. Final message: counts
per verdict, nothing else.
