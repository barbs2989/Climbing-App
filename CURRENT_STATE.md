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
- **New notifications and new requests stand out in every list** (owner note, 2026-12-24: "highlight the list of new notifications ... And also new requests"): blue tint, outline and the word *NEW* in Home's Notifications dropdown, the bell and Crews › Requests; the desktop rail shows the word. Seen ones no longer come back as new after a reload. `lib/newAlerts.js`; see [logbook-crews-home.md](docs/features/logbook-crews-home.md).
- **Edit profile offers the three main pronoun sets** (owner note, 2026-12-24: "too many pronouns ... cut to the main ones"): she/her, he/him and they/them, down from nine. A profile that already states another set keeps it. `lib/EditProfileScreen.jsx`; see [profile-and-settings](docs/features/profile-and-settings.md).
- **Sends by grade on another climber's profile: the stones' words line up** (owner note, 2026-12-24): *5.6 · 1 send* started a little to the right of *5.9 · 3 sends* because each stone centred its own words; the grades now share one left edge and so do the counts. `src/components/SendsCairn.tsx`; see [profile-and-settings](docs/features/profile-and-settings.md).
- **The files every session reads first are true again, and short** (cleanup item 4, 2026-12-24): `CLAUDE.md` no longer describes a trust score (removed 2026-10-21) or a Washington-only catalog, and this list is back to the latest 15 changes. Older ones: [docs/archive/recent-changes-2026.md](docs/archive/recent-changes-2026.md).
- **Logbook › Saved: find a place to save by drilling down, and every saved place names its state** (owner note, 2026-12-24): *+ Add an area* and *+ Add a peak* keep the search bar and gain the dropdowns Partners and Crews use (country, state or province, region, on down) with one *Save* button for the place picked; the peak box offers only areas that lead to a peak. Saved rows and search hits end with the state or province (*Peak · in Mount Rainier National Park, Washington*). `src/components/SavedPlaceAdd.tsx`, `lib/placeWhere.ts`; [logbook-crews-home.md](docs/features/logbook-crews-home.md).
- **Crews › Find: the *Open crews* / *Climbers* bar shows which one you picked** (owner note, 2026-12-24: "This should be clearer on which one you select"): the picked half is blue with a bar under it, it follows you as you scroll from one list to the other, and the bar stays pinned at the top. `src/components/FindJumpBar.tsx`; see [partners](docs/features/partners.md).
- **Route header: the area is right under the route name** (owner note, 2026-12-24): name, area, then grade · pitches · length, then the tags, on the phone and the website. `RouteDetail.jsx`; see [route-page.md](docs/features/route-page.md).
- **The route header's stars only show the rating; a *Rate* button casts yours** (owner note, 2026-12-23): the stars are the climbers' average with the vote count under them, and *Rate* sits between *Save* and *Share* in the action row. `RouteStars`, `RateClimbPanel`; [route-page.md](docs/features/route-page.md).
- **Whole-codebase review: what to clean up first** (owner note, 2026-12-17: "Review this entire codebase as a senior software engineer ... a prioritized list of what we should clean up first"; redone in full 2026-12-23): every code file was read (app, guards, migrations, finished job scripts) and the result is one ordered list. Each item has its evidence, why it matters, what done looks like and a line to paste into the note as its own job; the page also says what is not worth cleaning up. It starts with fifteen small bugs a climber can hit today. No app or database change. [cleanup-priorities](docs/codebase/cleanup-priorities.md)
- **A base-of-the-climb check-in earns points and shows on the Review desk** (owner note, 2026-12-23: "Does it get fed to my admin page ... Does the person get contribution points?"): 2 contribution points once 3 climbers agree and the route's Base pin is at their spot; the desk's *Base check-ins* section lists spots waiting for a decision, pins check-ins moved and every climb checked in at; a locked pin is held instead of silently kept. The Privacy Policy says so (version 2026-12-23). Migration 0672. → [route page](docs/features/route-page.md)
- **Alpine grades sorted out and filled** (owner note, 2026-12-23): the overall grade (I to VII) now lives only in `commitment` and the French alpine grade only in `alpine_grade` (0671), so the grade panel stops printing one grade twice, and thousands of blank overall grades were filled from Mountain Project (`scripts/pipeline/fill-commitment-from-mp.mjs`), which the Route finder's Commitment range reads. [route-page.md](docs/features/route-page.md).
- **Maps: Slope and Relief have a better place, and Relief says whether it is lidar** (owner note, 2026-12-23: "Is it really lidar view?"): *Lidar* is now *Relief*, and its key names the ground under the middle of the map (lidar, an older survey, radar in Alaska, or no lidar). Both switches end the layer row on a wide map and sit side by side under Full screen on a phone, on the route, area and Getting there maps, inline and full screen; the key moved to the bottom left. `useOverlays`, `OverlayKey` in `lib/mapKit.jsx`; see [maps-and-area-browser.md](docs/features/maps-and-area-browser.md).
- **Grade spread names every grade, and the website picks the discipline from a dropdown** (owner note, 2026-12-23): the labels under the columns skipped every other grade (5.3, 5.5 … 5.13); all are printed now, on two staggered lines on a phone. On the website the discipline row ran past the card with *Mountaineering* and *Scrambling* cut off, so it is a dropdown there (and so is the scale, when there is more than one); the phone keeps its swiping row. `GradeSpread` in `lib/AreaPageSections.jsx`; [maps-and-area-browser.md](docs/features/maps-and-area-browser.md).
- **The protection rating is out of RACK** (owner note, 2026-12-23: "Protection rating should not be on the rack section right?"): on sport, trad and aid routes G / PG-13 / R / X is a tile in ROUTE FACTS on Overview, as on alpine, ice and mixed; RACK keeps the bolt count and the gear. A rating stored on the grade ("5.8 PG13") now fills the tile instead of reading *Not on file yet*. `TechStats.tsx`; [route-page.md](docs/features/route-page.md).
- **The route page's TOPO section says plainly that you add a photo and draw on it** (owner note, 2026-12-23): the empty box lists two numbered steps (*Add a photo* of the peak, face or wall; *Draw the line on it*), and with photos up the add tile and a line under the strip say you can draw this climb's line on a photo. → [route page](docs/features/route-page.md)
- **Scripts can read pages through Firecrawl** (owner note, 2026-12-23: "use firecrawl to scrape data"): `scripts/lib/firecrawl.mjs` plus `npm run scrape -- <url>`; `fetchSourceText()` falls back to it, so the copied-text check reads JavaScript-drawn and script-refusing sources. Used only when `FIRECRAWL_API_KEY` is in `.env` and the account has credits (owner, 2026-12-23); otherwise nothing is sent and research goes on the regular way. No app change. See [docs/codebase/scraping.md](docs/codebase/scraping.md).
- **The Menu's shortcuts are a trailhead signpost** (owner, 2026-12-16, design round 2): the People and Your climbing tiles are boards on a post, alternating left and right (`MenuSignposts`); same tiles, guest filter, actions and Requests count. [profile-and-settings.md](docs/features/profile-and-settings.md).
- **Guidebook fill, round 2, batches 073-096** (2026-12-17): 112 more blank rock, face, crux, hazard, slope and gear fields on 90 mountain routes (Colorado, Denali, the Sierra), from 1970-or-later books only. Rollback file in `research-data/guidebook-fill-2026-12-17/`.

## Keeping this current

- A PR that changes how an area works **edits that area's doc in the same PR**, and adds one line
  to *Recent changes* above (and moves the oldest past ~15 to the top of
  [the archive](docs/archive/recent-changes-2026.md)).
- A new area gets a new doc and a row in the table above.
- `npm run check:feature-docs` (in the build) fails if a doc names a file or symbol that no longer
  exists, or if a doc and this index disagree. It cannot tell whether a *description* is still
  right — that half is the rule above.
