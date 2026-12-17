// Assemble the writer batches + fact files of research-data/new-mountaineering-pages-2026-12-17 into
// enrich:apply batches (assembled/batch-NN.json). Area comes from the worklist, never from a writer.
// gain_ft / dist_km are filled ONLY where the stored value is null, each with a ledger entry; a figure
// whose own fact names a partial leg (lake, col, saddle, loop...) is skipped.
// usage: node scripts/oneoff/assemble-new-mountaineering-pages.mjs 01 02 ...
import fs from "node:fs";
import { validateEntry } from "../lib/research-ledger.mjs";
const D = "research-data/new-mountaineering-pages-2026-12-17/";
const PARTIAL = /\b(col|lake|camp|saddle|junction|loop|variation|hut|pass|lift|resort|traverse|alternate|bike|only|to the (?:base|bench|ridge))\b/i;
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
const today = new Date().toISOString().slice(0, 10);
const within = (a, b) => Math.abs(a - b) / Math.max(a, b) <= 0.10;
const skipped = [];
for (const n of process.argv.slice(2)) {
  const ctx = JSON.parse(fs.readFileSync(`${D}ctx/ctx-${n}.json`, "utf8"));
  const facts = JSON.parse(fs.readFileSync(`${D}facts/facts-${n}.json`, "utf8"));
  const wr = JSON.parse(fs.readFileSync(`${D}batch/batch-${n}.json`, "utf8"));
  const out = {};
  const prev = fs.existsSync(`${D}assembled/batch-${n}.json`) ? JSON.parse(fs.readFileSync(`${D}assembled/batch-${n}.json`, "utf8")) : {};
  for (const r of ctx) {
    if (r.id === "ut_mt_timpanogos_timpanogos_glacier") { skipped.push(r.id + ": excluded, a glacier feature with no route line (owner call)"); continue; }
    const w = wr[r.id], f = facts[r.id];
    if (!w || !f) { skipped.push(`${r.id}: no writer or facts entry`); continue; }
    const set = { ...(w.set || {}) };
    // reworded prose from an earlier assembly wins over the writer's first draft
    for (const k of ["overview", "approach", "descent_text", "season", "hazards", "approach_logistics"]) if (prev[r.id] && prev[r.id].set && prev[r.id].set[k] != null) set[k] = prev[r.id].set[k];
    for (const k of Object.keys(set)) if (set[k] == null || (Array.isArray(set[k]) && !set[k].length)) delete set[k];
    const ledger = [];
    delete set.gain_ft; delete set.dist_km; // only the ledger-backed fill below may set these
    const ev = (e) => ({ url: e.url, retrieved_at: today, fact: String(e.fact).split(/\s+/).slice(0, 20).join(" ") });
    const gl = (f.facts.gain_ft || []).filter(e => Number.isFinite(e.value) && e.url);
    if (r.stored.gain_ft == null && r.fill.includes("gain_ft") && r.id !== "wa_mount_st_helens_butte_camp_route") {
      const ok = gl.filter(e => !PARTIAL.test(e.fact) && e.value >= 200 && e.value <= 20000 && e.value <= (r.summit.elevation_ft || 20000) + 500);
      if (!ok.length) skipped.push(`${r.id}: gain_ft none usable (${gl.length} found)`);
      else {
        let pair = null;
        for (const a of ok) for (const b of ok) if (a !== b && host(a.url) !== host(b.url) && within(a.value, b.value)) pair = pair || [a, b];
        let e;
        if (pair) { const v = Math.round(Math.min(pair[0].value, pair[1].value)); e = { field: "gain_ft", value: v, method: "agree-2", level: "locked", evidence: pair.map(ev) }; }
        else { const a = ok[0]; e = { field: "gain_ft", value: Math.round(a.value), method: "single-source", level: "unconfirmed", evidence: [ev(a)] }; }
        if (validateEntry(e).length) e = { field: "gain_ft", value: e.value, method: "single-source", level: "unconfirmed", evidence: [e.evidence[0]] };
        set.gain_ft = Math.round(e.value); ledger.push(e);
      }
    }
    if (r.stored.dist_km == null && r.fill.includes("dist_km")) {
      const cand = (f.facts.dist || []).filter(e => e.url && Number.isFinite(e.miles) && !PARTIAL.test(e.fact) && /^(one.?way|round.?trip)/i.test(e.kind || ""))
        .map(e => ({ km: +(e.miles * 1.609344 / (/^round/i.test(e.kind) ? 2 : 1)).toFixed(1), e }))
        .filter(c => c.km > 0 && c.km <= 120);
      if (!cand.length) skipped.push(`${r.id}: dist_km none usable`);
      else {
        let pair = null;
        for (const a of cand) for (const b of cand) if (a !== b && host(a.e.url) !== host(b.e.url) && within(a.km, b.km)) pair = pair || [a, b];
        let e;
        if (pair) e = { field: "dist_km", value: Math.min(pair[0].km, pair[1].km), method: "agree-2", level: "locked", evidence: pair.map(c => ev(c.e)) };
        else e = { field: "dist_km", value: cand[0].km, method: "single-source", level: "unconfirmed", evidence: [ev(cand[0].e)] };
        if (validateEntry(e).length) e = { field: "dist_km", value: e.value, method: "single-source", level: "unconfirmed", evidence: [e.evidence[0]] };
        set.dist_km = e.value; ledger.push(e);
      }
    }
    if (!Object.keys(set).length) { skipped.push(`${r.id}: nothing to set`); continue; }
    const sources = [...new Set([...(f.sources || []), ...ledger.flatMap(l => l.evidence.map(x => x.url))])].filter(u => /^https?:/.test(u));
    out[r.id] = { area: r.area_id, set, ...(ledger.length ? { ledger } : {}), review: { sources, confidence: "medium", notes: "new-mountaineering pages 2026-12-17: facts researched, prose written from the fact list only" } };
  }
  fs.mkdirSync(`${D}assembled`, { recursive: true });
  fs.writeFileSync(`${D}assembled/batch-${n}.json`, JSON.stringify(out, null, 1));
  console.log(`batch-${n}: ${Object.keys(out).length} routes`);
}
console.log(skipped.join("\n"));
