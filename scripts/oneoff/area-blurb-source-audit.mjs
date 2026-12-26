#!/usr/bin/env node
// Do the area descriptions that NO batch file accounts for repeat the web page about the same place?
//
// scripts/oneoff/area-blurb-copy-audit.mjs found 5,362 live descriptions written outside the batch
// files, so they never met the copy check at apply time; a web check of 109 of them found 12 with a
// run of 8+ words from a page (Washington peaks after Wikipedia, Colorado and Arizona crags after
// Mountain Project). Those descriptions list no sources, so this finds the likely ones itself:
//   * the Mountain Project page of the same area: matched by name and position against the local
//     page tree (~/dev/mp-data/_mp/_tree, 68k areas with coordinates), never by a web search;
//   * for a peak-shaped name, the Wikipedia article found by position (geosearch) and name.
// Then it reports every run of 8+ words the description shares with those pages
// (scripts/lib/source-overlap.mjs), setting apart runs that are mostly names, numbers and dates.
//
// No database: live text comes from the snapshot census, with the 2026-12 filler cleanup's text laid
// over it where that rewrote a row. Pages are cached, so a second run fetches nothing.
//
// Usage: node scripts/oneoff/area-blurb-source-audit.mjs --census copy-census.json --areas areas.json
//          --cache ~/dev/area-copy-cache --out hits.json [--limit N]
import fs from "fs";
import path from "path";
import os from "os";
import { copiedRuns, sourceIndex, htmlToText, words } from "../lib/source-overlap.mjs";

const args = process.argv.slice(2);
const argOf = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const census = JSON.parse(fs.readFileSync(argOf("--census"), "utf8"));
const areas = new Map(JSON.parse(fs.readFileSync(argOf("--areas"), "utf8")).map((a) => [a.id, a]));
const CACHE = argOf("--cache", path.join(os.homedir(), "dev/area-copy-cache"));
const OUT = argOf("--out", "area-blurb-source-hits.json");
const LIMIT = +argOf("--limit", 0);
const TREE = path.join(os.homedir(), "dev/mp-data/_mp/_tree");
fs.mkdirSync(CACHE, { recursive: true });

// The cleanup's rewritten text, where there is one: that is what is (or is about to be) live.
const cleaned = new Map();
const cdir = "audits/area-pages/filler-cleanup/out";
if (fs.existsSync(cdir)) for (const f of fs.readdirSync(cdir)) if (f.endsWith(".json")) for (const [id, t] of Object.entries(JSON.parse(fs.readFileSync(path.join(cdir, f), "utf8")))) cleaned.set(id, t);

const norm = (s) => String(s || "").toLowerCase().replace(/^(.*), (the|a|an)$/, "$2 $1").replace(/[^a-z0-9]+/g, " ").trim();
const km = (a, b) => { const R = 6371, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lng - a.lng) * r; const h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
console.log("reading the local page tree…");
const byName = new Map();
for (const f of fs.readdirSync(TREE)) { if (!f.endsWith(".json")) continue; let j; try { j = JSON.parse(fs.readFileSync(path.join(TREE, f), "utf8")); } catch { continue; } const k = norm(j.name); if (!byName.has(k)) byName.set(k, []); byName.get(k).push({ id: j.id, lat: j.lat, lng: j.lng }); }
function mpPage(a) {
  const c = byName.get(norm(a.name)) || [];
  if (a.lat && a.lng) { const near = c.filter((x) => x.lat && x.lng).map((x) => ({ x, d: km(a, x) })).sort((p, q) => p.d - q.d)[0]; return near && near.d <= 3 ? near.x.id : null; }
  return c.length === 1 ? c[0].id : null;
}

