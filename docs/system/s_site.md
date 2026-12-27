# Website area pages

These are plain web pages, one per climbing area, that a search engine can read. The app itself opens on a sign-in screen, so without them nobody could find an area through a search. They are made fresh each time the site is published.

## What it does

**An area page** shows, from top to bottom:

- The path to it, such as state, region and crag. Each step is a link when that place has a page.
- Its name and one sentence of numbers: how many climbs, of which types, and the lowest and highest rope and boulder grades.
- A button, *Open <area> in ClimbMatch*, with the line "Conditions, the map, photos, partners and every climb."
- **About**: our description, when there is a real one.
- **Area facts**: rock, faces, elevation, prominence, walk in, parking, season and location. A fact we do not hold is left out. A walk of zero minutes reads "Roadside". A rough location says "(approximate)".
- **Getting there**: the parking note and the walk in.
- **Areas at** this place, biggest first, each with its number of climbs.
- **Climbs**: a table of climb, grade, type, stars, length and, when needed, which wall it is on. Every name opens the climb in the app.
- **The routes**: when there are 8 climbs or fewer, each climb's own write-up.
- **More at** the place above: up to 14 neighbours.

**The front page**, `areas/`, lists every state and province by country with its number of climbs.

**The sitemap** is the list of all these addresses that search engines ask for.

## Step by step

1. Each night a job writes offline state files from the catalog. See `scripts/build-state-snapshots.mjs`.
2. A change merged to the main branch starts the publish job, `.github/workflows/deploy.yml`. It can also be started by hand.
3. The publish job fetches the newest saved state files and builds the app.
4. It then runs `scripts/build-area-pages.mjs`, which reads those files and nothing else.
5. The script decides which places get a page, writes the pages, one shared style file and the sitemap files into the site, and prints how many it made.
6. Everything is published together.

**A visitor's path.** A search result opens an area page. *Open <area> in ClimbMatch* goes to the app with `?area=` in the address, and a climb's name goes there with `?route=`. The app reads the address, clears it from the bar, and opens that page.

## States and edge cases

- **No state files.** The script writes nothing and ends without an error. The app is still published.
- **The script fails.** The publish job prints the warning "area pages were not built; the app publishes without them" and carries on. Until the next good publish, some or all of the area pages are missing.
- **A newer change is already merged.** The publish job skips the build, so the pages come from the later run.
- **A small place with no description.** It gets no page. Its climbs are listed on the page above it, and its name appears there without a link.
- **A place with no climbs.** It is left out of its parent's list.
- **A long list.** A table shows 60 climbs and says "Showing 60 of N climbs. The rest are in the app." A place with more than 400 areas inside it says how many more are in the app.
- **No description.** The page's search summary is built from its numbers and rock instead.
- **On a phone.** The stars, length and wall columns are hidden to fit.
- **Guests.** These pages need no account. The app they lead to opens on its own sign-in choice.

## Rules

- A place gets a page when it is a state or province, or has a real description of at least 160 characters and at least 1 climb, or has at least 20 climbs beneath it.
- A description does not count as real when it holds filler: talk of what is not known, stock advice, or the name of a website.
- A climb's write-up is used only when it has at least 120 characters, no filler and no mention of a source. It is cut at 700 characters, at the end of a sentence.
- The table lists the area's own climbs first, then those of places too small for a page, then the best of the rest by stars and name.
- The search summary is at most 300 characters. The one used when the page is shared is at most 160.
- Heights and lengths are given in feet and metres.
- A sitemap file holds at most 40,000 addresses; more go into another file. No "last changed" date is given, because the catalog keeps no reliable one.
- Links into the app are marked "nofollow", so search engines stay on the plain pages.
- Each page carries hidden structured facts for search engines: its place in the path, its name, description and position.

## Reads and writes

**Reads.** The offline state files in the `state-snapshots` folder: `index.json` and one or more compressed files per state. Their contents come from the catalog tables `areas` and `routes`. The script never contacts the database.

**Writes**, into the published site:

- The front page, at the address `areas/`.
- One page per place, at `areas/<area>/`. The last part is the area's id with hyphens.
- One shared style file, `a.css`, in the same folder.
- `sitemap.xml`, `sitemap-pages.xml` and `sitemap-areas-1.xml` onward.

**Outside services.** GitHub Pages serves the files. Nothing else is contacted.

**Settings when run by hand.** `--snap` (where the state files are), `--out` (where to write), `--site` (the site's address) and `--states` (only some states).

## What else changes

- A corrected description, grade or parking note reaches these pages only after the next nightly file and the next publish.
- Giving an area a real description can give it a page of its own, and takes its climbs off the page above.
- Moving or renaming an area changes the pages above and beside it. A new id changes the address, and the old address stops working.
- The front page of the app links to `areas/` for browsers that run no scripts.

## Limits and known gaps

- The pages can be a day or more behind the app.
- There is no redirect from an old address to a new one.
- The site has no `robots.txt` file, so search engines are not told where the sitemap is. It has to be given to them by hand.
- Photos, warnings, trip reports and conditions are not on these pages.
- Not confirmed: whether the sitemap has been handed to Google, and how many pages it has read.

## Where the code is

- `scripts/build-area-pages.mjs`: builds the pages and the sitemap.
- `scripts/lib/area-filler.mjs`: the test for filler text.
- `scripts/build-state-snapshots.mjs`: makes the state files the pages are built from.
- `.github/workflows/state-snapshots.yml`: the job that makes them.
- `.github/workflows/deploy.yml`: the publish job, with the step "Build the area pages and the sitemap".
- `ClimbMatch.jsx`: opens an area or climb from the address.
- `index.html`: the link to `areas/` for browsers without scripts.
