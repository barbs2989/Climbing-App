# Trip profile, round 3: addendum to AGENT-BRIEF.md (2026-12-02)

Read `AGENT-BRIEF.md` first: every rule there holds. Round 3 is the NEW kind of batch only, for the
next tier down: mountain routes with NO waypoints and 5-19 Mountain Project votes (round 2 did 20+).
Input: `worklist6/batch-NNN.json`; output: `results6/batch-NNN.json`, same shape as `results4`.

What is different in round 3:

1. **Reuse what round 2 found.** Many of these routes sit on the same formation or peak as a round-2
   route. Each input route may carry `knownApproach`: the figures round 2 published for routes on the same
   formation or its parent area, each with its sources. When this route uses the SAME trailhead and
   approach, repeat those figures exactly (same names, same distances, same sources) so two routes on one
   formation never disagree, then end the route at its OWN base or top. Do not re-research a shared approach
   unless this route's approach differs (another trailhead, side or col): then research it and say why in
   `note`.
2. **Places whose figures are disputed are left out.** Do not give a distance for any of these (sources
   disagree, or the only figure was derived): Big Sandy Lake, Jackass Pass, Lonesome Lake, North Lake (Wind
   Rivers, past Big Sandy), Crater Lake, Shadow Lake, Crystal Lake, Death Canyon switchback, Sam Mack
   Meadow and anything measured past it (Palisade Glacier moraine, moraine camp), Amphitheater Lake, Hell
   Roaring Lake, Chicago Basin, Black Lake. Name them in `unresolved` instead. One figure per shared place
   is fixed: Conrad Kain Hut 2.8 mi and Applebee Campground 3.4 mi (Bugaboo trailhead), The Loch 3.0 mi
   and Sky Pond 4.6 mi (Glacier Gorge trailhead).
3. **Not a published figure** (round-2 review refused each): the length of one person's recorded GPS track
   (Strava, Gaia, a Mountain Project user's "my GPS said"), a rough reading of a whole-area approach ("the
   cirque is about 6 mi" applied to one wall), a figure got by subtracting one total from another, a figure
   borrowed from a different route, and a distance from a page that does not say where it starts.
4. **Sites that refuse automated reads** (skip without trying): summitpost.org, mountaineers.org,
   peakbagger.com pages (a search snippet that plainly states a figure, with its URL, still counts).
5. Many lower-vote routes are short technical lines on a crag-like formation whose sources give only the
   walk to the base. A `Trailhead` plus a `Base` with a published distance is a complete, useful answer.
   If nothing anywhere states a distance for this route's approach, return the route with an empty
   `waypoints` and say so in `unresolved`; that is a valid result, not a failure.

Spend your effort where it pays: research a shared approach ONCE per batch and repeat it; do not spend
more than a few searches on a route whose formation has no published approach anywhere.
