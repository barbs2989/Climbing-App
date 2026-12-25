// firecrawl.mjs — the one way a script asks Firecrawl (firecrawl.dev) for a page it cannot read itself.
//
// Owner's note, 2026-12-23: "use firecrawl to scrape data". A plain fetch() gets nothing useful from a page
// that draws its text with JavaScript, or from a site that refuses non-browser clients. Firecrawl renders
// the page in a real browser and hands back its main content as markdown. Scripts keep fetching directly
// first (free, no credits) and call here only when that comes back empty, refused or too short.
//
// OWNER'S RULE (2026-12-23): "only use firecrawl when i have ability and api credits with them to do so, then
// continue with how we would research online the regular ways". So Firecrawl is called ONLY when
// FIRECRAWL_API_KEY is set (.env / .env.local, gitignored, or the environment) AND the account has credits:
// with no key nothing is ever sent (the keyless tier is not tried; it refuses this Mac's IP anyway, HTTP 403
// measured 2026-12-23); with a key, the remaining credits are read once before the first scrape, and a 0, a
// refused key or an out-of-credits answer (402) turns Firecrawl off for the run. Every caller then carries on
// exactly as before Firecrawl existed: the plain fetch's answer, or the page reported unread.
//
// Manners: one request at a time, at least PACE_MS apart (the free plan allows 10 scrapes a minute); a 429
// waits Retry-After or 60 s and retries twice, then turns Firecrawl off for the run. FIRECRAWL_MAX_PAGES
// (default 200) caps the credits one run can spend, so one big audit cannot use up the month's allowance.
//
//   import { firecrawlScrape, firecrawlStats } from "./lib/firecrawl.mjs";
//   const md = await firecrawlScrape(url);   // markdown string, or null (no key, refused, failed, over budget)
//
// Nothing fetched this way may reach the app as written: facts may come from a page, sentences may not
// (docs/codebase/enrichment-prose.md), and the app names no sources.

import { loadEnv } from "./supabase-env.mjs";

const API = "https://api.firecrawl.dev/v2/scrape";
const PACE_MS = 6500;
const env = loadEnv();
const KEY = env.FIRECRAWL_API_KEY || process.env.FIRECRAWL_API_KEY || "";
const MAX_PAGES = Number(env.FIRECRAWL_MAX_PAGES || process.env.FIRECRAWL_MAX_PAGES) || 200;

let off = KEY ? null : "no FIRECRAWL_API_KEY", last = 0, pages = 0, failed = 0, warned = false, creditsChecked = false, credits = null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let queue = Promise.resolve();

function turnOff(why) {
  if (!off) { off = why; console.warn(`firecrawl: off for this run — ${why}; continuing without it`); }
}

export function firecrawlAvailable() { return !off && pages < MAX_PAGES; }
export function firecrawlStats() { return { keyed: !!KEY, credits, pages, failed, off, maxPages: MAX_PAGES }; }

// Reads the account's remaining credits once. Off when it is 0 or the key is refused; if the usage read
// itself fails, scraping goes ahead and a 402 on the first page turns it off instead.
async function checkCredits() {
  creditsChecked = true;
  try {
    const r = await fetch("https://api.firecrawl.dev/v2/team/credit-usage", { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(20000) });
    if (r.status === 401 || r.status === 403) { turnOff(`key refused (HTTP ${r.status})`); return; }
    const j = await r.json().catch(() => ({}));
    const left = j?.data?.remainingCredits ?? j?.data?.remaining_credits;
    if (typeof left === "number") { credits = left; if (left <= 0) turnOff("no credits left on the account"); }
  } catch { /* usage unreadable: the first scrape's own answer decides */ }
}

async function scrapeNow(url, { timeoutMs = 60000, waitFor = 0 } = {}) {
  if (off) return null;
  if (!creditsChecked) { await checkCredits(); if (off) return null; }
  if (pages >= MAX_PAGES) { if (!warned) { warned = true; console.warn(`firecrawl: FIRECRAWL_MAX_PAGES=${MAX_PAGES} reached; no more pages this run`); } return null; }
  for (let attempt = 0; attempt < 3; attempt++) {
    const wait = last + PACE_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    let res, body;
    try {
      res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
        body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true, timeout: timeoutMs, waitFor }),
        signal: AbortSignal.timeout(timeoutMs + 30000),
      });
      body = await res.json().catch(() => ({}));
    } catch (e) { failed++; console.warn(`firecrawl: ${url} — ${e.name || "network error"}`); return null; }
    if (res.status === 401 || res.status === 402) { turnOff(res.status === 402 ? "out of credits (HTTP 402)" : "key refused (HTTP 401)"); return null; }
    if (res.status === 429) {
      const s = Math.max(60, +res.headers.get("retry-after") || 0);
      if (attempt === 2) { turnOff("rate limited three times in a row (HTTP 429)"); return null; }
      console.warn(`firecrawl: HTTP 429, waiting ${s}s`); await sleep(s * 1000); continue;
    }
    pages++;
    const md = body?.data?.markdown;
    const status = body?.data?.metadata?.statusCode;
    if (!res.ok || !body?.success || typeof md !== "string" || (status && status >= 400)) {
      failed++; console.warn(`firecrawl: ${url} — HTTP ${res.status}${status ? `, page ${status}` : ""}${body?.error ? `: ${String(body.error).slice(0, 120)}` : ""}`);
      return null;
    }
    return md;
  }
  return null;
}

// Calls are serialised, so concurrent callers (audit-copied-prose-live fetches 8 sites at once) still
// send Firecrawl one request at a time.
export function firecrawlScrape(url, opts) {
  const p = queue.then(() => scrapeNow(url, opts));
  queue = p.catch(() => null);
  return p;
}

// Markdown to plain prose: links keep their words, images, code fences and markup go. For callers that
// compare words (source-overlap.mjs), not for anything a climber reads.
export function markdownToText(md) {
  return String(md || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_`|~]+/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}
