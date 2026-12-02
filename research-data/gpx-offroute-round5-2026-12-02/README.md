# Off-route pins, round 5 (GPX item, 2026-12-02)

This re-runs the 2026-10-29 pin pass (`research-data/gpx-map-pass-2026-10-29.md`) after the FKT waves of
2026-10-29 and 2026-10-30. Those waves gave about 70 more routes a recorded track, and some of the pins
on those routes had never been judged against a track.

**Measured** with `scripts/oneoff/gpx-offroute-candidates.mjs` and `gpx-corridor-measure.mjs`. They read
the live database, and the static snapshot gave the same counts
(`gpx-offroute-candidates-snapshot.mjs`, `gpx-corridor-measure-snapshot.mjs`, no DB slot needed). The
tolerances are 300 m for most pins, 400 m for water, 500 m for camps and 600 m for hazards.
- 19 routes have a few pins off their own track (26 pins).
- 14 routes have half or more of their judged pins off (22 pins).
- 20 pins on routes with no track sit far out of the trailhead-summit corridor. They are all real
  approach features: Colchuck Lake for the Aasgard routes, the Hoh River for Mount Tom, Berg Lake for
  Robson. The exception is two Bedal Campground pins, which are drive-in camps 3.1 km off and listed in
  the routes' camping section, so they are removed under the round-3 rule.

**Researched.** Two agents checked every pin against OSM (GNIS-derived) and the route's own text:
`verdicts.json`.
- 40 pins removed.
- 3 moved to the researched coordinate on the track:
  - Lundin Peak, Commonwealth Creek crossing: 32 m from the track.
  - Old Snowy, Snowgrass Flats: 152 m.
  - Dark Peak, Dark Glacier: 123 m (GNIS).
- 7 kept.

**Lead decisions.**
- **Summit Chief South Route.** The agent kept the Lemah Creek and Lemah Meadow PCT pins. I removed them:
  the recorded round trip takes the Pete Lake to PCT connector and passes 1.7 km from both. This is the
  owner's rule ("If they aren't along or very near the route, remove"), and the same call as Navaho,
  whose track was settled as the route in round 4.
- **Kept:**
  - Mount Herman's Chain Lakes switchbacks and Herman Saddle, 325-385 m off: the track cuts the slope
    above the trail, so the pins are "very near".
  - Kyes Peak's Blanca Lake: the track has a 1.4 km gap with no points there, and the pin sits on the lake.
- **Two tracks follow a different route than the page names, and are cleared**
  (`scripts/oneoff/clear-wrong-route-tracks.mjs`, rollback kept outside git):
  - Eldorado Peak *Northwest Couloir / Eldorado Glacier*: the line is the standard East Ridge to the
    summit. The FKT research of 2026-10-29 had already rejected this shape for the NW Couloir.
  - Mount Walkinshaw *The Needles Scramble*: the recording approaches from the north and never enters
    Royal Basin, where the route's text and all its pins go.

  Their pins stay: they describe the route the page names. Eldorado's *Base of northwest couloir* pin is a
  rounded 48.54, -121.14 that no source could place. With no track it is not judged here, and it stays a
  known weak pin.

**Refreshed list for the owner:** `research-data/routes-without-complete-gpx-2026-12-02.csv`
(`gpx-incomplete-list.mjs`). A stored line the map does not draw (fewer than 10 points, or just the pins
joined up) now counts as *no track*. Of 5,290 alpine, mountaineering and scrambling routes, 199 have a
complete trailhead-summit-trailhead track, up from 73 on 2026-10-29.

| | no track | one-way (TH to summit) | starts away from TH | can't be checked (pin missing) |
|---|---|---|---|---|
| Washington | 748 | 119 | 41 | 0 |
| other states | 4,125 | 24 | 4 | 30 |

There is no "stops short of the summit" row any more: the summit rule (#2849) and the clean-ups of
2026-11-23 cleared those tracks.
