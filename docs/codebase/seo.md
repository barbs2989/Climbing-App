# Search engines: what the website gives them, and what is still owed

Read this before touching `scripts/build-area-pages.mjs`, the sitemap, a page title or description,
or before writing text into the catalog "for SEO".

## The problem this solves

Inside the app a climbing area has no address: the Climbs tab keeps where you are in memory, and the
app opens on a sign-in screen with *View as guest*. Google's crawler does not tap buttons, so until
2026-12-25 none of the catalog's researched area descriptions (about 24,600 of them) could be found
from a search, however good the text was. Descriptions were never the missing piece. Addresses were.

## What is built

`scripts/build-area-pages.mjs` runs in `deploy.yml` after the app is built. It reads the nightly
offline state files (`state-snapshots/`, no database) and writes into `dist/`:

| Output | What it is |
|---|---|
| `areas/index.html` | every state and province, with climb counts |
| `areas/<slug>/index.html` | one page per area worth a search result (about 19,500) |
| `areas/a.css` | their one stylesheet |
| `sitemap.xml`, `sitemap-pages.xml`, `sitemap-areas-N.xml` | the list of those pages |

Each area page carries, already in its HTML: its own `<title>` (name, parent, state; a peak's
elevation), a description (the area's text, else one sentence of its own numbers), a canonical
address, breadcrumbs (visible, and as `BreadcrumbList` data), `Place` / `Mountain` data with the
coordinates, the description, the area facts, getting there, the areas under it, its climbs (name,
grade, type, stars, length), each climb's own write-up where there are eight climbs or fewer (a peak
and its routes), and its neighbours under the same parent. *Open in ClimbMatch* goes to
`?area=<id>`, which the app reads at load the way it reads `?route=` (`ClimbMatch.jsx`,
`openAreaById`).

`<slug>` is the area id with hyphens for underscores. The site's public address is ONE constant in
the script (`SITE`, or `--site` / `SITE_URL`): when the site moves to its own domain, change it there.

### Which areas get a page, and why not all 68,000

A page is written for every state and province, for an area with a real description (160+
characters, no filler) and at least one climb, and for any area with 20 or more climbs under it. A
smaller place is named on the page above it, and its climbs are in that page's table.

That is deliberate. Google's spam policy names "scaled content abuse": many pages generated mainly
to rank, "no matter how it's created". Its crawl-budget guidance prefers not creating a thin page
over creating it and marking it `noindex`. Mountain Project gives a one-problem boulder its own URL
with the same stock description as every other page, which is the thing not to copy. So:

- **Do not write a template sentence into `areas.blurb` to "give every page a description".** The
  page already prints the counts and grades from live data; a sentence repeating them adds nothing,
  goes stale, and is exactly the scaled filler the policy describes. The answer to "do all area pages
  need a description for SEO" was researched and is **no**: describe the places there is something
  true to say about, busiest first, and let the small ones live on their parent's page.
- **Filler is not a description.** `scripts/lib/area-filler.mjs` lists it (a sentence about what is
  not recorded, stock advice that fits any crag, talk of "listed" or "recorded" climbs, a named
  source). Text matching it is left off the website's pages and does not earn an area a page.

### Rules carried over from the app

No source is named, no emoji, every sentence comes from our own columns, and heights are given in
feet and metres (a static page cannot read a climber's unit setting). Links to `?route=` and
`?area=` are `rel="nofollow"`: they open the app, which has nothing for a crawler to read.

Guard: `npm run check:area-pages` (in build; notes in `docs/guards/infrastructure.md`). To build the
pages by hand: download the state files from `<site>/states/` into a folder, then
`node scripts/build-area-pages.mjs --snap <folder> --out <folder>`.

## What the research found (2026-12-25)

Sources: Google Search Central's documentation (JavaScript SEO basics, spam policies, sitemaps,
title links, snippets, structured data gallery, site names, crawl budget), GitHub Pages limits, and
the pages of the sites that turn up for peak, route and crag searches.

