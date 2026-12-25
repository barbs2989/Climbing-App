# Move pitch-by-pitch lists out of route descriptions

Each item in your input file is one climbing route's description text that contains a pitch-by-pitch list
("P1: ...", "Pitch 2 (5.9) ..."). The pitch list belongs in a separate route-breakdown table, not in the
description. For every item, split the text in two. You are SORTING existing words, never writing new ones.

Output: a JSON array, one object per input item, same order:

  { "i": <the item's i>, "keep": "<description without the pitch list>", "rows": [ ... ] }

## keep
- The text that is NOT part of the pitch list: the intro, what the route is like, where it starts, the descent,
  season, rack, warnings, quality remarks about the route as a whole.
- Use the ORIGINAL words in their original order. You may only delete. Do not rephrase, add, or reorder.
  You may fix capitalisation at the start of a sentence and end punctuation.
- Drop lead-ins that only announce the list ("Seven pitches:", "Pitch by pitch:", "The pitches are as follows").
- A sentence sitting inside the list that is not about that pitch's climbing (e.g. "Wet until late June.",
  "Descend by rappel from the top.") goes in keep, after the intro, in original order.
- Sentences after the last pitch that describe the finish of that pitch stay with the pitch (rows); sentences
  about descent, walk-off, rappels off the route, or the route overall go in keep.
- If nothing is left, "keep" is "".

## rows
- Only when the item has "needRows": true. Otherwise give "rows": [].
- One object per pitch, in order: { "pitch": "1", "grade": "5.9", "lengthFt": 130, "notes": "..." }
- "pitch": the number as a string. Linked pitches written together ("P4-5", "Pitches 2 and 3") are ONE row
  with pitch "4-5" / "2-3".
- "grade": only if the text states a grade for that pitch, exactly as written (keep "R", "PG13", "+", "A1").
  Otherwise omit the key.
- "lengthFt" or "lengthM": only if the text states that pitch's length. A number. "130-170 ft" -> omit and leave
  the range in notes. Use the unit the text uses. Otherwise omit.
- "notes": the pitch's description, in the ORIGINAL words and order, minus the "P1:" marker and minus the grade
  and length you lifted into their own keys. Capitalise the first letter, end with a full stop. If the text
  says nothing beyond grade/length, omit "notes".
- Never invent a pitch, a grade, a length or a word. If the text lists P1, P2 and P4, give three rows.

## How to work
Read the input file, write the output file with the Write tool as valid JSON (double quotes escaped), then
re-read your output once and check: same number of objects as the input, every "i" present, "keep" holds no
"P1:" / "Pitch 2:" list entries. Your final message: just the count written and any item you were unsure of.
