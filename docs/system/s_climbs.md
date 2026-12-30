# Climbs and areas

This is the Climbs tab: the way from a country down to one wall, the page each area has, the search and filters, the map, and the areas you keep on your phone. Opening a climb leads to the climb's own page, which is a separate part.

## What it does

**The start screen** says "Browse by region, or open Route finder to filter every climb." Pick a country, then a state or province, from two lists or from the rows below. Rows sort *A to Z* or *Most climbs*, each with its number of climbs. It opens on the United States until you pick another country.

**On the phone** the start screen also has a search over what you have downloaded (*Areas* or *Routes*), *Near me*, and *Manage*. With nothing downloaded it says "Search works on the areas and climbs you've downloaded to this phone, with no signal. Pin a state to download it."

**An area's page** shows:

- Name, kind, "In season" or "Off season", number of climbs, height, rock and walk-in time.
- Buttons: *Save area* (or *Save peak*), *Log*, *Area tree*, *Print guide* (crags and walls) and *Fire map*.
- Any access or hazard warning on it or a place above it.
- *Route finder*, *Objectives* and *Map*. The *Objectives* button shows how many of your objectives are in this area and below it. Peaks have no *Map* button here.
- "Climbs to the summit" on the listed peaks whose routes are filed under their faces.
- The climbs, or the areas inside it.
- Description, area facts (rock, faces, elevation, walk-in, parking, season), and a chart of climbs by grade and type.
- Classic climbs, your saved climbs here and *Suggested climbs*, right above the list of areas, or after the climbs on a wall.
- Photos, *Getting there*, "Partners here", "Latest from this area", nearby peaks and top contributors.
- Links to add a climb or area, suggest an edit, say it is in the wrong place, or raise a warning.

**The climb list on a wall** sorts left to right, right to left, easiest, hardest, best, A to Z, Z to A, or by discipline. A star on each row saves it to your objectives.

**Route finder** searches every climb under the place you are in. Filters: discipline, grade range, stars, pitches, length, gain, round trip, peak elevation and prominence. On the website you can export what is loaded as a spreadsheet file.

**The map** shows areas as rings with their number of climbs. Search a town, county or zip, filter by type, change the base map, go full screen, or open 3D.

**Manage areas** downloads a whole state or province for use with no signal.

## Step by step

**Finding a wall.** Pick a state, then tap down through the areas. *Area tree* opens every area as a folding list with its own search. The path at the top takes you back to any step.

**Searching inside an area.** Type a name under *Areas* or *Routes*. Results come 40 at a time. When the word matches an area while you are in *Routes*, the page points you across.

**Filtering.**
1. Open *Route finder*. In a country or state it first asks "Pick an area in …", unless you type a name or set a peak height or prominence.
2. Press *Filters*. The button at the bottom counts what your choices would show.
3. Grades need a discipline first. Two disciplines must share a scale to be graded together.
4. Applied filters show as chips; tap one to remove it.
5. Results load 40 at a time with *Load more*. The finder remembers your search when you come back from a climb.

**Finding climbs near you.** *Near me* asks for your location and centers the map. Tap a ring for its climbs, or a joined ring to zoom in. Eight climbs show, with a link to all of them.

**Downloading a state.**
1. Open *Manage areas*. Signed in, press *Pin & download*; as a guest, *Download*.
2. "Saved for offline — N climbs across M areas". When signed in, the pin follows your account to your other devices.
3. *Update* fetches it again, and *Update all* does every one.
4. *Unpin* or *Remove* asks first, then deletes the copy.

**Listing yourself for partners.** *List me here* on the "Partners here" card makes you findable there. Saving an area does not.

**Suggesting a wall order.** Move climbs with the arrows or type a position, add a note of up to 400 characters, and send. "Nothing on the page has changed" until it is checked.

**Raising a warning.** Pick a kind (closure, nesting closure, loose rock, bad fixed gear, road or gate, other hazard), write 10 to 400 characters, and set an end date. It shows straight away and the Review desk checks it.

**Saying it is in the wrong place.** Write 10 to 400 characters and, if you know it, the right place. It waits for review.

**Adding a photo.** Pick one. It is cleaned, shrunk and shown. Your own photo can be captioned or removed; anyone else's can be reported.

**Printing a guide.** *Print guide* opens a page to print or save as a PDF.

## States and edge cases

- **Loading:** grey rows with words such as "Opening the page…" and "Finding climbs for you…".
- **An area will not load:** "Couldn't load this area — check your connection and try again." with *Try again*.
- **A link will not open:** "Couldn't open that page. Check your connection and try again.", *Try again* and *All areas*.
- **Loaded earlier but not now:** "Couldn't refresh just now — showing what loaded last."
- **An empty wall:** "No climbs here yet. Know one? Add it so the next climber finds it."
- **Filters match nothing:** "No climb here matches these filters." and *Clear filters*. Climbs with no grade, or no figure for a filter you set, are hidden, and the page says so. Unrated climbs still show.
- **Climbs with no place on the wall:** listed last, by name, with a line saying how many.
- **Warnings could not be read:** "Couldn't check for access warnings".
- **The map will not load:** "Map couldn't load. Check your connection." and the list below still works.
- **Location refused:** the map shows the reason. Sorting areas by distance says "Location is turned off for this site — allow it to sort by distance."
- **Guests** can browse, search, filter and download. Photos, warnings, wall orders, wrong place claims and partner listings ask them to sign in.
- **Offline:** downloaded states still browse and search. Pressing *Update all* says you are offline and that your saved areas still open.
- **A download fails:** "Download failed — …". A failed update keeps the old copy: "Your saved copy is still on this device."
- **Unsaving an area you are listed at:** the app reminds you that you are still listed.
- **The print page is blocked:** "Your browser blocked the print page — allow pop-ups for this site and try again".

