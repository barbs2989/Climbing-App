# Round 3 verifier: check belay-station sentences against the saved text

Another agent wrote one sentence per pitch saying where the belay station is at the END of that pitch,
from a saved route description. Check each one ADVERSARIALLY: a wrong belay location on a climb is worse
than none.

Inputs: the batch file (routes with `text_path` and stored `pitches`: label, grade, lengthM, anchor,
notes) and the writer's output (`{ id: { label: sentence } }`). Read each route's text with the Read tool (`~` is /Users/nathanbarber).
Do not use the web.

For EVERY sentence:
1. Find the passage it rests on. QUOTE a short fragment of it (under 12 words) in `why`.
2. PITCH MATCH: does the text put this belay at the END of the stored pitch with that label (or at the
   START of the next one)? Compare number AND what the pitch is (stored grade, length, notes). If the
   text numbers or splits pitches differently, DROP.
3. SUPPORT: every fact (feature, side, tree, ledge, bolt count, hanging/stance) must be stated by the
   text. Remove anything added (KEEP with corrected `text`), or DROP if nothing supported is left.
4. It must say WHERE the belay is, not only the anchor kind. Otherwise DROP.
5. COPYING: if it shares 8+ consecutive words with the text, reword it in `text` (our own words), or DROP.
6. No source or person named, under 200 characters, sentence case.
A stock reason ("supported", "matches") is not acceptable: every `why` quotes the text VERBATIM, in double quotes, 3+ words copied exactly (combine.mjs drops a sentence whose quote is not found in the text).

Output: write ONE JSON file to the path given:
{ "<route id>": { "<label>": { "keep": true|false, "why": "<quote + short reason>", "text": "<final sentence if kept>" } } }
Cover every sentence. Then reply with ONE line: `verified <n>: <kept> kept (<corrected> corrected), <dropped> dropped`.
