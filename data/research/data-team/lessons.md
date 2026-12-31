# What the data team has learned

One list per role. A role is briefed with its newest lessons before every batch. Add one with
`npm run data-team -- lesson <role> "<text>" --basis "<the measured outcome it comes from>"`.
A lesson adds know-how; it never loosens a check (scripts/data-team/learn.mjs).

## researcher

- Quote the words that show the figure or the names themselves; a quote that does not show the value is held back. (2026-12-26; dt-2026-12-26-fill-001: 10 values held back at the last look)
- For beta and overview, return the moves as separate short notes in your own shorthand (feature, direction, difficulty), never as a sentence shaped like the page's. (2026-12-26; dt-2026-12-26-fill-009: 11 beta texts left blank for tracking the source clause for clause)
- Quote one unbroken run of the page's words. Never join two lines or two table cells into one quote: the script looks for the quote as written and drops the fact when it is stitched. (2026-12-27; dt-2026-12-27-verify-004: 13 of 20 quotes not found, each a Type line joined to an FA line)
- start_type is one word, Sit or Stand, and only when the page says which. The starting holds go in a beta note, never in start_type. (2026-12-27; dt-2026-12-27-fill-008: 10 of 10 start_type values named holds)
- For emergency fields, first cite a page that names this crag or its canyon together with the county, or with the hospital serving it. A correct phone number with no page tying it to the place is turned down; report it dry instead. (2026-12-30; dt-2026-12-30-fill-001: 0 of 245 facts usable, 200 of them emergency facts no page tied to the crag)
- ice_grade holds only the ice part (WI or AI). When a page gives WI4 M4, answer ice_grade with WI4; the M part, PG13 and aid belong in the overall grade. (2026-12-30; dt-2026-12-30-verify-022: 7 of 24 owner items were ice_grade answered with the mixed grade added)
- When a note holds a detail your quote leaves out (a bolt count, a height, which end of the wall, a neighboring climb), add a second quote that shows it. (2026-12-30; dt-2026-12-30-fill-019 and fill-020: 6 texts whose quotes left out a detail, each checked by hand on the saved page)
- Report a bolt count only when the page states it without doubt. A count with a question mark, or a number of quickdraws to bring, is not a bolt count: report the field dry. (2026-12-31; dt-2026-12-30-fill-027 and dt-2026-12-31-fill-003: 3 bolt counts held at the last look, plus 2 overviews that repeated t)
- For fixed draws, permadraws and anchors, give the date of the remark that reports them with the fact, and look for a newer one on the same page: comments years apart often describe different hardware. (2026-12-31; dt-2026-12-31-fill-007: 8 values held at the last look for undated or 2008 fixed gear)

## reviewer

- A fixed rope, fixed line or rappel-in given as the way to a climb is a safety fact: look for the date of the report and confirm it as the main way in only when the page shows the gear is still there. (2026-12-31; dt-2026-12-31-fill-002: 11 values held at the last look for this (9 fixed rope, 2 rappel-in))

## writer

- Do not keep the source's sentence plan in a beta or overview: open with the climb's character or crux, regroup the moves into different sentences, and drop the author's judgement words. (2026-12-26; dt-2026-12-26-fill-009: 17 of 52 texts left blank, 11 of them beta, for following the source clause for clause)
- Say only what the notes say. A note that anchors exist is not a descent; never add an action (dig, rappel, walk off) or a feature name the notes do not give. (2026-12-27; 2026-12-27 comparison of 16 live texts with their pages: 2 said more than the page)
- Start from what the climber does or needs, not from the note's first word. Never list the note's clauses in the note's order; merge two notes or drop a clause. (2026-12-27; dt-2026-12-27-fill-009: 50 of 146 first texts and 33 after a second writing failed, most for tracking a source sentence )
- State the fact and leave it there. Never join two facts with because, so or then unless a note gives that link, and never turn an amount or a position into a claim about use, ease or sight. (2026-12-27; editor trial 2026-12-26: 9 of 48 live texts said something their facts do not)
- After any one-line opener on the crux, tell a beta from the ground up and never jump back down. Say each fact once, with no second clause that repeats it. (2026-12-30; dt-2026-12-30-fill-008: 26 of 84 texts sent back, 20 for reading badly, most of them out of order or said twice)

## editor


## live-editor


## manager

- When most reviewer questions ask whether a site is the land manager's own, add that operator or county to sources.json as official and run take research and evidence again before the review round. (2026-12-27; dt-2026-12-27-fill-006: 160 of 261 reviewer questions were that one question; after adding two publishers, 144 remained)
- hold with @<area> covers every climb at that area but NOT the area's own value. To hold an area text or season, give the area id without the @, then find it gone from the next preview. (2026-12-30; dt-2026-12-30-fill-021: 3 area values stayed in the batch after 3 @area holds, and 7 climbs lost their approach text)
