# Catalog and search

This is the code that reads the catalog: the countries, states, regions, crags, peaks and climbs, and the searches over them. It only reads. Nothing in these four files changes a climb or an area.

## What it does

An **area** is any place in the tree: a country, a state, a region, a crag, a wall or a peak. A **route** is one climb, filed under one area. Every area holds a `path`, the ids of everything above it in order (`usa.washington.…`), so "everything under Washington" is one question.

**Browsing (`lib/db-catalog.js`)**

- `useAreaChildren(parentId)`: the areas directly inside one area, sorted A to Z. With no parent it reads the top level.
- `useAreaRoutes(areaId)`: the climbs filed directly in one area, in cliff order (`sort_order`), then by name. It reads a **thin row**: only the columns the list draws. Each thin row is stamped `_thin`. With `{ full: true }` it reads the whole row.
- `fetchAreaRoutes(areaId, full)`: the read behind that list, also used when a climb is saved for offline.
- `useAreasRoutes(areaIds)`: the climbs of several areas as one list, for a peak whose climbs are filed on its faces. One failed area fails the whole list.
- `fetchRouteRow(routeId)`: one climb's full row. Opening a thin row goes through this first.
- `useArea(id)`: one area's full row.
- `useAreaNamesByIds(ids)`: area names. `useAreaTrailsByIds(ids)`: the names of the levels above each area, the state first and marked `state: true`. `useAreaPeakElevationsByIds(ids)`: heights, for peaks only.
- `useAreaCardsByIds(ids)`: name, type, map point, wall direction, rock, kinds of climbing and parent, for saved places and area crews. Read 60 ids at a time.
- `usePeakBranches(statePath)`: which areas of a state are peaks with climbs, or have one beneath them.
- `useAreaEditRowsByIds(ids)`: the raw area columns the Review desk compares a held edit with.
- `stateIdOf(path)` and `trailIdsOf(path)`: pick the state, and the levels between state and area, out of a path.

**More of the catalog (`lib/db-catalog-more.js`)**

- `useAreaPath(id)`, `useAreaPaths(ids)`, `useAreaPathsBatch(ids)`: the full line of areas from the country down. The batch one reads any number in two questions, 150 ids at a time.
- `useCountries()`: the top level, most climbs first. `useStates()`: every state and province of every country, by name.
- `fetchArea(id)` and `fetchAreaBreadcrumb(area)`: the full row and the row of names above it, when a search result is tapped.
- `fetchRouteArea(routeId)`: the facts of the area a climb is in, when the climb arrived without them.
- `useCragParkingAbove(area)` and `useCragWalkInAbove(area)`: when a crag or wall has no parking or walk-in of its own, those of the nearest crag above it.
- `ancestorSeason(parent)`: the season months of the nearest area above, up to four levels.
- `useSubtreeRoutes(areaId, filters)` and `useSubtreeRouteCount(areaId, filters)`: the Route finder. 40 climbs a page.
- `useAreaSearch(rootId, q)`: areas by name under one place, 40 at most, with `total` saying how many matched. `areaSearchTotal(rows)` reads it.
- `useCatalogAreaSearch(q)` and `searchCatalogAreas(q)`: areas by name in the whole catalog, 12 by default.
- `useDeviceSearch(kind, q)` and `useDeviceSearchScope()`: search only what is saved on the phone. No network.
- `useAreaPoint(areaId)`: the map point an area stands for: its own, else the average of what is under it, else the nearest one above.
- `useNearbyPeaks(box)`, `useNearbyAreas(view)`, `useBackupPeakAreas(box)`, `useAreaFootprint(area)`: what is in a box on the map.
- `useFirstObjectiveIdeas(…)`: up to four well-rated climbs near home, for setup.
- `useRoutesByIds(ids)`: full rows for a set of climb ids. `useScopedWishlistRoutes(area, ids)`: the saved climbs under one area.
- `useRoutesWithLists()`: every climb on a named list (2,000 at most). `useStateClassics(statePath)`: a state's classics (150 at most).
- `fetchCragGuide(areaId, uid)`: everything the printable crag guide needs.

**One climb's row (`lib/db-route-row.js`)**

- `dbRouteToCamel(row)` turns a database row into the object every screen reads, and cleans it on the way (see Rules).
- `areaChainOf(area)` and `embedStateName(area)`: the place names above a climb and its state.

