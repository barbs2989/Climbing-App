# Brief, round 5: pitch-by-pitch and rappel detail from WEB research (one route at a time)

Read `audits/pitch-gap/BRIEF.md` and then the addendum in `audits/pitch-gap/BRIEF-all-sections.md` first: the output
shape and EVERY writing rule there is binding here (own words, nothing invented, no source named, one rope only,
no renumbering, grouped pitches stay grouped, `set.rappels` / `set.descent_text` only on blank fields).
What differs in this round: the text is NOT on disk. You find it on the web, route by route.

## Inputs
Your list: `audits/pitch-gap/lists/<LIST>.txt` (route ids). For each id, `<WEB_DIR>/ctx/<id>.json`:
`{ row, area_path, mp_url, mp_text_path, classic }`. `area_path` is the chain of areas from the state down to the
wall. `mp_text_path` (when set) is a saved description that does NOT go pitch by pitch: read it to know the route
(line, formation, character), and you may take facts from it, but it cannot be the basis of a pitch table.

## Finding a page (per route, at most about 6 searches and 6 page reads; then move on)
Search for the route by name + formation/area + state, with words like "pitch 1", "pitch by pitch", "topo", "trip
report", "beta". Good pages: a guidebook author's or publisher's page, a guide service's route page, SummitPost,
theCrag, a national-park or land-agency climbing page, an American Alpine Journal report, a climbing magazine's route
feature, a club site, a trip report by someone who climbed every pitch they describe.
Not evidence, ever: a search-engine summary or AI answer, a page that does not say what each pitch is, a video,
a forum post that only guesses, anything about a different route of the same name (check formation, grade ballpark,
pitch count and the line against the row and the saved description). Doubt about identity -> skip.
Do not use the route's Mountain Project page or OpenBeta as the per-pitch page (its text is the saved one).

## Saving the page text (required: the copy check and the fact check read it)
For every page you take facts from, from the repo root run
`npm run -s scrape -- "<url>" --out <WEB_DIR>/src/<id>.<n>.txt` (n = 1, 2, ...). If that cannot read the page but your
own web tool can, write the pitch-by-pitch part of the page AS THE PAGE WORDS IT (not your notes) into that file with
the Write tool. Open the saved file and confirm it holds the pitch descriptions you rely on; a page you could not
save is not a source. PDFs: only if you can read the text.

## What to write
One entry per route, as in BRIEF.md, with these review fields:
`"sources": ["<url>", ...]` (only pages saved as above; never the mp_url), `"source_texts": { "<url>": "<saved path>" }`,
`"confidence"`, `"changed"`, `"pitch_count_found"`, `"other_findings"`, and `"identity": "why this page is this route"`.
- Two independent pages that agree are better than one; one clear page by someone who climbed it is enough for the
  notes. A grade, length, bolt count or anchor goes in only as a page states it; where two pages disagree on a
  number, leave the number out, describe the pitch, and report it in `other_findings`.
- Pitch breaks differ between parties. Follow ONE page's pitch breaks from pitch 1 to the top (the most
  guidebook-like page); never merge two pages' numbering. If the page's pitch count differs from `row.pitches`, write
  what the page describes and report the difference; do not stretch or squeeze to fit.
- A table must run continuously from pitch 1. If the page describes fewer than half of `row.pitches`, skip.
- Rappel table and `set` lines: as the addendum says (stations listed in order on one rope; blank fields only).
- Low confidence, thin grade-only listings, unfinished routes: `skip_reasons`, with what you searched.
  When no page describes the pitches, the skip reason is exactly `no per-pitch page found`.

## Output and checks
Write `<OUT_FILE>` (in `audits/pitch-gap/drafts/`), Read it back. Then from the repo root run
`npm run -s audit:copied-prose -- <OUT_FILE>` and rewrite every flagged string until it reports 0. Run nothing else
(no database, no apply, no git). Reply with: file path; one line per route (pitches written, rappels, set lines,
confidence, source sites); the skips with reasons.
