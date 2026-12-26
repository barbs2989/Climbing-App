// Lead-side check of one researched batch for the ACROSS EVERY ROUTE HERE fill. No database.
//   node scripts/oneoff/verify-summit-briefing-batch.mjs 004 [005 ...]
// 1. Shape: every id is in the matching ctx file, `set` holds only that route's `fill` fields, each has a
//    ledger entry with the identical value that clears the ledger's own rules, and the figure is possible.
// 2. Evidence: every cited page is OPENED again and must contain a figure from the entry's `fact`. A `set`
//    value none of whose pages could be confirmed is HELD (dropped from the output), never written on trust.
// Writes verified-NNN.json (what enrich:apply gets) and prints what was held and why.
import fs from "node:fs";
import { validateEntry } from "../lib/research-ledger.mjs";
const D = "research-data/summit-briefing-fill-2026-12-25";
const KM_PER_MI = 1.609344;
const DROPS = fs.existsSync(`${D}/drops.json`) ? JSON.parse(fs.readFileSync(`${D}/drops.json`, "utf8")) : {};
// pages the lead's plain fetch is refused: a SECOND, independent reader opened them and recorded what each prints.
// confirmed.json: { "<route id>.<field>|<url>": { shows: "<figure as printed>", ok: true } }
const RELEASES = fs.existsSync(`${D}/releases.json`) ? JSON.parse(fs.readFileSync(`${D}/releases.json`, "utf8")) : {};
const CONFIRMED = fs.existsSync(`${D}/confirmed.json`) ? JSON.parse(fs.readFileSync(`${D}/confirmed.json`, "utf8")) : {};
const cache = new Map();
async function page(url) {
  if (cache.has(url)) return cache.get(url);
  let text = null;
  for (const u of [url]) { // a plain fetch only: a page that refuses is reported unread, never read another way
    try {
      const res = await fetch(u, { headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 12_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0 Safari/537.36", accept: "text/html,*/*" }, signal: AbortSignal.timeout(25000) });
      if (res.ok) { const t = (await res.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&#8217;|&rsquo;/g, "'"); if (t.length > 400) { text = t; break; } }
    } catch { /* next */ }
  }
  cache.set(url, text); return text;
}
// the figures a fact states: "3,950 ft" -> 3950; "8.0 mi round trip" -> 8, 8.0
const figures = (fact) => [...String(fact).replace(/\b202\d-\d\d-\d\d\b/g, " ").matchAll(/\d[\d,]*(?:\.\d+)?/g)].map(m => m[0].replace(/,/g, "")).filter(n => Number(n) >= 1 || /\./.test(n));
const onPage = (text, n) => {
  const [i, f] = n.split("."); const withComma = Number(i).toLocaleString("en-US");
  const pats = f != null ? [`${i}\\.${f}`, `${withComma}\\.${f}`, ...(Number(f) === 0 ? [`\\b${i}\\b`] : [])] : [`\\b${i}\\b`, `\\b${withComma}\\b`, `\\b${i}\\.0\\b`];
  return pats.some(p => new RegExp(`(?<![\\d.,])${p.replace(/^\\b/, "")}(?![\\d])`).test(text));
};
let bad = 0;
for (const n of process.argv.slice(2)) {
  const ctx = JSON.parse(fs.readFileSync(`${D}/ctx/ctx-${n}.json`, "utf8"));
  const want = new Map(ctx.flatMap(u => u.routes.map(r => [r.id, { ...r, area_id: u.area_id, summit_ft: u.summit_ft, peak: u.peak }])));
  let batch; try { batch = JSON.parse(fs.readFileSync(`${D}/batch-${n}.json`, "utf8")); } catch (e) { console.error(`batch-${n}: unreadable (${e.message})`); bad++; continue; }
  const out = {}, held = [], unopened = [];
  for (const [id, spec] of Object.entries(batch)) {
    if (id.startsWith("_")) continue;
    const w = want.get(id);
    if (!w) { held.push(`${id}: not in ctx-${n}`); continue; }
    if (spec.area !== w.area_id) { held.push(`${id}: area ${spec.area} is not ${w.area_id}`); continue; }
    const set = {}, ledger = [];
    // the researcher's own doubt holds a figure: a blank is better than a guess. `drops.json` is the lead's list.
    // releases.json: the lead's recorded reason for letting a researcher-flagged figure go on to the page check
    const rel = new Set((RELEASES[id] && RELEASES[id].fields) || []);
    const doubt = new Set([...(spec.review && Array.isArray(spec.review.doubtful) ? spec.review.doubtful : []).filter(f => !rel.has(f)), ...((Number(n) <= 78 && DROPS[id] && DROPS[id].fields) || [])]); // batches 079+ are the SECOND look that settles the held figures (BRIEF-HELD.md): the first pass's drop list does not hold them again
    const low = spec.review && /^low/i.test(String(spec.review.confidence || ""));
    for (const [k, v] of Object.entries(spec.set || {})) {
      const at = `${id}.${k}`;
      if (low) { held.push(`${at}=${v}: the researcher rated it low confidence`); continue; }
      if (doubt.has(k)) { held.push(`${at}=${v}: doubtful (${(DROPS[id] && DROPS[id].why) || "flagged by the researcher"})`); continue; }
      if (!w.fill.includes(k)) { held.push(`${at}: not in this route's fill`); continue; }
      const e = (spec.ledger || []).find(x => x && x.field === k);
      if (!e) { held.push(`${at}: no ledger entry`); continue; }
      if (e.value !== v) { held.push(`${at}: ledger value ${e.value} is not the set value ${v}`); continue; }
      const errs = validateEntry(e, new Date());
      if (errs.length) { held.push(`${at}: ${errs.join("; ")}`); continue; }
      if (k === "gain_ft" && !(Number.isInteger(v) && v >= 50 && v <= (Number(n) <= 78 ? 20000 : 30000)) /* a multi-day range traverse publishes more than 20,000 ft (LA Freeway, Continental Divide Tour) */) { held.push(`${at}: ${v} is not a possible gain`); continue; }
      if (k === "gain_ft" && w.summit_ft && v > w.summit_ft) { held.push(`${at}: ${v} ft is more than the summit's own height (${w.summit_ft})`); continue; }
      if (k === "dist_km" && !(typeof v === "number" && v >= 0.05 && v <= 120)) { held.push(`${at}: ${v} is not a possible one-way distance`); continue; }
      // every page is opened again; the stored figure must be the page's figure (or half / the km of it)
      const ok = [], notOk = [];
      for (const ev of e.evidence) {
        if (ev.measurement && !ev.url) { notOk.push("measurement, no page"); continue; }
        const text = await page(ev.url);
        if (!text) {
          const c = CONFIRMED[`${at}|${ev.url}`];
          if (c && c.ok === true) { ok.push(ev); continue; }
          unopened.push({ key: `${at}|${ev.url}`, route: w.name || id, field: k, value: v, url: ev.url, fact: ev.fact });
          notOk.push(`${ev.url} could not be opened`); continue;
        }
        // a page that opens but prints the figure in words ("seven miles") or in markup the matcher misses: the lead read it and recorded what it prints
        { const c = CONFIRMED[`${at}|${ev.url}`]; if (c && c.ok === true) { ok.push(ev); continue; } }
        const figs = figures(ev.fact);
        const hit = figs.filter(f => onPage(text, f));
        if (!hit.length) { notOk.push(`${ev.url} does not show ${figs.join(" / ") || "any figure"}`); continue; }
        // one of the fact's figures on the page must BE the stored value (as stated, halved, or converted)
        const near = (a, b) => Math.abs(a - b) <= Math.max(0.011, b * 0.1);
        const explains = hit.some(f => { const x = Number(f); return k === "gain_ft" ? near(x, v) || near(x * 3.28084, v) : [x, x / 2, x * KM_PER_MI, (x * KM_PER_MI) / 2].some(c => near(c, v)); });
        (explains ? ok : notOk).push(explains ? ev : `${ev.url} shows ${hit.join(" / ")}, which does not give ${v}`);
      }
      if (!ok.length) { held.push(`${at}=${v}: no cited page confirmed it (${notOk.join(" | ")})`); continue; }
      // a lock needs two CONFIRMED publishers; with one, the value is kept but only as unconfirmed
      const entry = { ...e, evidence: ok };
      if (e.level === "locked" && validateEntry(entry, new Date()).length) { entry.method = "single-source"; entry.level = "unconfirmed"; }
      set[k] = v; ledger.push(entry);
    }
    if (Object.keys(set).length) out[id] = { area: spec.area, set, ledger, review: spec.review || {} };
  }
  fs.writeFileSync(`${D}/verified-${n}.json`, JSON.stringify(out, null, 1));
  fs.writeFileSync(`${D}/unopened-${n}.json`, JSON.stringify(unopened, null, 1));
  const fields = Object.values(out).reduce((s, x) => s + Object.keys(x.set).length, 0);
  console.log(`batch-${n}: ${Object.keys(out).length} routes / ${fields} fields verified of ${want.size} routes asked; ${held.length} held; ${Object.keys(batch._skipped || {}).length} skipped by the researcher`);
  held.forEach(h => console.log("  HELD " + h));
}
process.exitCode = bad ? 1 : 0;