const UA_BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";
const UA_API = "area-description-check/1.0 (text overlap audit)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastMp = 0, lastWp = 0;
async function cached(key, get) { const f = path.join(CACHE, key); if (fs.existsSync(f)) return fs.readFileSync(f, "utf8"); const t = await get(); fs.writeFileSync(f, t || ""); return t || ""; }
async function mpText(id) {
  return cached(`mp-${id}.txt`, async () => {
    const wait = 1300 - (Date.now() - lastMp); if (wait > 0) await sleep(wait); lastMp = Date.now();
    try { const res = await fetch(`https://www.mountainproject.com/area/${id}`, { headers: { "User-Agent": UA_BROWSER }, redirect: "follow", signal: AbortSignal.timeout(25000) }); if (!res.ok) return ""; return htmlToText(await res.text()); } catch { return ""; }
  });
}
const PEAKISH = /\b(mount|mt|mountain|peak|spire|tower|butte|dome|pinnacle|horn|needle|point|ridge|buttress|crag|rock|falls|canyon|gorge)\b/i;
async function wpText(a) {
  if (!(a.lat && a.lng) || !(a.area_type === "peak" || a.area_type === "range" || PEAKISH.test(a.name))) return "";
  return cached(`wp-${a.id}.txt`, async () => {
    const api = async (q) => { const wait = 250 - (Date.now() - lastWp); if (wait > 0) await sleep(wait); lastWp = Date.now(); const res = await fetch("https://en.wikipedia.org/w/api.php?format=json&" + q, { headers: { "User-Agent": UA_API }, signal: AbortSignal.timeout(20000) }); return res.ok ? res.json() : null; };
    try {
      const g = await api(`action=query&list=geosearch&gscoord=${a.lat}%7C${a.lng}&gsradius=4000&gslimit=10`);
      const key = norm(a.name).split(" ").filter((w) => w.length > 2 && !/^(mount|mountain|peak|the)$/.test(w));
      const hit = ((g && g.query && g.query.geosearch) || []).find((p) => key.length && key.every((w) => norm(p.title).includes(w)));
      if (!hit) return "";
      const e = await api(`action=query&prop=extracts&explaintext=1&pageids=${hit.pageid}`);
      const pg = e && e.query && e.query.pages && e.query.pages[hit.pageid];
      return pg && pg.extract ? `[[${hit.title}]]\n${pg.extract}` : "";
    } catch { return ""; }
  });
}
// A run that is mostly names, numbers and dates (a first-ascent party, an agency and district) is
// how anyone must write that fact. Same rule as the route audit (2026-10-29): 60%+ such tokens.
const nameRun = (run, text) => { const toks = run.split(" "); const re = new RegExp(toks.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[^a-z0-9]+"), "i"); const m = text.match(re); if (!m) return false; const orig = m[0].split(/\s+/); const capOrNum = orig.filter((w) => /^[A-Z0-9]/.test(w.replace(/^[^A-Za-z0-9]+/, ""))).length; return capOrNum / orig.length >= 0.6; };

let todo = census.unaccounted.map((u) => ({ a: areas.get(u.id), text: cleaned.get(u.id) || u.blurb })).filter((x) => x.a && words(x.text).length >= 20);
if (LIMIT) todo = todo.slice(0, LIMIT);
console.log(`${todo.length} descriptions to check`);
const hits = []; let n = 0, withPage = 0, noPage = 0;
for (const { a, text } of todo) {
  n++;
  const pages = [];
  const mid = mpPage(a); if (mid) { const t = await mpText(mid); if (words(t).length > 150) pages.push({ url: `https://www.mountainproject.com/area/${mid}`, t }); }
  const w = await wpText(a); if (words(w).length > 60) pages.push({ url: "https://en.wikipedia.org/wiki/" + encodeURIComponent((w.match(/^\[\[(.+?)\]\]/) || [])[1] || "").replace(/%20/g, "_"), t: w });
  if (!pages.length) { noPage++; continue; }
  withPage++;
  const runs = [];
  for (const p of pages) for (const r of copiedRuns(text, sourceIndex([p.t]))) runs.push({ run: r, url: p.url, names: nameRun(r, text) });
  const six = pages.reduce((s, p) => s + copiedRuns(text, sourceIndex([p.t], 6), 6).length, 0);
  if (runs.length || six >= 3) hits.push({ id: a.id, name: a.name, state: a._state, blurb: text, live: areas.get(a.id).blurb, runs, sixWordRuns: six, pages: pages.map((p) => p.url) });
  if (n % 50 === 0) { console.log(`… ${n}/${todo.length}: ${withPage} had a page to compare, ${hits.filter((h) => h.runs.some((r) => !r.names)).length} share a prose run of 8+ words, ${hits.length} flagged in all`); fs.writeFileSync(OUT, JSON.stringify(hits, null, 1)); }
}
fs.writeFileSync(OUT, JSON.stringify(hits, null, 1));
console.log(`checked ${n}: ${withPage} had a page to compare (${noPage} had none and are NOT counted as clean); ${hits.filter((h) => h.runs.some((r) => !r.names)).length} share a prose run of 8+ words; ${hits.filter((h) => h.runs.length && h.runs.every((r) => r.names)).length} share only name-and-number runs; ${hits.filter((h) => !h.runs.length).length} share three or more 6-word runs`);
