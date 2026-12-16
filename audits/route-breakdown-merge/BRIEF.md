# Merge brief: CLIMBING ROUTE into ROUTE BREAKDOWN

A climbing app's route page shows two sections that describe the same ground twice:
CLIMBING ROUTE (`climbing_route`, a few coarse sections) and ROUTE BREAKDOWN (`pitch_detail`,
legs and pitches in order). The owner wants ONE section. For each route in your input file,
write ONE ordered list that holds everything both lists say, once.

## Input

A JSON array of routes. Each has `climbing_route` (entries numbered `cr`: label, class, notes,
sometimes crux) and `pitch_detail` (entries numbered `pd`: pitch = the label, grade = a grade or
a terrain phrase, notes, sometimes lengthM, bolts, anchor, belay, crux), plus `approach` and
`descent_text` for context only (do not copy them in).

## Output

Write a JSON array to the output path you were given (absolute path; read it back to confirm it
parses). One object per route, same order as the input:

```json
{ "id": "...",
  "merged": [
    { "pitch": "label", "grade": "grade or terrain, may be empty string", "notes": "text",
      "lengthM": 30, "bolts": 0, "anchor": "", "belay": "", "crux": true,
      "from": { "pd": [1], "cr": [2] } }
  ],
  "research": [ { "question": "...", "answer": "...", "sources": ["https://..."] } ],
  "unsure": null }
```

## Rules

1. ORDER is the order the ground is travelled, from the first leg to the summit (and any descent
   rows the breakdown already ends with). Use the elevations, place names and the approach text
   to place each section. The two lists usually overlap: `climbing_route` often covers only the
   upper part of the climb, in fewer and longer sections.
2. EVERY `pd` number and EVERY `cr` number must appear in the `from` of at least one merged row.
   Nothing is left out.
3. When a `cr` section and a `pd` row describe the same ground, they become ONE row: `from` names
   both. When one `cr` section spans several `pd` rows, put each of its facts on the row whose
   ground it describes (the section's number goes in `from.cr` of every row that received
   something). When several `cr` sections subdivide one `pd` row, you may replace that row with
   the finer sections (each names the `pd` row in `from.pd`), carrying the row's facts into them.
   When a `cr` section covers ground no `pd` row covers, it becomes its own row with
   `from.pd: []`, placed where it belongs in the order.
4. NUMBERED ROPED PITCHES STAY AS THEY ARE. A `pd` row whose label is a pitch number ("1", "P3",
   "4-5", "Pitch 2") keeps its label, grade, lengthM, bolts, anchor, belay and crux exactly, and
   stays one row. Only its notes may gain text. Never renumber, split or join numbered pitches.
5. Copy `lengthM`, `bolts`, `anchor`, `belay`, `crux` from the `pd` row onto the merged row
   unchanged (omit a key the row did not have). A `cr` section marked crux makes its row
   `crux: true`.
6. LABEL (`pitch`) of an unnumbered row: pick the clearer of the two labels, or join them
   briefly ("Cliff band bypass, 5,400-6,100 ft"). Short: a name, not a sentence. No "(crux)" in
   a label: use `crux: true`.
7. `grade`: the row's class, grade or terrain in a few words ("Class 3", "Snow to 35°",
   "Glacier, crevassed", "5.6"). If the two lists give the same ground different values, keep
   the more specific one when they are compatible ("Class 3" vs "Class 3-4 / steep snow" ->
   the second). If they truly conflict, see rule 9.
8. NOTES: one piece of plain prose per row that carries EVERY fact both sources state about that
   ground, each fact once. Keep the existing wording where you can; rejoin sentences, do not
   paraphrase for its own sake. Do not add any fact, number, hazard or advice that is in neither
   list (unless researched under rule 9). Do not drop gear advice, hazards, elevations,
   distances, angles, timing or direction words. A row that received nothing from the other
   list keeps its notes exactly.
9. RESEARCH WHEN UNSURE. If the two lists contradict each other on a fact (an elevation, a
   grade, a direction, which side to pass on, a pitch count), or you cannot tell where a section
   sits in the order, search the web and settle it. Prefer primary sources (land agency, USGS,
   guidebook publishers, the peak's own published pages); two independent sources where they
   exist. Record each question, the answer and the URLs in `research`. If sources disagree: the
   more recent elevation wins, the higher grade wins. If research does not settle it, keep both
   statements side by side in plain words ("reported as X by some parties, Y by others" is NOT
   allowed; instead keep the pitch_detail value and say what is unresolved in `unsure`).
   Small differences that are not contradictions (7,800 ft vs "about 7,841 ft") need no
   research: keep the more precise figure.
10. STYLE of anything you write: plain sentences in the app's own voice, written to a climber.
    No source names, no websites, no authors, no "reportedly", no "according to", no ALL CAPS
    words, no emoji, no em dashes. Never copy sentences from a web page: facts only, in your own
    words.
11. `unsure`: null, or one or two sentences on anything about this route's merge you could not
    settle or that looks wrong in the data (for a human to read).

Work through every route in the file. Do not skip a route because it is long.
