# Research brief: ABOUT text for crags with 5-9 climbs

Your task message gives NNNN (group), the input file and the output file.
The input is a JSON list of areas. For EVERY area, research it and write an ABOUT text, or skip it with a reason.

## Research
- At least two web searches per area (name + parent + region, and name + "climbing"); fetch every candidate page
  (Mountain Project area page, thetopo, sendage, 27crags, local club or guide sites, blogs). Expect 5+ tool calls per area.
- Do not stop after one failed fetch. mountainproject.com may work on the non-www host or with curl when WebFetch fails.
- When a parent page lists the crag as a sub-area, follow the link and fetch the crag's own page before skipping.

## What may be written
- A search snippet is not a source.
- Every written area needs two DIFFERENT fetched pages: ONE about THIS crag itself, plus a second that may be a parent-area
  or route page as long as it names this crag. A sibling section or the whole wall is not "about this crag". The same page
  under two URLs counts once.
- Skip when no fetched page is about the crag itself, you have only one page, or the pages put the place somewhere other
  than the input coordinates.
- Never cite adventure-collective (advcollective) pages. If a page asks that route info not be published online, skip that crag.
- Facts only, nothing from memory. Grades and discipline counts must agree with the input's `stats`.
- Name a rock type only if it matches the input `rock` exactly; otherwise name none.
- No access, closure, fee, permit, registration or land-ownership text.
- Never name or allude to a source. Never write "our catalog", "the sources", "are recorded", "are listed" or "are logged"
  (write "There are six routes").
- No all-caps words.
- The optional fields (approach, approach_min, parking_note, rock, aspect, season_months) only when TWO fetched pages agree.
- Copying is checked mechanically (8+ word runs): reword everything, do not open with a page's own first sentence, do not
  repeat a page's list of sub-areas in its order, and never keep a page's sentence shape for directions, parking or sun/shade.

## Style
3-6 plain sentences about the place: where it sits, what the climbing is like, how many routes and of what grades,
and anything a climber would want to know about the wall.

## Output (only this file; do not touch the database or git)
{
  "<area id>": { "_expect": { "name": "<input name>", "region": "<input region, omit if null>" },
    "blurb": "...", "review": { "sources": ["https://www.…", "https://…"] } },
  "_skipped": { "<area id>": "why" }
}
Optional field formats: approach (string <=600), approach_min (integer 1-600), parking_note (5-400 chars), rock (<=40),
aspect (N, NE, E, SE, S, SW, W, NW or varies), season_months (distinct integers 1-12).
Source URLs must be full https URLs that you actually fetched.

Reply with one line: written N, skipped N, conflicts N, and the file path.
