# App frame

The frame is what every screen runs inside: the code that starts the app, moves between screens, holds the shared information and catches failures.

## What it does

- Shows a splash screen while the app loads.
- Starts the app, the sign-in listener and the data cache.
- Switches between tabs and opens climbs.
- Keeps the phone's back button working inside the app.
- Contains a crash to one section and reports it.
- Gives every save the same "change, send, undo if it failed" steps.

## Step by step

Starting:

1. `index.html` shows the splash. If the app's main file fails to load, it reloads once; if that fails too it says "ClimbMatch could not load. Check your connection, then reload the page."
2. `main.jsx` starts crash reporting and creates the data cache.
3. If another website has put the app inside a frame, only "ClimbMatch can’t be used inside another website." and a link are shown.
4. The last visit's public catalog is restored from the phone, waiting at most 150 ms.
5. The app is drawn inside `AppErrorBoundary` and the sign-in provider.
6. About 1.5 seconds after load, other screens are fetched in the background, unless offline or data saving is on.
7. On the published site the service worker (`public/sw.js`) is registered.

Moving around:

1. `App` in `ClimbMatch.jsx` keeps one value, `tab`, naming the screen. It starts on Home (or the tab you had, if it is reloading after an update).
2. The bottom bar is Home, Climbs, Crews, Logbook, Ranks, Profile. Find and Groups are screens off the bar.
3. `openRoute()` opens a climb, remembers the one you came from and records that you viewed it.

Changing account:

1. Signing in, signing out or switching account empties everything `App` holds about a climber: profile, photos, availability, résumé, objectives and lists, groups, crews, logs, friends and messages.
2. It forgets a switch just tapped (*List me in partner browse*, *Show my photos on my profile*, a group's notification level), so the next account sees its own stored answer.
3. On the way out it also closes screens left open on something of that account, such as a chat, a group page or the profile editor.
4. Signed out, My Objectives shows the lists a guest kept on this device, if there are any.
5. Signed in, the new account's own rows are then read.

Saving:

1. `saveChange()` changes the screen first.
2. It sends the write.
3. If it fails, it undoes the change and says "Couldn’t … — try again." (or "check your connection"), adding the database's own reason when it was written for climbers.
4. A successful write refreshes the cached lists that read that table.

## States and edge cases

- **Data freshness.** An answer under 1 minute old is not fetched again. Unused answers are kept 30 minutes. The saved catalog is used for up to 24 hours, at most 200 entries, public data only, and is dropped on a new release.
- **Retries.** A failed read is retried up to 3 times; none when the phone is offline or the request timed out.
- **Deadlines.** A request is given up after 25 seconds, a file upload after 3 minutes. Sign-in calls have no deadline.
- **After an update.** A screen whose file is gone reloads the page, once within 30 seconds.
- **A crash in a section** shows a card for that section; the header and bar stay. A crash above that shows "This screen hit a bug" with a Reload button.
- **No database settings** (a developer build): the app uses built-in sample route data.
- **A guest after a sign-out.** What a guest saves is kept on this device again as soon as the account's lists have been emptied, never before. A late answer to one of the account's saves is ignored.
- **A downloaded state** that is fresh is read from the phone first.

## Rules

- Personal data is never saved in the restored catalog cache.
- Crash reports hold the message, stack, page path (no query), build, browser and screen name; at most 10 per visit, each message once. No signal is not reported.
- Screens read and write through `lib/db.js`, which re-exports the `lib/db-*.js` files.
- State belongs to React hooks. `App` also copies some of it onto the shared `ME` object.

## Reads and writes

- Profiles: the frame reads the signed-in climber's profile through the data layer.
- Live channels: listens for live changes.
- Errors go to the database function `file_app_error`.
- On the phone: the sign-in session (`climbmatch-auth`), the query cache (`climbmatch-qcache`) and the service worker's file cache.

## What else changes

Every screen depends on this part. The desk's map attributes crashes with no known screen to it.

## Limits and known gaps

- `App` is one very large component: about 2,000 lines in `ClimbMatch.jsx` with roughly 300 pieces of state.
- A stall of 2 seconds or more is reported only where the browser can measure it (not Safari).
- Crash reporting is best effort; a report may not arrive.

## Where the code is

- `main.jsx` – start-up, cache settings.
- `ClimbMatch.jsx` – `App`; `ClimbMatchCore.jsx` – shared constants and helpers.
- `AppErrorBoundary.jsx`; `lib/SectionErrorBoundary.jsx`.
- `lib/db.js`, `lib/db-shared.js` – the data layer and `deviceFirst()`, `allRows()`.
- `lib/supabase.js` – the database client; `lib/queryClientRef.js` – `invalidateKeys()`, `patchQueries()`.
- `lib/save.js` – `saveChange()`; `lib/errorReport.js` – `reportError()`.
- `EnrichmentPanels.jsx` and `enrichment-db.js` – extra route-page panels and data.
- `src/components/BadgeEarnedMoment.tsx`, `src/components/CrowdsPanel.tsx`, `src/components/DiscussionLink.tsx`, `src/components/PeakMetadataPanel.tsx` – badge sheet, crowds panel, discussion link, peak facts.
- `src/AuthContext.tsx`, `lib/backButton.js`, `lib/chunkReload.js`, `lib/query-persist.js`, `lib/frameGuard.js`.
