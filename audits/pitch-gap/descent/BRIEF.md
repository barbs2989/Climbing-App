# Brief: the descent lines for routes whose pitch table is already written (owner note, 2026-12-26)

Owner's ask: "Fill out the missing trip profile section on routes, rappels, and climbing route sections at once ...
add all at once per route." These routes had their pitch table written from saved text in an earlier pass. You fill
ONLY the two descent fields, from the same saved text, in our own words. You do NOT touch the database or any other
file, use git, or read anything on the web.

## Inputs
`<CTX_DIR>/<route_id>.json` for each route in your list:
`{ "row": { id, name, area_id, discipline, grade, pitches, rappels, descent_text, ... }, "source_url": "...", "source_text_path": "/abs/path.txt" }`
Read the row, then the source text file.

## Output: write `<OUT_FILE>` (absolute path), then Read it back
```json
{
  "<route_id>": {
    "area": "<row.area_id>",
    "set": { "rappels": "...", "descent_text": "..." },
    "review": { "confidence": "high|medium", "sources": ["<source_url>"],
                "source_texts": { "<source_url>": "<source_text_path>" },
                "changed": "what you wrote and why; what you left out and why" } },
  "skip_reasons": { "<route_id>": "why" }
}
```
A route gets an entry only if at least one of the two fields can be written. Otherwise it goes in skip_reasons.

## Rules
- Make sure the text is about THIS route. Doubt -> skip.
- `set.rappels` (only when `row.rappels` is null or empty): ONE short line, at most 240 characters, plain prose: how
  many rappels and from where, from the text only. Every number in the line must appear in the text.
  ONE ROPE ONLY: never the words "two ropes", "double rope", "2 ropes", "two 60s", and never a drop over 35 m / 115 ft.
  - If the text plainly says the descent needs two ropes, or states a rappel (or a rappelled pitch) over 35 m, and gives
    no single-rope way down, write exactly: "A single rope does not reach the stations on this descent, and no
    single-rope stations are recorded." Never use it when the text also gives single-rope stations for part of the way,
    or says an 80 m rope works (leave the line out then).
  - If the normal way down is on foot (walk-off, downclimb), start the line "None." and then say how you get down
    ("None. Walk off the back of the formation to the east."). Such a line must not contain a number followed by "rap"
    or "rappels". Never write that a rappel is "optional" or "possible".
  - If the text says a single 60 m or 70 m rope gets you down, say so, with the rope length.
  - If the text is unsure whether one rope reaches ("probably", "should", "might"), gives no rope or rappel lengths at
    all (only "rap the route"), or points at another route's rappels without lengths: write no `rappels`.
- `set.descent_text` (only when `row.descent_text` is null or empty): 1 to 3 sentences on how you get from the top back
  to the base: the walk-off or gully, which way, the rappel line. Same one-rope rule: never mention two ropes; if the
  descent needs them, leave descent_text out. No pitch-by-pitch list. Leave it out if the text is silent, if it only
  says "descend as for route X" or names a descent without describing it, or if it is only a bail from part-way.
- OUR OWN WORDS. Facts may come from the text; sentences may not. Never reuse a run of 5+ consecutive words from it.
- Nothing names a source, a website, a guidebook, an author, "the description", "according to", "reportedly". No
  first person, no "we", no ALL-CAPS words, no emoji, no URLs. Nothing invented; hedge what the text hedges.

## Before you reply (required)
From /Users/nathanbarber/dev/Climbing-App/.claude/worktrees/pitchgap3-tail run
`npm run -s audit:copied-prose -- <OUT_FILE>` and rewrite every flagged string until it reports 0 strings; then
`node audits/pitch-gap/check-facts.mjs <OUT_FILE>` and settle every flag (fix it, or keep it and explain).
These are the ONLY commands you may run besides reading files.

Reply with: the file path, one line per written route (rappels y/n and which kind: None / one rope / fixed two-rope
sentence; descent_text y/n), and a count of skips with the commonest reasons.
