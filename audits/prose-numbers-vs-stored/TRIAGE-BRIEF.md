# Triage: does a number in a route's text contradict the route's stored figure?

Each item in your input file is one climbing route's text passage (`text`, from column `col`) plus the figure
the app stores and prints in the route's stat tiles (`stored`), and the number a pattern picked out of the text
(`said`). `kind` says which figure: `pitches` (the route's pitch count), `gain` (elevation gain in feet of the
whole route), `total` (`timing.totalHrs`, the car-to-car time in hours).

Most hits are NOT contradictions: the text is giving a figure for a PART of the route ("three pitches of WI3
follow", "1,000 ft of gain to the saddle", "2 hours to the base", "5-6 hours round trip from camp"), for a
variation, for a different start point, for a round trip or loop where the stored figure is one way, or it is
counting something else. Those are fine.

A CONTRADICTION is only when the text states the figure for the SAME thing the stored value measures: the whole
route's number of pitches, the whole route's elevation gain (trailhead to top), the whole car-to-car time, and
the two differ (pitches: any difference not explained by "can be linked / done in N-M pitches"; gain: more than
about 15 percent; time: stored outside the stated range by more than a quarter).

For every item give one verdict. Write a JSON array, same order, every `i` present:
  { "i": <i>, "id": "<id>", "verdict": "part" | "contradiction" | "unclear", "why": "<at most 15 words>" }
- "part": the text's figure is for a part, variation, other start, or other thing. Use this whenever in doubt
  between part and unclear and the sentence names a section or sub-goal.
- "contradiction": same thing, different number.
- "unclear": you truly cannot tell from the passage.

Read only the input file. Do not research online, do not touch any database or repository. Write the output
with the Write tool as valid JSON, re-read it once to confirm it parses and has every i. Final message: counts
per verdict, nothing else.
