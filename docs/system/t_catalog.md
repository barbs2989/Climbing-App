# Climbs and areas

The catalog is the list of every climb and every place to climb, plus a list of towns. This part is eight database tables. Everyone can read most of it, and ordinary users cannot write it directly.

An **area** is a place: a country, state, region, peak or crag. Areas sit inside each other. A **route** is one climb, filed in one area.

## What it does

### `areas`

One row is one place.

| Columns | What they mean |
|---|---|
| `id`, `name`, `parent_id`, `path` | The place, its name, the area it sits in, and the whole chain from the top. |
| `area_type`, `region`, `is_grouping` | Kind of place, its region name, and a grouping mark (default off). |
| `lat`, `lng`, `coords_approx` | Position, and whether it is only rough. |
| `elevation`, `elevation_ft`, `prominence_ft`, `parent_peak`, `avy_zone` | Mountain facts. The avalanche zone is a name of at most 50 characters. |
| `blurb`, `approach` (600), `approach_min` (0 to 600), `rock` (40), `rock_basis`, `aspect`, `season_months` | Text and facts. `rock_basis` is `stated`, `mapped` or `researched`. `aspect` is a compass direction or `varies`. |
| `parking_lat`, `parking_lng`, `parking_name`, `parking_note` (5 to 400) | Where to park. |
| `walkin_gpx`, `walkin_kind`, `walkin_submission_id` | The walk in line (10 to 20,000 points), `recorded` or `traced`, and the track it came from. |
| `route_count`, `disciplines`, `dominant_discipline`, `name_search` | Filled by the database. |

Only a country may have no parent.

### `routes`

One row is one climb.

| Group | Columns |
|---|---|
| Identity | `id`, `area_id`, `name`, `alt_names`, `name_search`, `sort_order`, `location` (1,000) |
| Kind and grade | `discipline`, `disciplines`, `grade`, `grade_system`, `grade_num`, `rock_grade`, `alpine_grade` (F to ED), `ice_grade`, `aid_grade`, `commitment` (I to VII), `prot_rating`, `start_type`, `landing`, `pads`, and the number copies `rock_grade_num`, `ice_grade_num`, `mixed_grade_num`, `aid_grade_num`, `snow_grade_num` |
| Size | `pitches`, `length_m`, `gain_ft`, `loss_ft`, `approach_loss_ft` and `return_gain_ft` (0 to 20,000), `dist_km`, `high_point_ft`, `max_angle`, `bolts` (0 to 500), `outing_shape` (`outback`, `loop`, `point`) |
| Story | `overview`, `description`, `beta`, `approach`, `approach_variants`, `climbing_route`, `pitch_detail`, `variations`, `crux`, `descent`, `descent_text`, `bail`, `turnaround`, `fa`, `ffa`, `fwa`, `face`, `features`, `extra_facts` |
| Gear | `gear`, `gear_bucket`, `assumed_gear`, `gear_confidence`, `rack`, `rack_items`, `detailed_rack`, `sling_rack`, `alpine_draws`, `rope_type`, `rope_length_m`, `rope_note`, `ascender`, `what_to_bring`, `pro_needs`, `anchor` (80), `fixed_gear` (160) |
| Rappels | `rappels`, `rappel_detail`, `rappel_count_note` |
| Conditions | `aspect`, `sun`, `wet`, `rock`, `rock_quality` (160 each for the last three short ones), `season`, `best_season`, `seasonal_guidance`, `climate`, `glacier_travel` and `snow_in_season` (`yes` or `no`), `snow_free_from` (month and day) |
| Safety and access | `hazards`, `obj_haz`, `watch_out`, `seasonal_hazards`, `pro_tips`, `permit`, `access`, `access_checked_at`, `road`, `approach_logistics`, `comms`, `emergency` |
| Maps and plans | `lat`, `lng`, `waypoints`, `gpx`, `elev_pts`, `gps_contributor_name`, `timing`, `itinerary` (day by day or empty), `bivy` |
| Scores and records | `stars`, `guide_stars` (0 to 4), `classic`, `classic_score` (0 to 4), `lists`, `crowds`, `difficulty`, `partner_requirements`, `verif`, `data_quality`, `corrections`, `auto_generated` |

### `places`

Towns for search and "home city": `id`, `name` (1 to 120), `region` (two letters), `country` (`US` or `CA`), `county`, `pop`, `lat`, `lng`, `name_search`, `name_canon`.

