# Pitch lists out of the BETA text (20 Washington routes)

Each item in your input file is one climbing route: its `beta` text (which holds a pitch-by-pitch list, "P1: ...
P2: ..."), and its `pitch_detail` (the route breakdown table, one row per pitch, which is where a pitch list
belongs). Standing rule: a pitch-by-pitch list lives in the breakdown, never in prose. For each route produce:

  { "i": <i>, "id": "<id>",
    "keep": "<beta without the pitch list>",
    "pitch_detail": <the full revised array, or null if no row needs to change>,
    "changes": [ { "pitch": "3", "what": "<what you changed in the row>", "why": "<beta said X, row lacked it | row contradicted beta, sources say X>", "sources": ["url", ...] } ],
    "unresolved": [ "<a contradiction you could not settle, in one line>" ] }

## keep (the beta text)
- ONLY DELETE. Use the original words in their original order; never rephrase or add. You may fix a capital
  at the start of a sentence and end punctuation.
- Remove every per-pitch entry and any lead-in that only announces the list.
- Keep sentences that are about the climb as a whole and are NOT covered pitch by pitch: how the line relates to
  a neighbouring route, a variation that is not in the table, a general route-finding or crux remark.
- Sentences about the approach or the descent stay in keep as they are; you only delete the pitch list.
- If nothing is left, "keep" is "".

## pitch_detail (the table)
Compare each pitch entry in the beta with its row.
1. The beta states a FACT the row lacks (a grade, a length, a named feature, a gear size, a belay spot, a
   variation): add it to that row. A length goes in `lengthM` (metres, rounded; feet x 0.3048) only if the row
   has none or null; a grade goes in `grade` only if the row has none; anything else is ONE short sentence added
   to `notes`, written in YOUR OWN fresh words (do not copy the beta's sentence), plain present tense.
2. The beta and the row CONTRADICT each other (different grade, different feature, different pitch order, a
   different number of pitches): this is an accuracy question and must be researched, not guessed. Read the
   route's real published pages. `curl -sL -A "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36" <url>`
   reads Mountain Project route pages (find the page with a web search for "<route name> <peak> mountainproject");
   also look for a second independent page (Steph Abegg, a trip report, a club page, cascadeclimbers). Read the
   FULL page, not a search snippet. Then:
   - sources back the beta: correct the row (grade / length / notes rewritten in your own words);
   - sources back the row: leave the row;
   - grades differ between sources: keep the HIGHER grade;
   - you cannot find a full page that settles it: leave the row as it is and list it under "unresolved".
3. A row whose notes are generic filler with no real feature ("Continued crack and face climbing") while the
   beta describes that pitch concretely: treat as a contradiction (research, step 2), since the row may be invented.
4. Never delete a row or an existing key, never rename keys, keep each row's `pitch` label exactly as it is,
   keep rows in order. Do not add a row unless published sources clearly show a pitch the table lacks.
5. Every word you write must be your own: facts may come from a source, sentences may not. Never name a source,
   website, guidebook or person in the text. No emoji. One rope only if you mention a rappel.

If a route needs no table change, "pitch_detail" is null and "changes" is [].

## How to work
Read your input file, work route by route, and write the output file with the Write tool as a valid JSON array
(same order, every i present). Re-read it once to check it parses. Final message: for each route one line:
id, how many rows changed, anything unresolved. Nothing else. Do not touch any database or the repository.
