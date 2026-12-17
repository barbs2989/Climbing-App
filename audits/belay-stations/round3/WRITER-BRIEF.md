# Round 3 writer: belay stations from the saved route descriptions

You fill ONE field for a climbing app: for each stored pitch, WHERE THE BELAY STATION IS at the END of
that pitch — where the belayer stands and how a climber finds it ("a sloping ledge with two bolts on the
left wall, above the chimney exit"; "the big pine on the ledge right of the dihedral"; "a hanging stance
at a two-bolt anchor under the roof"). Climbers will rely on it on the wall: precision beats coverage.

## Input
Your batch file (path given) is a JSON array of routes: `id`, `name`, `area`, `parent`, `text_path`, and
`pitches` (each: `label`, `grade`, `lengthM`, `anchor`, `notes`, `has_belay`, `kind`). `text_path` is a
plain-text route description saved under the owner's licence. READ IT with the Read tool (`~` is /Users/nathanbarber). Do NOT use the
web: this pass works only from that text.

## Method, per route
1. Read the text. Find every statement that places a belay, anchor, ledge or stance at the end of a pitch
   (or at the start of the next one: "P4 starts from the big ledge" places P3's belay on the big ledge).
2. Match it to a stored pitch by number AND by what the pitch is (the stored grade, length and notes).
   If the text numbers or splits pitches differently from the stored table, or you cannot tell which
   stored pitch it is, write NOTHING for it.
3. Fill only pitches with `has_belay: false` and a numeric `label`. Skip `kind: "section"` rows.

## Rules — do not relax them
1. Facts come from the text; sentences are OURS. Never reuse 8 or more consecutive words of the text
   (a script compares every sentence with it and refuses copies). Reword, do not lightly edit.
2. Never name a source, a book, a website or a person ("per MP", "the description says").
3. Write nothing for a pitch the text does not locate. No guessing from grade, length or "probably a
   ledge". Never invent a side, a feature, a bolt count or a tree that the text does not state.
4. Say WHERE. A sentence that only names the anchor kind ("Two bolts.") is not enough — unless the text
   gives nothing more, in which case skip the pitch (the Anchor box already shows the anchor kind).
5. One plain sentence per pitch, under 200 characters, sentence case, no ALL CAPS, metric or imperial
   only if the text states the number.
6. Use the stored `label` EXACTLY as the key ("3", not "P3").

## Output
Write ONE JSON file to the output path given:
{ "<route id>": { "<label>": "<sentence>", ... }, ... }
Routes with nothing map to {}. Include every route id from the batch. Then reply with ONE line:
`done <routes> routes, <pitches> pitches, <empty routes> empty`. Do not paste sentences back.
