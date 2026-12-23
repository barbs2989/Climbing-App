// scrape.mjs — read one web page as markdown, for research work: npm run scrape -- <url> [--out file.md] [--wait ms]
//
// Tries a plain fetch first (free); if that is refused, empty, or a JavaScript shell, asks Firecrawl, but ONLY when a
// key with credits is set (owner, 2026-12-23); otherwise it reports the page unread and research goes on the regular way
// (scripts/lib/firecrawl.mjs; needs FIRECRAWL_API_KEY in .env). Prints which way the page was read.
// Research agents that cannot open a page with their own web tools (SummitPost, theCrag and other
// script-hostile or JavaScript-drawn sites) use this. What it returns is SOURCE material: facts may be
// taken from it, sentences may not (docs/codebase/enrichment-prose.md), and no source is named in the app.
import fs from "node:fs";
import { htmlToText, words } from "./lib/source-overlap.mjs";
import { firecrawlScrape, firecrawlStats } from "./lib/firecrawl.mjs";

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const url = args.find(a => /^https?:\/\//.test(a));
if (!url) { console.error("usage: npm run scrape -- <url> [--out file.md] [--wait ms] [--firecrawl]"); process.exit(2); }

let text = null, via = null;
if (!args.includes("--firecrawl")) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36" }, redirect: "follow", signal: AbortSignal.timeout(20000) });
    if (res.ok) { const t = htmlToText(await res.text()); if (words(t).length > 150) { text = t; via = "direct fetch"; } }
    else console.error(`direct fetch: HTTP ${res.status}`);
  } catch (e) { console.error(`direct fetch: ${e.name || "error"}`); }
}
if (!text) { const md = await firecrawlScrape(url, { waitFor: Number(opt("--wait")) || 0 }); if (md) { text = md; via = "firecrawl"; } }
if (!text) { console.error(`could not read ${url}`, JSON.stringify(firecrawlStats())); process.exit(1); }
console.error(`read ${url} via ${via} (${words(text).length} words)`);
if (opt("--out")) fs.writeFileSync(opt("--out"), text); else process.stdout.write(text + "\n");
