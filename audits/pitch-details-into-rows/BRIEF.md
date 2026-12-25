# Check that no pitch detail was lost: removed description text vs the pitch rows

Each item in your input file is one climbing route:

- `removed`: pitch-by-pitch text that was taken OUT of the route's description (fragments joined together, so
  it can read a little choppy).
- `rows`: the route's pitch table as it stands now: `pitch`, `grade`, `lengthM` (metres) and `notes` per pitch.

The removed text is no longer shown anywhere. Your job: find every FACT in `removed` that belongs to a
specific pitch and that the matching row does NOT already say, so it can be added to that row. You are
SORTING existing words, never writing new ones.

A fact is already covered when the row says the same thing in other words ("hand crack" vs "handcrack",
"130 ft" vs lengthM 40, "the crux" vs a crux mention). Only report what is really missing: a feature
(roof, chimney, traverse direction), a gear or bolt note, a belay or anchor location, a hazard (loose, runout,
wet), a variation, a grade or a length the row lacks.

Output: a JSON array, one object per input item, same order:

  { "id": "<the item's id>", "add": [ { "pitch": 2, "text": "..." } ], "grade": [ { "pitch": 3, "grade": "5.9" } ],
    "length": [ { "pitch": 1, "ft": 130 } ], "flag": "" }

## add
- `pitch`: the row's `pitch` value exactly as the row has it.
- `text`: the missing detail in the ORIGINAL words of `removed`, in their original order. You may only delete
  words (drop the "P2:" marker, drop what the row already says). Do not rephrase, add or reorder words.
  You may capitalise the first letter and fix the end punctuation. Prefer whole sentences or clauses that read
  on their own; several missing facts for one pitch go in ONE `text`.
- If the row already covers everything, give no entry for that pitch. Most pitches will need nothing.
- A linked entry in `removed` ("P4-5", "pitches 2 and 3") goes on the first of those rows.

## grade / length
- Only when the row's `grade` (or `lengthM`) is null AND `removed` states that pitch's grade (or length).
- `grade` exactly as written. Length: `"ft": 130` or `"m": 40`, in the unit the text uses; a range ("100-130 ft")
  is not a length, put it in `add` instead.
- Never change a grade or length the row already has. If the text and the row DISAGREE (5.8 vs 5.9, 30 m vs
  60 m, a different pitch count, pitches in a different order), write nothing for it and say so in `flag`.

## flag
- A short plain note when something does not line up: the text has more or fewer pitches than the rows, the
  text numbers pitches differently, a grade or length disagrees, or you could not tell which row a detail
  belongs to. Otherwise "".

## How to work
Read the input file, write the output file with the Write tool as valid JSON (double quotes escaped), then
re-read your output once and check: same number of objects as the input, every `id` present, every `text` uses
only words from that item's `removed`. Your final message: just the count written, how many had additions,
and how many you flagged.