## Rules

- "Latest from this area" is not shown on a country, a state, or an area that only groups others.
- Reported hazards count for 45 days.
- It shows 4 reports, then up to 14, then 10 more at a time to 100.
- A warning lasts 30 days unless you change it, and 180 at most.
- The photo strip holds 40. Nearby peaks lists 6, within about 35 miles, in a straight line.
- Classics show 5 first. Each suggestion group shows up to 5.
- Suggestions leave out climbs you have done and climbs graded X for poor protection.
- The map list shows the nearest 60 areas; the map draws the busiest 500 in view.
- Boulder problems are never part of a wall's left-to-right line.
- The order you pick for a list of areas is kept until the app is reloaded.
- Catalog reads are reused for 15 minutes; counts, classics and reports for 5.

## Reads and writes

**Tables:** `areas`, `routes`, `climb_logs`, `topos`, `contributions`, `content_reports`, `partner_areas`, `saved_areas`, `profiles` (your pinned states), `objectives`, `user_lists`.

**Database functions:** `routes_in_subtree`, `routes_in_subtree_count`, `areas_in_subtree`, `area_climb_stats`, `area_children_grade_counts`, `area_children_disc_counts`, `area_classics`, `area_logged_months`, `area_latest_reports`, `area_photos`, `area_warnings_at`, `my_profile`.

**What a climber sends** goes into `contributions` with its kind: `wall_order`, `area_warning`, `area_placement` or an area edit.

**Files:** area photos go to the `topo-photos` storage bucket.

**On the device:** downloaded states, saved climbs and their map pieces. State files come from the website itself, `states/index.json` and the files it names.

**Outside services:** OpenStreetMap's Nominatim finds towns and zip codes for the map. Map pictures come from the map tile services. A crag page asks for its weather early, so a climb's forecast opens faster.

## What else changes

- Saving a climb with the star adds it to Objectives, and to your partner matching.
- Saving an area adds it to the places your own partner search uses.
- Listing yourself shows you in Find to climbers searching that area.
- A downloaded state is what phone search looks through, here and with no signal.
- An approved order, edit or new climb from the Review desk appears here.
- A trail approved for a crag shows under *Getting there*.
- Units and dates follow Settings.

## Limits and known gaps

- Phone search on the start screen covers downloaded places only.
- Export gives only the results loaded so far, and says how many.
- A wall with too many climbs cannot be sent as one order: "This wall has too many climbs to send as one order. Tell us through Feedback instead."
- The town search covers the United States and Canada only.
- *Suggested climbs* starts folded.
- `src/components/YourPlacesPage.tsx` is filed under this part but is drawn by partner search in Find. `src/components/AreaTree.tsx` is used only by a build with no database.
- Not confirmed: how many states the nightly files cover at any moment.

## Where the code is

- `src/components/RoutesTab.tsx`, `lib/DbAreaBrowser.jsx`: the tab and moving between its screens. `lib/climberCtx.js` hands them your saved and done climbs.
- `src/components/StatePicker.tsx`, `src/components/DownloadedSearch.tsx`: the start screen.
- `src/components/AreaPage.tsx`, `lib/AreaPageSections.jsx`, `src/components/AreaActionRow.tsx`: an area's page.
- `src/components/AreaGettingThere.tsx`, `src/components/AreaPhotoStrip.tsx`, `src/components/NearbyPeaks.tsx`, `lib/nearbyPeaks.js`: parking and walk in, photos, nearby peaks.
- `src/components/AreaLatestReports.tsx`, `src/components/AreaReportsLine.tsx`, `lib/areaHazards.js`, `lib/areaScope.js`: reports.
- `src/components/ClassicsList.tsx`, `src/components/SummitBriefing.tsx`, `lib/usePeakFaces.js`: classics, the summary of a peak's routes, and climbs to a summit.
- `src/components/SavedHereList.tsx`, `src/components/ObjectivesPanel.tsx`, `src/components/DbSuggestedClimbs.tsx`: your climbs and suggestions.
- `src/components/RouteFinderPanel.tsx`, `src/components/RouteFinderInline.tsx`, `src/components/FinderTableHead.tsx`, `src/components/RouteRow.tsx`, `lib/csv.js`: Route finder.
- `src/components/DbSearchSplit.tsx`, `src/components/DbAreaTree.tsx`, `src/components/AreaTree.tsx`: search and the area tree.
- `src/components/NearMePanel.tsx`, `src/components/MapAreaClimbs.tsx`, `src/ringLayout.ts`: the map.
- `src/components/ManageAreasSheet.tsx`, `lib/SaveMapOffline.jsx`: downloads.
- `src/components/PartnersHereCard.tsx`, `src/components/AddHereFooter.tsx`, `src/components/WallOrderSuggest.tsx`, `src/components/YourPlacesPage.tsx`: partners, adding and suggesting.
- `lib/disciplines.jsx`, `lib/areaDiscLabel.js`: names of the kinds of climbing.
