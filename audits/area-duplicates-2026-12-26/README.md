# The last 15 same-named area pairs — 2026-12-26

`check:area-duplicates` had been red on main since 2026-12-17 on 40 pairs. #4969 listed 25 as different places; these are the other 15 (the owner: "do the rest").

| Result | Pairs |
|---|---|
| **Folded into one area (9)**, `plan.json` + `plan-last.json` | QC Le Dôme · NH Stonehouse Pond · MN North Quarry Area · CT Grey Matter Area · CO Daniels Park · CO Alberta Falls Wall · AL Grotto · CA Tombstone · NV Snake Eyes Wall |
| **Nested (1)**, `text-and-place.mjs` | NH Oliverian Notch: the four ice climbs are now *Oliverian Notch Ice Climbs* inside the notch (an area with sub-areas cannot hold climbs itself) |
| **Two places, listed as read (5)** | CA Uphill Boulder · CO Diamond Head / Bouldering (2 km) · CO Split Rock / Split Rock Area (1.1 km) · NM Aspen Alley / Boulders (320 m) · VA Scoop Boulder |

- **Uphill Boulder was not a copy but a misfiled area.** All eight climbs of `ca_uphill_boulder_2` are on the Uphill Boulder of the Nature Boulders, 1.1 km from the Muffins where it was filed and pinned. `uphill-boulder.sql` moved it.
- **Crag and its boulders:** #4777 split six crags' boulder problems into their own areas. The three within 30 m of the crag are the same rock and were folded back (0221: one area). The three 320 m or more away are other ground and stay apart.
- **Read against source pages:** Grey Matter, Daniels Park, Alberta Falls, Oliverian, Uphill, Scoop. The rest rest on our own names, pins and climbs.
- Four descriptions were corrected to say what the area holds now, and the Muffins' Uphill Boulder got its own.

**Undo:** `records/undo/merge-or-delete-plan-2026-12-27*.json`, `merge-or-delete-plan-last-*.json`, `area-duplicates-text-and-place-*.json`, and `undo-uphill-boulder.json` here. The folds pointed at nothing but their own climbs and sub-areas.