- **Who turns up.** Over twelve searches of the kind a climber types (a named route on a named
  peak, a crag, a region), Mountain Project appeared in all 12 and SummitPost in 10, then The
  Mountaineers (7), The Outbound (6), Wikipedia, guide companies and Outdoor Project (4), NPS (3).
  Peakbagger, AllTrails and PeakVisor did not appear for those searches; PeakVisor and Wikipedia do
  for minor peaks. (A web search tool, not Google's own ranking: presence, not position.)
- **What those pages share.** Every one is ready-made HTML at a stable address with an id or slug.
  Titles carry the name, the kind of place and the state. Breadcrumbs and a dense set of links:
  parent, children, siblings, nearby. Headed sections (overview, getting there, routes, season, red
  tape, camping). Long first-hand text, photos with captions, dates and reports.
- **What does NOT carry them.** Mountain Project and SummitPost use the same boilerplate meta
  description on every page, and SummitPost has no structured data at all. Content, links and age do
  the work.
- **Structured data.** `BreadcrumbList` is the one type that changes how a result looks. `Place`,
  `Mountain` and coordinates are informational. Star-rating markup is not for places we rate
  ourselves, and Mountain Project's `LocalBusiness` on a rock climb is not worth copying.
- **Sitemaps.** 50,000 addresses or 50 MB a file; a sitemap in a folder covers that folder; no
  `lastmod` unless it is verifiably right (the catalog keeps no per-area change date, so none is
  written). `robots.txt` only counts at the root of the host, which a GitHub Pages project site
  cannot serve; with none, everything is allowed, and the sitemap is handed over in Search Console.
- **Hosting.** A github.io project path can be indexed, but Google does not give a site name to a
  sub-folder, and the address is not ours to keep. GitHub Pages allows 1 GB a site; the area pages
  are about 200 MB.

## The copy check on area descriptions (2026-12-26)

The owner's note also asked that no description is copied from a web page. What was measured:

- 24,642 areas have a description. 19,280 came out of research batches whose sources were checked
  when they were written (a sample of 374 re-checked: 1 shared run, reworded). 5,362 had no batch
  file behind them (Washington 2,438, Colorado 2,472, Arizona 383, the rest scattered).
- `scripts/oneoff/area-blurb-source-audit.mjs` took the 3,357 of those with 20 or more words, found
  the page each most plausibly followed, and compared them with `scripts/lib/source-overlap.mjs`
  (a shared run of 8 words is a copy). 2,951 had a page to compare; **406 had none and are not
  counted as clean**. 34 shared a run of prose, 9 shared only a run of names and numbers (exempt:
  a list of names cannot be reworded) and 1 shared three or more 6-word runs.
- A separate read by hand of 109 found 12 copied and 21 that followed a page sentence by sentence
  without sharing 8 words, which the mechanical check cannot see.
- All of them were rewritten in our own words, keeping the facts: `audits/area-pages/copy-reword/`
  (`r01` 34 descriptions, `r02` 32), checked by `validate.mjs` there against the same pages, and
  written with `audits/area-pages/filler-cleanup/apply.mjs --dir audits/area-pages/copy-reword`.

What this does not prove: the 2,005 shorter descriptions (under 20 words) were not compared, and a description that paraphrases a page closely without
an 8-word run is only caught by reading it.

## Still owed

**Only the owner can do these (accounts):**

1. **Google Search Console**: add `https://barbs2989.github.io/Climbing-App/` as a URL-prefix
   property, verify it, and submit `sitemap.xml`. Until then Google has no reason to find the pages.
   The same sitemap can be given to Bing Webmaster Tools.
2. **A domain of our own**, before the pages gather links. Then change `SITE` in the script, the
   `og:url` lines in `index.html` and `base` in `vite.config.js` together (see
   `deploy-and-icons.md`).

**A session can do these, each a product decision:**

- **Route pages.** The searches above are mostly for a named route. 317,000 route pages do not fit
  in GitHub Pages' 1 GB; the routes with researched text (a few thousand) would. The area pages of
  peaks already print their routes' write-ups.
- **Photos on the pages**, with captions and alt text, and a real `og:image` per area.
- **Trip reports and conditions in the HTML**: the "signs of life" the top pages have.
- **A visible link from the app's first screen** to `areas/`, so the hierarchy is reachable without
  the sitemap.
- **More description where there is something to say.** The research tiers ran dry on written
  sources; the next text has to come from climbers (the area page's *Suggest an edit*).
