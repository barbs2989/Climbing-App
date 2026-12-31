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
- When a page grades a mixed climb by one half only (WI5 alone, M6 alone), say so in the fact and never return it as the full grade; the ice half goes under ice_grade. (2026-12-31; dt-2026-12-31-verify-015: 4 full grades listed as disagreeing because a page gave one half only)
- With any rappel descent, report how many ropes the page's party used and the rappel lengths when it gives them; a count of rappels alone cannot be used. (2026-12-31; dt-2026-12-31-fill-019 and fill-022: 4 rappel texts held at the last look for no rope count or length)
- A drive or access note says what a climber does to get there; what rangers or one party once did is not a note, so report the field dry. (2026-12-31; dt-2026-12-31-fill-022: 10 copies of one ranger-flight note held at the last look)
- With a rope length, give the length of the pitch or rappel it has to cover and which rope the remark is about. A remark about a 50 m rope, or about one rappel, does not show what the whole climb needs. (2026-12-31; dt-2026-12-31-fill-025 and fill-027: 3 rope values held at the last look for this)
- Read a page's newest comments first: when one reports a closure or a rockfall, return that with its date, and do not return moves, a crux or a protection rating written before it. (2026-12-31; dt-2026-12-31-fill-032: 4 values held at the last look on 2 climbs, all written before the Oct 2026 Pigeon Flake rockfal)
- With a rappel descent, return one fact per rappel, each with its length and the single rope that reaches, and say so when the page used two ropes; a list that covers only some of the rappels is not used. (2026-12-31; dt-2026-12-31-fill-039 and fill-042: 5 rappel or descent texts held at the last look for a missing rope length or a miss)
- For a National Park Service page, cite the www.nps.gov address, not home.nps.gov: the script could not open the home.nps.gov copy, so nothing resting on it counts. (2026-12-31; dt-2026-12-31-fill-058: 40 citations of one home.nps.gov page unread, while www.nps.gov pages loaded; the closure dates )
- An anchor value is what the climber finds at the top of the climb: bolts, chains, a tree or gear. Return the field dry when the page describes only one belay partway up, or says only what the anchor lacks (no chains). (2026-12-31; dt-2026-12-31-fill-056 and fill-065: 5 anchor values held at the last look (4 for one belay or no chains, 1 for research)
- For rock, answer with the plain rock name (tuff, granite, basalt) and put a qualifier such as welded or volcanic in the note, not in the value. (2026-12-31; dt-2026-12-31-verify-063: 13 of 35 owner items were tuff answered as welded or volcanic tuff)
- When a crux, beta or pitch note uses a piton, give the date of the page or remark that reports it, and describe the rock feature there as well, so the note stands without the piton. (2026-12-31; dt-2026-12-31-fill-059: 5 values on 2 climbs held at the last look for an undated piton)
- face is the named face or feature of a peak. Where a climb sits on a crag (middle of the wall, left of another climb, a corner) is not a face; report face dry for crag and roadside ice climbs. (2026-12-31; dt-2026-12-31-fill-070: 10 face values held at the last look for this)
- climbgneiss.org (Western Massachusetts Climbers' Coalition) cannot be opened by the script, and a text resting only on it is held. Cite a second page that says the same, such as the area's Mountain Project page or berkshiresoutside.org. (2026-12-31; dt-2026-12-31-fill-071: 132 citations unread, 20 permit texts held at the last look)
- When a park needs more than one permit (a vehicle permit and a climbing permit), return them together as one answer. A page that names only the vehicle permit tells a climber too little and is held. (2026-12-31; dt-2026-12-31-fill-072: 10 permit values held at the last look for this)
- ice_grade holds the ice part only (WI4, AI3). For a mixed line such as WI4 M5, answer ice_grade WI4 and give the full WI4 M5 under grade. (2026-12-31; dt-2026-12-31-verify-074: 10 ice_grade answers carried the M grade and were listed as disagreements)
- Pages on kaya-app.kayaclimb.com cannot be opened by the evidence script. Cite the same fact from a page a script can read as well (Mountain Project, kayaclimb.com, a guide site), or expect the text to be left blank. (2026-12-31; dt-2026-12-31-fill-073: 23 of 39 unread citations were kaya-app pages)
- A flatironsclimbing.org route application gives the number of bolts PLANNED, not the number on the finished climb. Do not report a bolt count from it; use a page that describes the climb as built. (2026-12-31; dt-2026-12-31-fill-077: 3 bolt counts disputed (7/8, 9/13, 10/14) for this one cause)
- When the cited land-manager page is about a seasonal closure (nesting falcons, for example) that covers this wall, return the closure and its dates as part of the permit and approach facts; a permit or walk-in that leaves it out is held. (2026-12-31; dt-2026-12-31-fill-085: 11 values held at the last look for a missing falcon closure)
- For permit and parking, give the standing rule (which permit, who issues it, how to pay), not a fee or a reservation rule that a page ties to one year: a price for this year is out of date within months and is held. (2026-12-31; dt-2026-12-31-fill-079 and fill-087: 41 permit and parking values held at the last look for 2026-only fees or rules)
- The weather service's county record names a county and no place. For the county and sheriff fields cite a page that names the crag, canyon or district and its county in the same words, or report them dry. (2026-12-31; dt-2026-12-31-fill-082: 20 emergency values held at the last look, resting on api.weather.gov NMC043)

## reviewer

- A fixed rope, fixed line or rappel-in given as the way to a climb is a safety fact: look for the date of the report and confirm it as the main way in only when the page shows the gear is still there. (2026-12-31; dt-2026-12-31-fill-002: 11 values held at the last look for this (9 fixed rope, 2 rappel-in))

## writer

- Do not keep the source's sentence plan in a beta or overview: open with the climb's character or crux, regroup the moves into different sentences, and drop the author's judgement words. (2026-12-26; dt-2026-12-26-fill-009: 17 of 52 texts left blank, 11 of them beta, for following the source clause for clause)
- Say only what the notes say. A note that anchors exist is not a descent; never add an action (dig, rappel, walk off) or a feature name the notes do not give. (2026-12-27; 2026-12-27 comparison of 16 live texts with their pages: 2 said more than the page)
- Start from what the climber does or needs, not from the note's first word. Never list the note's clauses in the note's order; merge two notes or drop a clause. (2026-12-27; dt-2026-12-27-fill-009: 50 of 146 first texts and 33 after a second writing failed, most for tracking a source sentence )
- State the fact and leave it there. Never join two facts with because, so or then unless a note gives that link, and never turn an amount or a position into a claim about use, ease or sight. (2026-12-27; editor trial 2026-12-26: 9 of 48 live texts said something their facts do not)
- After any one-line opener on the crux, tell a beta from the ground up and never jump back down. Say each fact once, with no second clause that repeats it. (2026-12-30; dt-2026-12-30-fill-008: 26 of 84 texts sent back, 20 for reading badly, most of them out of order or said twice)
- In approach_variants, season holds only the months or conditions in which that way in is used. Leave it out when the notes give none; a reason to choose one way over another goes in notes. (2026-12-31; dt-2026-12-31-fill-080: 3 of 6 variant lists used season for advice)

## editor


## live-editor


## manager

- When most reviewer questions ask whether a site is the land manager's own, add that operator or county to sources.json as official and run take research and evidence again before the review round. (2026-12-27; dt-2026-12-27-fill-006: 160 of 261 reviewer questions were that one question; after adding two publishers, 144 remained)
- hold with @<area> covers every climb at that area but NOT the area's own value. To hold an area text or season, give the area id without the @, then find it gone from the next preview. (2026-12-30; dt-2026-12-30-fill-021: 3 area values stayed in the batch after 3 @area holds, and 7 climbs lost their approach text)
- On a verify batch, compare each grade to be locked with the grade beside the climb's name on the reading sheet: a slash grade such as 5.12b/c passes as agreeing with 5.12c. Hold any that are not written the same. (2026-12-31; dt-2026-12-31-verify-041: 3 of 26 locks held at the last look for this)