### `area_route_rollup` and `area_subtree_rollup`

Ready-made counts for charts. A row is `area_id`, `disc`, `sys` (grade system), `b` (whole grade number, or -32768 for none) and `n`. The first counts climbs filed directly in an area. The second totals everything below it.

### `route_link_ups`

A researched link-up of several climbs: `id`, `name` (3 to 120), `state`, `region`, `route_ids`, `legs` (at least 2), `duration` (40), `how` (20 to 900), `descent` and `logistics` (900), `checked_at`, `created_at`.

### `route_pairs`

Two climbs often done together: `route_a`, `route_b` (stored once, in order), `note` (20 to 280), `checked_at`, `created_at`.

### `route_views`

One row per visitor, climb and day: `route_id`, `visitor` (a scrambled key), `day`.

## Step by step

**Browsing**: the app reads areas and routes directly. Charts call `area_climb_stats()`, `area_children_disc_counts()` and `area_children_grade_counts()`.

**Adding or moving a climb**

1. Triggers (automatic database steps) refuse a climb in an area that has sub-areas, and refuse a same-named climb nearby in the same state.
2. They fill the search name and number grades, and turn a mountaineering or scrambling climb with a 5.x grade into alpine.
3. They update the climb counts and kinds up the chain.

**Adding or moving an area**: the path is built, children follow, counts move. An area cannot go under one that holds climbs. A duplicate name within 1.5 km, or a name listing places already filed in the state, is refused.

**How changes arrive**: an approved edit or proposal, an approved GPS track, base check-ins, star ratings, wall order decisions, and data scripts using the service key (the server's master key). A new area or climb proposal can be approved by an admin only.

**A page view**: `record_route_view()` stores at most one row a day. A guest is counted by a random key kept on the device.

**Town search**: `places_search()` returns 8 matches (at most 20), starting matches first.

## States and edge cases

- A duplicate can be allowed on purpose, for one database session, with `catalog.allow_duplicate`.
- Climbs with placeholder names skip the duplicate check.
- A missing coordinate only means the position is unknown.
- An area with climbs or sub-areas cannot be deleted.

## Rules

| Table | Read | Write |
|---|---|---|
| `areas`, `routes` | Everyone, guests included | No rule allows it: database functions and the service key |
| `places`, `area_route_rollup`, `area_subtree_rollup`, `route_link_ups`, `route_pairs` | Everyone | Same; counts are kept by triggers |
| `route_views` | No one directly; only counts through `route_stats()` | Only `record_route_view()` |

- The AI reviewer cannot change a climb's map pins or track.
- A locked set of pins is kept as it is when a signed-in non-owner tries to change it.

## Reads and writes

- The eight tables.
- Read by the app, the offline download, the website's area pages (`scripts/build-area-pages.mjs`), the GPS checker and alerts.
- Written by the pipeline scripts (`scripts/pipeline/`), `scripts/oneoff/load-places.mjs`, `scripts/oneoff/link-ups/apply.mjs`, `scripts/oneoff/pairs-well-with/apply.mjs`.

## What else changes

- Deleting a climb also deletes its ratings, flags, locks, contributions, photo likes, partner listings, GPS submissions, check-ins, views, pairs and topo lines.
- Deleting an area removes saved bookmarks, listings and area contributions, and unlinks groups and events.
- Climb logs, objectives, crews, hazard votes and difficulty ratings store a climb id with no link, so nothing happens to them automatically.

## Limits and known gaps

- Many climb ids come from the climb's name, not its peak. The id alone does not say where a climb is.
- `dist_km` is stored in two different ways (one way, or half a round trip), so it must not be rewritten in bulk.
- `elevation` and `elevation_ft` both exist on areas.
- Not confirmed: the allowed values of `area_type` and `discipline`; the database accepts any text.

## Where the code is

- `lib/db-contributions.js`: `useAreaClimbStats()`, `useRouteLinkUps()`, `useRoutePairs()`
- `lib/db-search.js` (town search), `lib/db-logs.js` (views), `lib/DbAreaBrowser.jsx`
- `scripts/pipeline/merge-or-delete.mjs`, `scripts/build-area-pages.mjs`
- `SUPABASE_FUNCTIONS.sql`: `refuse_duplicate_route()`, `refuse_duplicate_area()`, `routes_bump_counts()`, `area_subtree_rebuild()`, `approve_new_route()`