**Search (`lib/db-search.js`)**

- `useRouteSearch(q)` / `searchRoutesFor(q)`: climbs by name, by the peak they are on, or both ("stuart west ridge"). 8 by default; the pickers ask for 30 (`ROUTE_PICK_LIM`).
- `usePlaceSearch(q)` / `findPlaces(words)`: places by name, 5 by default.
- `useHomeTowns(q, state)` / `searchHomeTowns()`: towns for the home city box, 8 by default, 20 at most.
- `useMyHomeStatePaths()`: the climber's home state or states.
- `homeStatePath()`, `regionOfPlace()`, `regionAbbr()`, `knownRegion()`, `groupRegionOf()`, `splitTypedPlace()`, `zipState()`, `timeZoneStatePaths()` and `PLACE_REGION_LIST` turn typed text, a zip code or a time zone into a state or province.

## Step by step

**Opening an area.**
1. The phone checks whether the area is in a state the climber downloaded in full in the last 3 days.
2. If so, the answer comes from the phone and the database is not asked.
3. If not, the database is asked. If that fails, any saved copy on the phone is used.
4. If there is no copy either, the screen gets an error, never an empty list.

**Opening a climb from a list.**
1. The list row is thin, so `fetchRouteRow()` reads the full row first.
2. `dbRouteToCamel()` turns it into the app's shape.
3. If the climb came from a search with no area attached, `fetchRouteArea()` fills it in.

**Typing in the climb search.**
1. The app waits 250 thousandths of a second after the last key. Clearing the box is immediate.
2. Several questions run together: names that start with the words, names that contain them, areas with that name, and every way to cut the words into a place and a climb (2 to 6 words).
3. Each result is scored: exact climb name 100, exact area name 90, climb name starting with the words 80, area starting with them 70, then weaker matches.
4. Ties go to the climber's home state, then to the best-rated climb.
5. Up to three rows are kept at the front for a place named exactly what was typed.
6. If nothing matched at all, and three or more letters were typed, one more search looks for the nearest spelling.

**Printing a crag guide.** The code reads the crag, walks down up to 6 levels of areas, reads their climbs, the climber's own ticks, and the topo photos that have a drawn line. Each cut or failure is reported with the result so the guide can say it is partial.

## States and edge cases

- **How long an answer counts as fresh.** Catalog structure: 15 minutes. Area lines: for the whole visit. Named lists: 5 minutes. Area point, footprint and drier-peak box: 60 minutes. First-objective ideas and towns: 10 minutes. Anything else: 60 seconds.
- **Kept between visits.** The area, climb-list, climb-row and nearby answers are stored on the phone for up to 24 hours (`lib/query-persist.js`, 200 answers at most).
- **Retries.** A failed read is tried again up to 3 times. A timeout is not, and nothing is retried when the phone says it is offline. The Route finder and the name searches never retry. The nearby map retries once after a database timeout.
- **A failed read** always becomes an error the screen can show. An empty list means there is nothing there.
- **Partly offline.** `useRoutesByIds` returns the climbs the phone holds. With `partialIsFailure` it fails instead unless every climb is there, and hands over what it has as `partialRows`, so a screen can say "Couldn't load" for the rest.
- **Large downloaded areas.** Over 2,000 climbs, the Route finder asks the database first even when the state is downloaded, because scanning that many on the phone is slow.
- **Long lists.** The database answers 1,000 rows at a time; the browsing lists keep asking until the last page.
- **Short searches.** One or two letters only match the start of a climb's name. The whole-catalog area search needs 2 letters, places need 3, towns need 2.
- **Nicknames.** "rrg", "nrg", "jtree", "hcr", "lcc", "bcc" and "shawangunks", typed on their own, search the full name in the whole-catalog area search.
- **Spellings.** "Mt", "Mount" and "Mtn", accents, apostrophes and "N.E." are treated as the same words.
- **Map box limits.** Nearby areas: the 500 with the most climbs, and `capped` says so. The total is a second question; if it fails the total is left out. Nearby peaks: 400. Drier peaks: 1,000, and a full box is an error rather than a partial comparison. Footprint: 1,000 points.
- **Setup ideas** look about 50 miles each way from the home town (0.75 of a degree of latitude), at the 60 busiest peaks and crags with a matching kind of climbing, one climb per area.
- **Crag guide limits.** 300 areas, 1,500 climbs, 60 topos.

