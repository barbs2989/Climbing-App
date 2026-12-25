# Settle a contradiction between a route's text and its stored figure

Each item is a climbing route where the text (`text`, column `col`) states one figure for the whole route and
the app's stat tile stores another (`stored`). `kind` is which figure (`pitches`, `gain` in feet, `total` =
car-to-car hours). A first reader's note is in `triage`. Both show on the same route page, so one is wrong, or
they measure different things and the reader mis-read. This is an accuracy question: RESEARCH it, never guess.

## Research
- Find the route's real published page(s). Web-search "<route name> <area> <state> mountainproject" and read the
  FULL page: `curl -sL -A "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36" <url>`
  reads Mountain Project route pages (the header line gives "Type: Trad, 600 ft, 5 pitches"; the description
  often gives its own count). Look for a second independent full page where one exists (a guidebook page, a
  land-agency page, summitpost, a trip report, thecrag, a club page). Search snippets alone do not count.
- Make sure the page is THIS route (same name, same crag/peak, same grade), not a namesake.

## Decide, per item
  { "i": <i>, "id": "<id>", "action": "set_stored" | "fix_text" | "both_ok" | "unresolved",
    "correct": <the correct figure, number or "N-M">,
    "set": { "pitches": <int> }            // only for set_stored (or "gain_ft": <int>)
    "new_text": "<the full text of the column after your edit>",   // only for fix_text
    "evidence": "<one or two sentences: what each source says>",
    "sources": ["url", ...] }
- "set_stored": the text is right and the stored figure is wrong (two sources, or one full page that clearly
  matches the text). Give `set`.
- "fix_text": the stored figure is right and the text is wrong. `new_text` is the WHOLE column text with the
  smallest possible edit: change the number word, or delete the clause that states the wrong figure. Change
  nothing else, add no new facts, name no source.
- "both_ok": on reading the full text and the sources, the two do not actually conflict (the text counts a
  part, a variation, linked pitches, a different start). No change.
- "unresolved": no full page could be read, or sources split evenly. No change; say what you found.
- When sources themselves disagree on a pitch count (a route done in 4 or 5), prefer the count that the
  majority of full pages and the route's own breakdown rows (`stored.breakdown_rows`) support; if the stored
  count is one of the published counts, choose "both_ok" or a "fix_text" that states the range.
- Never touch a database or the repository. Scratch files only under the scratch folder you are given.

Write the output file with the Write tool as a valid JSON array, same order, every i present; re-read it once
to confirm it parses. Final message: counts per action, nothing else.
