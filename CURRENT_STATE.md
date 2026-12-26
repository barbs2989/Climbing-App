# ClimbMatch — current state

What each area of the app does **now**, where its code lives, and what changed recently.
Architecture, commands and working rules are in [CLAUDE.md](CLAUDE.md); this file does not repeat them.

## Area docs

Each doc covers: what the area does today · how it works (data flow) · files and key symbols ·
database tables · connections to other areas · the guards that protect it · known gaps.

| Area | Doc | Covers |
|---|---|---|
| Partners | [docs/features/partners.md](docs/features/partners.md) | Discover tab: partner search (zip + radius), filters, availability, match %, crews/guides modes |
| Conditions | [docs/features/conditions.md](docs/features/conditions.md) | Route page "Conditions" tab: crag score, alpine flags + start time, "Your conditions" |
| Route page | [docs/features/route-page.md](docs/features/route-page.md) | `RouteDetail.jsx`: loading a route, sub-tabs, stars/ratings, crowd counts, contributions, photos, Planner |
| Maps & area browser | [docs/features/maps-and-area-browser.md](docs/features/maps-and-area-browser.md) | Climbs tab: area tree, area map, place search, filters, search normalisation, route map |
| Profile & settings | [docs/features/profile-and-settings.md](docs/features/profile-and-settings.md) | Profile, résumé, verification, photos, units/date/visibility/notification settings |
| Route quality control | [docs/features/route-quality-control.md](docs/features/route-quality-control.md) | Held edits and owner review, per-field confidence and locks, strikes and contribution standing, flags, notices |
| Logbook, crews & Home | [docs/features/logbook-crews-home.md](docs/features/logbook-crews-home.md) | Objectives, logged climbs, crews and their Ready state, messaging, the Home dashboard |
| App shell & layout | [docs/features/app-shell-and-layout.md](docs/features/app-shell-and-layout.md) | The app column, the primary nav (bottom bar on phones, left sidebar on desktop), the boot placeholder |
| Groups | [docs/features/groups.md](docs/features/groups.md) | Groups screen: who may change privacy and host events, Discover search, explore by state |
| Ranks | [docs/features/ranks.md](docs/features/ranks.md) | Leaderboards tab: scopes, climbing types, boards, how each metric is scored (`leaderboard()`), the table, your standing |
| Phone notifications | [docs/features/notifications-push.md](docs/features/notifications-push.md) | Web Push while the app is closed (0562): which events push, the ask, the per-device switch, the allow-list rollout, `send-push` |

Not yet documented here (add a doc when you next work in one): moderation/safety,
the catalog import pipeline (see [docs/BACKEND.md](docs/BACKEND.md)).

## Recent changes
- **The 3D area map shows every area on the ground it shows** (owner note, 2026-12-25: "The 3d map doesn’t always show all the areas"): three faults, found by walking it in a browser. Since the pins were named (17 Dec) each pin sat 24px below the one before, so a map of 600 areas showed about 15; the 3D library drew any pin it judged hidden by the ground at 20% strength (most of them after one pan); and the pins were only the areas in the flat map’s box when 3D was pressed, so tilting, panning or zooming out showed bare ground. Now pins sit where the map puts them at full strength, and the areas are read again each time the 3D map settles (near ground and toward the horizon), with a line under the map when only the busiest are shown or a type filter is on. `check:map-kit` rule 4; `scripts/oneoff/probe-3d-areas.mjs`. → [maps-and-area-browser.md](docs/features/maps-and-area-browser.md)
- **A list peak's page lists its climbs** (owner note, 2026-12-25: "make sure they can click the route to go to its page"): seventeen peaks on the curated lists (Mount Hood, Half Dome, Mount Bierstadt, Eldorado Peak...) keep every climb on a side or a *Standard Route* area under them, so the page a list row opened had no climb to tap. It now leads with *Climbs to the summit*, walk-ups first, each naming its face. Every row of every list was checked against the catalog (726 entries, none without a page), and `check:challenge-rows` now taps a peak, a climb on its page and a Fifty Classics row. `lib/lists.js` `listPeakFaces`, `src/components/AreaPage.tsx`; see [logbook-crews-home](docs/features/logbook-crews-home.md).
