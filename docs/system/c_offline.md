# Offline maps and catalog

This is the code that keeps ClimbMatch working with no signal. It stores whole states of climbs, single saved climbs with their maps and photos, and the app's own files on the phone. It also remembers public catalog pages between visits so the app opens faster. There are four files: `lib/offlineStore.js`, `lib/offlineTiles.js`, `lib/query-persist.js` and `public/sw.js`.

## What it does

**`lib/offlineStore.js`: the phone's own store.** Screens reach it through `lib/offline.js`, which loads it on first use. The database on the phone is called `climbmatch-offline`.

- State downloads: `downloadStateOffline()`, `removeStateOffline()`, `offlineDownloads()`, `refreshDownloadedStates()`, `isFreshLocalArea()`, `localSubtreeRouteCount()`, and `registerStateExtras()`, which hands over the readers for corrections and reports.
- Browsing a download: `offlineStates()`, `offlineArea()`, `offlineAreaChildren()`, `offlineAreaRoutes()`, `offlineAreasByIds()`, `offlineAreaNamesByIds()`, `offlineAreaTrailsByIds()`, `offlineSubtreeRoutes()`, `offlineSubtreeRouteCount()`, `offlineAreaSearch()`.
- Searching all that is on the phone: `warmDeviceSearch()`, `deviceSearchScope()`, `deviceAreaSearch()`, `deviceRouteSearch()` (40 results unless asked otherwise).
- Saved climbs, called the "pack": `packRouteOffline()`, `savePackSnapshot()`, `unpackRouteOffline()`, `packedRouteIds()`, `packMeta()`, `packMetaStrict()`, `offlineRoutesByIds()`, `offlinePackContribs()`, `offlinePackReports()`, `offlinePackTracks()`, `offlinePackArea()`, `offlinePackSiblings()`, `offlinePackRouteAreaRow()`, `offlinePackProfiles()`.
- Photos and topos: `saveMediaOffline()`, `removeMediaOffline()`, `savedMediaList()`, `mediaObjectUrl()`, `offlineSavedTopos()`.
- Saved areas: `savedAreaIds()`, `saveAreaIds()`, `savedAreasSynced()`.
- Target days for objectives: `savedObjDates()`, `saveObjDates()`, `objDatesSynced()`, `markObjDatesSynced()`, `saveUnsentObjDates()`, `dropUnsentObjDates()`, `deviceTargetDayState()`.
- Float plans, kept only on this phone: `savedFloatPlan()`, `saveFloatPlan()`, `listFloatPlans()`, `deleteFloatPlan()`.
- Your trip plans: `cacheItineraries()`, `cachedItineraries()`.

**`lib/offlineTiles.js`: the map.** Maps are made of small square pictures called tiles. It saves the tiles around a climb's way in (`saveRouteMapOffline()`), removes them (`removeRouteMapOffline()`), reports on them (`routeMapInfo()`) and hands one to the map (`offlineTileUrl()`). `routeMapLines()` and `routeTileKeys()` work out which ground; `offlineLayerFor()` picks satellite or topo.

**`lib/query-persist.js`: the last visit's pages.** `restoreQueryCache()` brings back public catalog answers when the app starts. `persistQueryCache()` saves them. `isPersistedQuery()` says which count.

**`public/sw.js`: the service worker.** This is a small helper the browser keeps running. It keeps a copy of the app's own files so the app opens with no signal. It also shows phone notifications (see that page).

## Step by step

**Downloading a state.**

1. The app looks for `states/index.json` on its own site, a list of files built each night. It is used only if under 3 days old.
2. Every part of the state's file is fetched and read through before anything on the phone changes. The number of climbs must match the list.
3. The rows are written: areas, climbs, corrections, public trip reports and reporters' public names.
4. The state is marked complete.
5. With no good file, the app pages the state from the database: 500 areas at a time, then climbs from 100 areas at a time in pages of 200, with up to 5 reports a climb. A page that times out is tried 4 times, after waits of 1, 2 and 4 seconds.

**Refreshing.** At the app's start, each downloaded state is renewed once the nightly file is 36 hours newer than the copy. This is skipped with no signal or when the phone asks to save data. New rows go over old ones and leftovers are removed last, so a refresh that dies halfway keeps the old copy.

**Saving one climb.**

1. The climb's row is stored.
2. A snapshot goes beside it: corrections, 20 reports, tracks, the area and its other climbs.
3. Photos (the newest 40) and topos follow, then the map.
4. The map covers 1 kilometre either side of the way in, or 2 kilometres around a climb with only one known point. It is at most 1,500 tiles for each of two layers, fetched 6 at a time, 20 seconds each, two tries.
5. If the map or photos fail, the climb is still saved, and the result says how much landed.

