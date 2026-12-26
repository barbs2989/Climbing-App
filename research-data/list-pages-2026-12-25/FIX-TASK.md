# Fix task: eight list pages whose text looked wrong at the last review

Read AGENT.md and BRIEF.md in this folder first (same evidence and wording rules). For each item
below, open at least two independent pages, decide what is true, and write the corrected text.
Output: `batch-fix-01.json` in the brief's batch format, with one extra allowed key, `description`
(1-2 sentences), and for each route a `review.notes` that states the finding and the facts each
page gave. If the stored text turns out to be right, leave the route out and say so in your report.

1. `ut_kor_ingalls_route` (Kor-Ingalls, Castleton Tower, area `ut_castleton_tower`). `descent_text`
   is the single line "Use two ropes to rappel.", while the page's rappel section says four rappels
   on one 70 m rope down the North Face. The app describes rappels for ONE rope only. Confirm the
   one-rope descent (which face, how many rappels, rope length) and write a full `descent_text`
   (>= 100 chars) from summit to car. Never give two-rope stations.
2. `ut_learning_to_crawl` (Learning to Crawl, a Utah desert tower; find which tower and area).
   `descent_text` says "Rappel from the summit with a double-rope setup." Find what one rope does
   (a single 60 or 70 m, or that one rope does not reach). Rewrite for one rope.
3. `wy_durrance` (Durrance Route, Devils Tower). `descent_text` ends "All rappels need two ropes".
   Find the descent a party with ONE rope uses (for example the Meadows rappel with a single 60 or
   70 m rope and its intermediate stations) and rewrite the whole descent for one rope. If pages
   say no single-rope descent exists, write that one rope does not reach and no intermediate
   station is known, without giving two-rope stations.
4. `ny_dial_mountain_via_bear_den` (Dial Mountain, Adirondacks). `approach` says "follow the dirt
   road for 2.5 miles to the foot trail"; other pages put the H.G. Leach / Bear Den trail turn
   about 0.7 mile past the gate on Lake Road. Settle the distance and rewrite the sentence; keep
   every other fact. Current text: "Park on Route 73 across from the Roaring Brook Falls trailhead.
   Walk 0.5 miles to a left turn between the tennis courts onto Lake Road Way and register at the
   entrance station. Pass the wooden gate and follow the dirt road for 2.5 miles to the foot trail.
   The Bear Den trail rises and falls for about 3.6 miles from Lake Road to the summit of Dial."
5. `bc_bugaboo_spire_east_ridge` (the row is named East Ridge; the Fifty Classics climb is the
   Northeast Ridge of Bugaboo Spire). `overview` and `description` both say the route has "a
   well-known gendarme pitch high on the climb". The Gendarme is on the Kain Route (south ridge),
   which is the DESCENT. Confirm, and write a new `overview` (2-4 sentences, >= 200 chars) and a
   one-sentence `description` for the Northeast Ridge that do not claim the gendarme.
6. `ca_south_face_14` (South Face, Charlotte Dome, Kings Canyon). `approach` starts at Onion
   Valley over Kearsarge Pass. Is that the usual approach, or do most parties come from Roads End
   up Bubbs Creek? If both are used, write an `approach` that gives the usual one first and names
   the other in a sentence, with distances; and a matching `descent_text`.
7. `nh_carter_dome_nineteen_mile_brook_trail_and_carter_dome_trail` (Carter Dome, NH).
   `description` says "Follows Nineteen Mile Brook to Carter Notch, then climbs the Carter Dome
   Trail to the wooded summit." The other sections say the Carter Dome Trail leaves Nineteen Mile
   Brook Trail BEFORE the notch and climbs to Zeta Pass, then the Carter-Moriah Trail to the top.
   Confirm from a trail description and write a corrected 1-2 sentence `description`.
8. `co_wham_ridge` or whatever row holds Wham Ridge on Vestal Peak, `ca_starlight_peak*` and Holy
   Cross Ridge: skip, these are handled elsewhere.
