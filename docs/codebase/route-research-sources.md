# Route research sources

Use sources according to the facts they can support. Keep URLs and evidence in the private research ledger. Route copy must be original and must not include citations.

## Current access and rules
- City of Scottsdale Pinnacle Peak Park page for climbing permission, parking, trailheads and park rules. https://www.scottsdaleaz.gov/parks/find-a-park/pinnacle-peak-park
- Arizona State Land Department for trust-land access and permits. https://land.az.gov/
- USDA Forest Service Tonto National Forest for forest roads, closures and permits. https://www.fs.usda.gov/tonto
- Arizona State Parks for park hours, access and closures. https://azstateparks.com/
- Relevant National Park Service park page for climbing rules, closure notices and hazards. https://www.nps.gov/
- Access Fund Arizona page and linked local climbing organizations for access status and stewardship. https://www.accessfund.org/what-we-do/where-we-work/arizona
- Tucson Climbers Coalition for southern Arizona access and stewardship. https://tucsonclimbers.org/

## Areas and routes
- TheCrag Arizona for area hierarchy and route inventory. Check each detail and date. https://www.thecrag.com/en/climbing/united-states/arizona
- Mountain Project for route descriptions and area reports. Access varies. An area page may return a sign-in shell with no usable detail.
- SummitPost for mountaineering context, outside the current crag-focused scope.
- A page that refuses a script or draws its text with JavaScript (theCrag, SummitPost) can be read with `npm run scrape -- <url>`, which falls back to Firecrawl ([scraping.md](scraping.md)).
- 27 Crags must be checked per destination. The attempted Arizona landing page returned a missing page.

## Guidebooks and archives
- Internet Archive advanced search can locate older guidebooks and documents. https://archive.org/advancedsearch.php
- Search located *Phoenix Rock II: Central Arizona Granite* (1996) and *Weekend Rock Arizona* (2006). Both catalog records are marked access-restricted. Use only if lawfully available to read. Treat access, hardware and condition details as historical.
- Library catalogs, publisher pages and previews can identify newer editions. Never infer book contents from a title or search snippet.

## Use
Prioritize official land managers for current access, closures and permits. Use climbing databases and accessible guidebooks for route features, grades, protection and descent. Date evidence for changeable information. Recent local reports can clarify current conditions. Treat a database page and its comments as one publisher. Leave unsupported facts blank.

## Mapping, geology and conditions

- OpenStreetMap — map context and road/trail geometry. Verify the feature against the exact crag; mapped lines can be informal or outdated. https://www.openstreetmap.org/
- Arizona Geological Survey — statewide geology publications and maps for lithology context. Do not use regional geology to assert the rock at an individual route without a location match. https://azgs.arizona.edu/
- USGS 3DEP and topo products — useful elevation and terrain references when their services are reachable. Current automated requests received access denials, so verify access in a browser before relying on them.
- National Weather Service Phoenix — forecast and weather alerts. The tested endpoint blocked automated requests, so use a currently accessible official product when checking live weather.
- Arizona Game and Fish seasonal closure pages — potential raptor closure information. The tested path was missing. Find the current official closure page or district notice before making a closure claim.