## Rules

- Anyone, signed in or not, can read areas, climbs and towns. No policy lets the app write them directly.
- The home state comes from the profile's home area, else the saved zip, else the browser's time zone. It only decides the order among equal matches. The time zone never leaves the browser.
- A climb that is gone throws "That climb is no longer in the catalog".
- `dbRouteToCamel()` drops or repairs what must not be shown:
  - a class grade (1st to 4th) on a sport, trad, top rope or boulder climb is shown as no grade;
  - a stored track that is only the waypoints joined up is dropped, with its elevation profile;
  - bail points are removed from the waypoints;
  - a stock filler sentence in the approach or descent counts as nothing on file;
  - prose stored where a pitch list belongs is moved to the beta text;
  - with no rack list, the gear list is used.
- Only a crag passes its parking or walk-in down to a wall. The search stops at the first area above that is not a crag, and a parking note and its pin always come from the same area.

## Reads and writes

Everything here is a read.

- `areas` and `routes`: all of the above.
- `places`: the town catalog, for the home city box and setup.
- `profiles`: the climber's own `location`, for the home state.
- The climber's saved zip, through `useMyZip()` in `lib/db-profile.js`.
- `climb_logs`: which climbs in a printed guide the climber has logged.
- `topos` and `topo_lines`: visible topo photos and their lines, for the printed guide.
- The `topo-photos` file store: the web address of each topo photo.
- Sign-in accounts: `supabase.auth.getUser()`, to know whose home state to read.
- Database functions: `routes_in_subtree`, `routes_in_subtree_count`, `areas_in_subtree`, `search_names_fuzzy`, `places_search`, `area_point`, `routes_with_named_lists`, `state_classics`.
- The phone's own store, through `lib/offline.js`.

No background function is called and no outside service is used beyond the app's own database and file store.

## What else changes

Nothing is written, so nothing else changes in the database. On the phone, two things follow a read:

- The answers above are saved for the next visit.
- After a new climb is approved on the Review desk, `preferNetworkReads()` in `lib/db-shared.js` stops the phone's copy being used first for the rest of that visit.

A read that fails after its retries is reported to the team by `lib/errorReport.js`.

## Limits and known gaps

- The Route finder's star filter keeps climbs that have no rating.
- `useNearbyPeaks` stops at 400 rows and does not say when it was cut.
- `useRoutesByIds`, `useScopedWishlistRoutes`, `useAreaNamesByIds` and `useAreaPeakElevationsByIds` send every id in one question. Looks wrong: they are not split into batches as `useAreaCardsByIds` is, so a very long list makes one very long web address and more than 1,000 answers would be cut without a word (`lib/db-catalog-more.js` lines 710 and 758, `lib/db-catalog.js` lines 140 and 162).
- In the place search, the extra "name contains these words" question is allowed to fail silently: the rest of the results still show.
- In the climb search, the question about the climber's home state also fails silently.
- Not confirmed: how often a real climber's list is long enough to reach those limits.

## Where the code is

- `lib/db-catalog.js`: `useAreaChildren()`, `useAreaRoutes()`, `fetchAreaRoutes()`, `fetchRouteRow()`, `useArea()`, `useAreaCardsByIds()`, `CATALOG_STALE_MS`.
- `lib/db-catalog-more.js`: `useSubtreeRoutes()`, `useAreaSearch()`, `searchCatalogAreas()`, `useNearbyAreas()`, `useRoutesByIds()`, `fetchCragGuide()`.
- `lib/db-route-row.js`: `dbRouteToCamel()`.
- `lib/db-search.js`: `searchRoutesFor()`, `findPlaces()`, `useMyHomeStatePaths()`.
- `lib/db-shared.js`: the typing delay, phone-first and network-first reads, and paging.
- `lib/search.js`: spellings and nicknames. `lib/areaInherit.js`: `upCragFacts()`. `lib/offlineRows.js`: the full list of columns a climb is read with. `lib/offlineStore.js`: the phone's copy.
- `lib/db.js`: the one place the rest of the app imports all of this from.