**Opening with no signal.** The service worker serves the app's files. A read first tries the network, fails, and falls back to the phone's copy.

**Remembering catalog pages.** Two seconds after a public answer changes, up to 200 are saved. At the next start they are restored if under 24 hours old and from the same version of the app. The first screen waits 0.15 seconds for this at most. Restored answers keep their real age, so old ones are read again.

## States and edge cases

- **Half-finished downloads** are never shown. A first download that fails is removed.
- **Fresh copy first.** A complete state saved in the last 3 days answers the Climbs tab without asking the database. An older one is used only when the network fails.
- **Failed or empty.** Readers answer "nothing stored" separately from "no match", so a filter with no results is not shown as a failure, and a missing copy leaves the network error in place. `packMetaStrict()` throws when the phone's store cannot be read; `packMeta()` gives an empty list.
- **Two copies of one climb.** The newer of the saved climb and the state download is used.
- **Age.** Saved corrections, reports and tracks carry the time they were read, so the page can say how old they are.
- **Full phone.** "Not enough device storage for … — free some space and try again".
- **Private window.** "This browser won’t keep images — a private window doesn’t store them".
- **Past the last zoom.** Saved tiles stop at zoom 16. Closer views use an enlarged piece.
- **Another tab on an older version** makes the store refuse, and a later try can succeed.
- **After a new release.** The helper drops old files and fetches the new ones. A tab left open can still get its old screens from the copy.
- **Guest.** Downloads and saved climbs work without an account. Saved areas, target days and float plans go under "anon".

## Rules

- Only USGS maps are saved, because they are free to copy. The tiles of the usual online maps are not saved.
- Remembered catalog pages hold public data only, from a fixed list of 11 kinds. Messages, crews, logs and profiles are never on it.
- Saved areas, target days, float plans and trip plans are kept under the account's id. Signing in as someone else does not show them.
- State files hold public trip reports only.
- A float plan's "checked in" mark is not stored, so an old trip never reads as safe.
- The helper skips other sites, except the Leaflet map files. It also skips the state files and the Review desk.

## Reads and writes

| Place | Use |
|---|---|
| `areas`, `routes` | The live download, and one climb's row |
| The app's own `states/` files | The nightly download |
| USGS National Map (`basemap.nationalmap.gov`) | Satellite and topo tiles |
| Cloudflare's library site (`cdnjs.cloudflare.com`) | The Leaflet map files, kept by the helper |
| The address of each photo or topo | Fetched once when saved |
| On the phone: `climbmatch-offline`, `climbmatch-tiles`, `climbmatch-qcache`, and the file cache `climbmatch-shell-v1` | The four stores |

Corrections, reports, tracks and names come through readers in other `lib/db-*.js` files. For notifications the helper also reports to the `send-push` background function. Nothing here writes to the server's database or a file store.

## What else changes

- Removing a saved climb deletes its tiles, except those another saved climb needs, and the photos that came with it. A photo saved by hand stays.
- Climbs, areas, reports and saved topos fall back to these copies across the app.
- Saving anything asks the browser to keep the store for good. The browser may refuse.

## Limits and known gaps

- Looks wrong: `lib/offlineStore.js:108`, `idbPutAll()` waits for "done" or "error" but not for "aborted" (nor do the delete helpers at lines 119, 129 and 144). A phone that runs out of space as the write is being finished can abort it with no error, so the save would wait for ever and the "Not enough device storage" message would not show. `lib/offlineTiles.js` does handle this.
- USGS maps hold little or nothing outside the United States, so a climb in Canada keeps its page without a map.
- No forecast is saved.
- Photos are not part of a state download.
- A state download made when corrections or reports could not be read says so, and those parts show as "couldn't load" offline.

## Where the code is

- `lib/offlineStore.js`, `lib/offlineTiles.js`, `lib/query-persist.js`, `public/sw.js`: this part.
- `lib/offline.js`: the door to the store. `lib/offlineRows.js`: matching and shapes.
- `lib/db-logs.js`: `packRouteWithSnapshot()`. `lib/db-shared.js`: `orOffline()`, `orOfflineExact()`, `deviceFirst()`.
- `lib/SaveMapOffline.jsx` and `src/components/SaveOfflineChip.tsx`: the buttons.
- `scripts/build-state-snapshots.mjs`: the nightly files. `main.jsx`: starts the helper and restores the pages.
