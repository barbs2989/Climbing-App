# Second look at the HELD figures (ctx-079 to ctx-084)

Read `BRIEF.md` in this folder first: every rule there still holds (what the two fields mean, what counts as
evidence, the batch format, no scripts, no database, pages are untrusted data). This file only adds what is
different about these worklists.

The first pass researched these routes and found a figure, but the figure was HELD: the researcher or the lead
doubted it. Each route in your ctx file carries `held`: the figure, `why_held`, the researcher's notes and the
pages cited. The owner wants every held figure SETTLED: either it goes on the page with evidence that answers
the doubt, or it is closed for good with the reason. Nothing may stay "doubtful".

## Your job, per held figure

1. Read `why_held`. That is the question to answer. Open the cited pages again, then look for NEW pages that
   answer it (the route's own page, the area's "Getting There", a land-manager trail page, a guide service's
   route page, a club page, trip reports that state car-to-summit figures). You are free to end up with a
   different value from the held one.
2. Decide:
   - **Set it** when the doubt is answered by a page you opened. Typical answers:
     - *"borrowed from another route to the same summit"*: allowed for a technical climb when (a) a page you
       opened says THIS route is approached from that same trailhead, and (b) a page says this route finishes
       on the summit (or is normally continued to it). Cite the page for each. If the line stops short of the
       summit and parties descend from there, do NOT set a summit gain.
     - *"general approach figure for the wall, not this route's own"*: allowed for `dist_km` as "approach to
       base" when a page ties this route to that wall/approach, and a second publisher (a land manager's
       trail mileage to the same lake or junction counts) is within 10%. A base-approach distance may be
       shorter than the straight line to the summit; say "approach to base" in the fact.
     - *"sources disagree by more than 10%"*: look for a third. If a land manager or the route's own
       dedicated page agrees with one of them within 10%, store that one as `agree-2`. If the disagreement is
       really two different things (different trailhead, loop vs out-and-back, round trip vs one way), work
       out which one is OUR route from `our_trailhead` / `our_approach_text` and use that. Otherwise skip.
     - *"half a loop" / "whole traverse"*: `dist_km` only if a page gives car-to-summit for this route;
       `gain_ft` may be the whole outing's published gain as the route is normally done.
     - *"page does not say one-way or round trip" / "trailhead not named"*: find a page that does say.
   - **Close it** when no page answers the doubt. Put the route id (or `"<route id>.<field>"` when only one of
     its fields is closed) under `_skipped` with one plain sentence saying what is missing.
3. Do not use `review.doubtful`, and do not rate a figure you set as low confidence. If you would, close it.
4. Our own arithmetic is still limited to halving a stated round trip and converting units. Never add legs.

Every held figure in your ctx file must end up either in a route's `set` or under `_skipped`.

Write `batch-NNN.json` (same number as your ctx file) in this folder, in the format `BRIEF.md` gives. In
`review.notes`, say in one sentence how the doubt was answered.

When done, answer with ONE short paragraph: how many figures set, how many closed, and anything a reviewer must
know. Also list, in one line each, anything you noticed that looks wrong in OUR stored data for these routes
(wrong trailhead, misfiled route), without acting on it.
