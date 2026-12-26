# Brief: fill missing pitch-by-pitch and rappel detail (owner note, 2026-11-26)

Owner's ask: "Audit where the route says x number of pitches, and the route breakdown doesn't show all the
info for every pitch and fill in the gap. Same for rappels."

You turn saved route descriptions into ONE batch JSON that `npm run enrich:apply -- --from <file>` applies.
You do NOT touch the database, run the apply, or edit any other file. No web research is needed: the source
text is already on disk (the owner holds a licence to it). Read nothing else on the web.

## Inputs
`<CTX_DIR>/<route_id>.json` for each route in your list:
```
{ "row": { id, name, area_id, discipline, grade, pitches, length_m, pitch_detail, rappel_detail, rappels, descent_text },
  "source_url": "https://www.mountainproject.com/route/<n>",
  "source_text_path": "/abs/path.txt" }
```
Read the row, then the source text file (Description / Protection / Location sections).

## Output: write `<OUT_FILE>` (absolute path), then Read it back to confirm it landed
```json
{
  "<route_id>": {
    "area": "<row.area_id>",
    "pitch_detail": [ { "pitch": "1", "grade": "5.8", "lengthM": 35, "bolts": 9, "anchor": "2 bolts", "crux": true,
                        "notes": "1-4 sentences in our own words" } ],
    "replace_pitch_detail": true,
    "rappel_detail": [ { "n": 1, "lengthM": 30, "anchor": "2 bolts with chains", "station": "...", "notes": "..." } ],
    "review": { "confidence": "high|medium|low",
                "sources": ["<source_url>"],
                "source_texts": { "<source_url>": "<source_text_path>" },
                "changed": "what you wrote; what you left out and why",
                "pitch_count_found": 5,
                "other_findings": "stored count/grade/descent that the text contradicts — report only" } },
  "skip_reasons": { "<route_id>": "why" }
}
```

## Rules
- Write a route ONLY when the text describes the pitches one by one (P1, P2..., "pitch 1", "first pitch"...).
  A description that only says "4 pitches of great crack climbing" is a skip ("no per-pitch text").
- Make sure the text is about THIS route (name, grade ballpark, pitch count). Doubt -> skip.
- `pitch` is a string label "1", "2"... ("1-2" when the text treats two pitches as one linked lead).
  Write one entry per pitch the text describes, in order. If it describes fewer than the stored count,
  write what it describes (no padding, no invented pitch) and say so in `changed`.
- `grade` a short token ("5.10a", "C2", "WI4", "4th class"); omit when the text gives no grade for that pitch.
  NEVER copy the route's overall grade onto a pitch the text does not grade.
  `lengthM` (feet -> metres, rounded), `bolts`, `anchor`, `crux`: ONLY when the text states it. `crux: true` only
  where the text names that pitch as the crux (or gives it the route's top grade outright), never inferred.
- A stated range ("35-40 m", "5.7 or 5.8") goes in the notes, never as a single number: no midpoints, no "estimated"
  lengths. Never split a lead the text describes as one to reach the stored count. A route the text describes as
  unfinished (a pitch not yet climbed or freed) is a skip.
- Every entry has non-empty `notes`: what the climbing is, where it goes, crux and protection, where the belay is.
- If the row ALREADY has pitch_detail: keep every existing `pitch` label and EVERY stored grade, length, bolt count
  and anchor exactly as stored, even where the text disagrees (stored values may come from a guidebook; report the
  disagreement in other_findings instead), improve thin notes, add the missing pitches, set `"replace_pitch_detail": true`. If the stored
  table is already as good as the text allows, omit `pitch_detail` for that route.
- `rappel_detail` ONLY when the text lists the rappels station by station, in order, top to bottom. "Rap the
  route with two ropes" or "3 raps with a 70" is not a station list: write no table (say so in `changed`).
  Do not write one when the row already has rappel_detail.
- OUR OWN WORDS. Facts may come from the text; sentences may not. Never reuse a run of 5+ consecutive words
  from it; restructure, do not trim. The apply step refuses any string sharing 8 words with the text.
- Nothing in the notes names a source, a website, a guidebook, an author, "the description", "according to",
  "first ascensionists say". No first person, no "we", no ALL-CAPS words, no emoji, no URLs.
- Nothing invented: no guessed grades, lengths, bolt counts or anchors. Hedge what the text hedges.
- First-ascent history and opinions about quality are left out; write for a climber at the belay.

## Before you reply: the copy check (required)
From /Users/nathanbarber/dev/Climbing-App/.claude/worktrees/pitchgap3-tail run
`npm run -s audit:copied-prose -- <OUT_FILE>` and rewrite every flagged string (restructure; do not just swap
one word) until it reports 0 strings. The first two batches failed this on 94 strings: write fresh sentences
from the facts, do not paraphrase the source sentence by sentence. This is the ONLY npm script you may run.

Reply with: the file path, one line per route (pitches written, rappels written, confidence), and the skips.

---

# Addendum: fill every section the text answers, in the same pass (owner note, 2026-12-26)

Owner's ask: "Fill out the missing trip profile section on routes, rappels, and climbing route sections at once ...
add all at once per route." So while you have a route's text open, also fill the two descent fields below, when the
row's own value is blank (null or empty) and the text answers it. These go under `"set"` on the route's entry:

```json
"set": { "rappels": "...", "descent_text": "..." }
```

- `set.rappels` (only when `row.rappels` is blank): ONE short line, at most 240 characters, plain prose, saying how
  many rappels and from where, from the text only. Every number in the line must appear in the text. ONE ROPE ONLY:
  never the words "two ropes", "double rope", "2 ropes", "two 60s", and never a drop longer than 35 m / 115 ft.
  If the text says the descent needs two ropes (or a drop over 35 m), write exactly this sentence and nothing else:
  "A single rope does not reach the stations on this descent, and no single-rope stations are recorded."
  If the text says you walk off or downclimb with no rappel, write a line starting "None." and then how you get down
  ("None. Walk off the back of the formation to the east."); such a line must not contain a number followed by "rap"
  or "rappels". If the text does not say how you get down, write no `rappels`.
- `set.descent_text` (only when `row.descent_text` is blank): 1 to 3 sentences, our own words, on how you get from the
  top back to the base: the walk-off or gully, which way, the rappel line. Same one-rope rule: do not mention two ropes;
  if the descent needs them, leave descent_text out. No pitch-by-pitch list here. Leave it out if the text is silent.
- A route with nothing for `pitch_detail` (a skip under the rules above) may still get `set` if the text is clearly
  about this route and describes the descent; then the entry carries only `area`, `set` and `review`.
- A rappel table (`rappel_detail`): additionally, write none when the rappel is optional or any drop is over 35 m; when a
  drop is 31 to 35 m, the notes of that station say a 70 m rope is needed. A group of pitches the text describes
  together is ONE entry ("4-6"), never split. Joke grades are dropped.
- Alpine, mountaineering and scrambling rows only: if the text states an approach distance, elevation gain, a time, or
  the height of a named point (base, camp, col, summit), list them word for word as facts in
  `review.approach_figures` (an array of short strings). These are reported only, not written.

Write your batch file where your task says (a `drafts/` folder), never into `batches/`.
