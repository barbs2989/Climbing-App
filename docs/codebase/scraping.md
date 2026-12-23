# Scraping web pages from a script (Firecrawl)

Owner's note, 2026-12-23: *"use firecrawl to scrape data"*. Scripts and research agents read the web in
two ways, cheapest first:

1. **A plain `fetch()`.** Free, and enough for most pages: Mountain Project (licensed; the paced importers
   and the route-page crawls use it), land-agency pages, most blogs.
2. **Firecrawl** ([firecrawl.dev](https://www.firecrawl.dev)), through `scripts/lib/firecrawl.mjs`, only when a key with
   credits is set and the plain fetch was refused, empty, or a JavaScript shell. Firecrawl renders the page in a browser and returns
   its main content as markdown. SummitPost and theCrag refuse scripted fetches, and some agency and park pages
   draw their alerts with JavaScript; these are the pages it is for.

## Using it

```bash
npm run scrape -- https://example.org/page            # markdown to stdout; says which way it was read
npm run scrape -- https://example.org/page --out p.md # to a file (e.g. a review.source_texts copy)
npm run scrape -- https://example.org/page --firecrawl --wait 3000   # skip the plain fetch; wait 3 s for scripts
```

In code: `firecrawlScrape(url)` (from `scripts/lib/firecrawl.mjs`) returns markdown or `null`, never throws.
`fetchSourceText()` in `scripts/lib/source-overlap.mjs` already falls back to it, so `enrich:apply`'s
copied-text refusal and `audit:copied-prose -- --live` read sources they used to report as unread.

## Credentials and limits

- **Owner's rule (2026-12-23): Firecrawl only when there is a key AND credits.** *"only use firecrawl when i have
  ability and api credits with them to do so, then continue with how we would research online the regular ways."*
  `FIRECRAWL_API_KEY` goes in `.env` (gitignored), beside the service key. With no key nothing is sent to
  Firecrawl at all (its keyless tier is not tried; it refuses this Mac's IP anyway, HTTP 403 measured
  2026-12-23). With a key, the remaining credits are read once before the first scrape; 0 credits, a refused key
  or a 402 turns it off for the run. A free account gives 1,000 credits a month, one per page.
- **Without Firecrawl, research goes on the regular way:** the plain fetch above, the research agents' own
  web search and page fetches, a page read in a real browser saved as a `review.source_texts` copy, and the
  guidebooks. A source still unread is reported as unread, never counted as clean.
- One request at a time, 6.5 s apart (the free plan allows 10 a minute); a 429 waits a minute and retries
  twice, then Firecrawl is off for the run. `FIRECRAWL_MAX_PAGES` (default 200) caps one run's spend.
- Crawl, map and batch endpoints are not wrapped: whole-site crawls of a licensed source go through the
  existing paced crawlers, and nothing else should be crawled wholesale.

## Rules that still apply

What a scrape returns is source material. Facts may come from it, sentences may not
([enrichment-prose.md](enrichment-prose.md)); the app names no sources; GPX tracks from track sites may not be
imported except FKT; guidebooks remain the source of truth.
