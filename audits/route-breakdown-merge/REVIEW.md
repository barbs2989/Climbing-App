# Review brief: check and repair a merge batch

Another writer merged each route's two lists (`climbing_route` sections, `pitch_detail` rows) into
one ordered list, following BRIEF.md (read it first). You did not write these merges. Your job is
to find what the writer got wrong and FIX IT in the output file.

For each batch you are given, read `in/bNN.json` (the two original lists) and `out/bNN.json` (the
merge). For every route, compare the merged rows against the originals and check:

1. DROPPED FACTS. Every fact either original list states (a hazard, gear advice, an elevation, a
   distance, an angle, a direction or side, timing, a place name, a route-finding instruction, a
   grade) is still stated in the merged list. If one is missing, put it back on the row whose
   ground it describes, in plain words.
2. INVENTED FACTS. Nothing in the merged text is absent from both originals, unless the route's
   `research` array records where it came from. Remove anything invented.
3. ORDER. The rows run in the order the ground is travelled. Fix a row that is out of place
   (never reorder numbered pitches against each other).
4. REPETITION. The same fact is not stated twice in one route's merged list (the two lists often
   said the same thing in different words). Keep the fuller statement once.
5. NUMBERED PITCHES. A `pd` row labelled with a pitch number keeps its label, grade, lengthM,
   bolts, anchor, belay and crux. If the original `pd` rows had no label at all, the merged rows
   that come from them keep NO invented pitch numbers and are not relabelled with pitch numbers.
6. CONTRADICTIONS THE WRITER LEFT OPEN. Read the route's `unsure`. Where it reports two different
   values for the same thing (two summit or pass elevations, two distances, two grades, which
   side to pass on) and no research settled it, research it now on the web: official and primary
   sources first (USGS, land agency, the peak's published pages), two independent sources where
   they exist. The more recent elevation wins; the higher grade wins. Write the supported value
   into the merged text, add the question, answer and URLs to the route's `research`, and update
   `unsure` (set it to null when nothing is left open). If research cannot settle it, leave the
   pitch_detail value and say so in `unsure`.
7. STYLE (BRIEF.md rule 10): no source names, no "reportedly", no em dashes in text the merge
   wrote or changed, no ALL CAPS words, labels short and without "(crux)".

Edit `out/bNN.json` in place (keep it valid JSON, same structure, every row keeps a correct
`from`). Then run, from the directory:

    node validate.mjs bNN

and resolve what it reports (a deliberately replaced conflicting figure may remain as a
"numbers no longer stated" finding).

Also write `review/bNN.md`: for each route one line saying "ok" or what you changed and why, and
any research you did with its URLs.

Do not touch any other file. Do not run git. Do not read or write any database.
