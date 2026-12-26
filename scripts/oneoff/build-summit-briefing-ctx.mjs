// Worklists for the ACROSS EVERY ROUTE HERE fill: one ctx file per ~12 routes that give no distance or gain
// on a peak page where another route does. Reads the static snapshot only. Needs census.json from census-summit-briefing-gaps.mjs.
import fs from "node:fs";
import zlib from "node:zlib";
const D = "research-data/summit-briefing-fill-2026-12-25";
const census = JSON.parse(fs.readFileSync(D + "/census.json", "utf8"));
const pos = v => Number(v) > 0;
const peaks = census.filter(a => (a.noDist && a.noDist < a.n) || (a.noGain && a.noGain < a.n));
const missIds = peaks.flatMap(a => a.routes.filter(r => !pos(r.eff_km) || !pos(r.gain_ft)).map(r => r.id));
// Context comes from the NIGHTLY STATIC SNAPSHOT (the offline download's files), not the database: the whole
// catalog with no DB slot. The writer (enrich:apply) reads the live row and the ledger itself before it writes.
const SITE = "https://barbs2989.github.io/Climbing-App";
const STATES = { ab: "Alberta", wa: "Washington", ak: "Alaska", az: "Arizona", bc: "British Columbia", ca: "California", co: "Colorado", id: "Idaho", ma: "Massachusetts", me: "Maine", mt: "Montana", nh: "New Hampshire", nm: "New Mexico", nv: "Nevada", ny: "New York", or: "Oregon", sd: "South Dakota", tn: "Tennessee", ut: "Utah", vt: "Vermont", wy: "Wyoming" };
const get = async (u) => { const res = await fetch(u); if (!res.ok) throw new Error(`GET ${u} -> ${res.status}`); return Buffer.from(await res.arrayBuffer()); };
const idx = JSON.parse((await get(`${SITE}/states/index.json`)).toString("utf8"));
const want = new Set(missIds), wantAreas = new Set(peaks.map(a => a.area_id));
const extra = {}, areas = {};
for (const pre of new Set(peaks.map(a => a.area_id.split("_")[0]))) {
  const st = idx.states[STATES[pre]]; if (!st) throw new Error("no snapshot state for " + pre);
  for (const p of st.parts) {
    const j = JSON.parse(zlib.gunzipSync(await get(`${SITE}/states/${p.file}`)).toString("utf8"));
    for (const r of j.routes || []) if (want.has(r.id)) extra[r.id] = r;
    for (const a of j.areas || []) if (wantAreas.has(a.id)) areas[a.id] = a;
  }
}
console.error("snapshot: routes found", Object.keys(extra).length, "of", missIds.length, "areas", Object.keys(areas).length, "of", wantAreas.size);
const locked = new Set();
peaks.sort((a, b) => a.n - b.n || a.area_id.localeCompare(b.area_id));
const units = [];
for (const p of peaks) {
  const ar = areas[p.area_id] || {};
  const todo = p.routes.filter(r => !pos(r.eff_km) || !pos(r.gain_ft)).map(r => {
    const x = extra[r.id] || {};
    const fill = [];
    // a stored dist_km with an itinerary that hides it is not a null: the writer only fills an EMPTY distance
    if (!pos(r.eff_km) && x.dist_km == null && !locked.has(r.id + "/dist_km")) fill.push("dist_km");
    if (!pos(r.gain_ft) && !locked.has(r.id + "/gain_ft")) fill.push("gain_ft");
    const lg = x.approach_logistics || {};
    return { id: r.id, name: r.name, discipline: r.discipline, grade: r.grade, pitches: x.pitches ?? null, length_m: x.length_m ?? null, high_point_ft: r.high_point_ft ?? null, fill,
      our_approach_text: x.approach ? String(x.approach).slice(0, 700) : null, our_trailhead: lg.trailhead || lg.trailheadName || null };
  }).filter(r => r.fill.length);
  if (!todo.length) continue;
  const have = p.routes.filter(r => pos(r.eff_km) || pos(r.gain_ft)).map(r => ({ name: r.name, discipline: r.discipline, grade: r.grade, one_way_km: pos(r.eff_km) ? Math.round(r.eff_km * 100) / 100 : null, gain_ft: r.gain_ft ?? null }));
  for (let i = 0; i < todo.length; i += 13) units.push({ area_id: p.area_id, peak: ar.name, path: ar.path, lat: ar.lat, lng: ar.lng, summit_ft: ar.elevation_ft, siblings_with_figures: have, routes: todo.slice(i, i + 13) });
}
const files = []; let cur = [], n = 0;
for (const u of units) { if (n && n + u.routes.length > 13) { files.push(cur); cur = []; n = 0; } cur.push(u); n += u.routes.length; }
if (cur.length) files.push(cur);
files.forEach((f, i) => fs.writeFileSync(`${D}/ctx/ctx-${String(i + 1).padStart(3, "0")}.json`, JSON.stringify(f, null, 1)));
console.log("peaks", peaks.length, "routes to research", units.reduce((s, u) => s + u.routes.length, 0), "ctx files", files.length, "locked skipped", locked.size);
