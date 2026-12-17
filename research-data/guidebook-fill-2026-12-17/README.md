# Guidebook fill for mountain routes (2026-12-17)

Owner: "keep going" on the trip profile, then "anything else you can use for the guidebooks in the fields do use and add"
and "add as much as you can from the guidebooks".

**What it did.** The harvested guidebook text (174 books, ~285k paragraphs, kept OUTSIDE the repo: book text is
copyrighted) was indexed against the catalog by each place's own name. 4,687 alpine, mountaineering, scrambling, ice and
mixed routes in 1,457 places had a paragraph about their place. Sonnet agents (3 batches each) read ONLY those paragraphs
and proposed a value for each BLANK field the books state, or a waypoint list; nothing is ever written over a filled field.

**Written to production (paced, one DB slot):** 1,743 fields on 966 routes — approach 446, high_point_ft 347, aspect 272,
hazards 250, descent_text 219, overview 147, best_season 25, season 24, length_m 7, gain_ft 6 — plus 43 waypoint lists
(trip profile). 8 more fills were refused by the compare-and-set because another job filled the field first.

**Review (every fill, scripted, then hand-read):** `scripts/oneoff/review-guidebook-fill.py` refuses a value unless the
cited paragraph (a real page of a book the place has) states it, unhedged; a height within 1000-23000 ft that agrees with
the area, with sibling routes (10 ft against a stored figure) and with the route's own Summit pin; a season whose months
are spelled out; a gain only from a pre-1995 book; any copied run of six words (agents rewrote those in their own words and
the rewrite was refused if it added a number or name); a named source; any road, permit, gate or fee word in
approach/overview. `scripts/oneoff/handfix-guidebook-fill.py` lists what the hand read dropped (two heights for one peak,
the buttress top and not the summit, an aspect read off a route name, points the stored data states differently).

**Rollback:** `rollback-guidebook-fixes-*.json` (each row's `before`, all null) and
`rollback-trip-profile-new-waypoints-*.json`; apply scripts: `scripts/oneoff/apply-guidebook-fixes.mjs`,
`scripts/oneoff/apply-trip-profile-new-waypoints.mjs`.

**Not here:** the agent inputs and outputs (they hold book paragraphs) are in `~/dev/research-archive/2026-12-17-guidebook-fill/`.

## Round 2 (2026-12-17, later): every other mountain-route field the app offers
Fields per `lib/fieldScope.js` (bail and turnaround are no longer offered, owner): face, commitment, crux, rock, loss_ft, max_angle,
obj_haz, what_to_bring, rappels. Run over the existing corpus (books before 1970 excluded, owner rule; newest books ranked first).
24 batches, reviewer + hand read: 47 fields on 41 routes written (`rollback-guidebook-fixes-1797546050462.json`). Yield is low
because paragraphs rarely tie a stated fact to one route. The 53 fields that rested only on pre-1970 books were removed
(`rollback-guidebook-fixes-1797546146447.json`). 180 more batches remain in the archive (`new/input-old`).
