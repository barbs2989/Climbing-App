// Builds the research inputs for PAIRS WELL WITH (owner note: "research pairs well with for all WA
// routes"). Reads the nightly static snapshot of one state (no database), keeps the climbs the
// section renders on (alpine, mountaineering, scrambling, ice, mixed), groups them into clusters
// that share a trailhead or sit within a few kilometres, and writes batches of whole clusters to
// research-data/pairs-well-with/in/<state>-NNN.json for a researcher to read.
//
//   node scripts/oneoff/pairs-well-with/build-batches.mjs --routes wa-routes.json --areas wa-areas.json --state wa
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "../../../research-data/pairs-well-with/in");
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const routes = JSON.parse(fs.readFileSync(arg("routes"), "utf8"));
const areas = JSON.parse(fs.readFileSync(arg("areas"), "utf8"));
const state = arg("state", "wa");
const BATCH = Number(arg("batch", 55));

const SHOWN = new Set(["alpine", "mountaineering", "scrambling", "ice", "mixed"]);
const areaById = new Map(areas.map((a) => [a.id, a]));
const km = (a, b) => { const R = 6371, r = Math.PI / 180, dla = (b[0] - a[0]) * r, dlo = (b[1] - a[1]) * r; const h = Math.sin(dla / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dlo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const clip = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };

const recs = routes.filter((r) => SHOWN.has(r.discipline)).map((r) => {
  const a = areaById.get(r.area_id) || {};
  const parent = areaById.get(a.parent_id) || {};
  const al = r.approach_logistics || {};
  const wps = Array.isArray(r.waypoints) ? r.waypoints : [];
  const thW = wps.find((w) => /trailhead/i.test(w.type || ""));
  const th = thW ? { name: thW.name, at: [thW.lat, thW.lng] } : al.trailheadLat ? { name: al.trailhead, at: [al.trailheadLat, al.trailheadLng] } : null;
  const camps = [...new Set([...(Array.isArray(r.bivy) ? r.bivy.map((b) => b.name) : []), ...wps.filter((w) => /camp|bivy/i.test(w.type || "")).map((w) => w.name)].filter(Boolean))].slice(0, 5);
  const at = r.lat != null ? [r.lat, r.lng] : a.lat != null ? [a.lat, a.lng] : al.peakLat ? [al.peakLat, al.peakLng] : null;
  return {
    id: r.id, name: r.name, peak: a.name || r.area_id, region: parent.name || a.region || null, discipline: r.discipline,
    grade: r.grade || null, at, trailhead: th ? th.name : null, _th: th && th.at[0] != null ? th.at : null, camps,
    approach: clip(r.approach || r.overview || r.description, 260), _area: r.area_id,
  };
});

// Union-find: same area, trailheads within 600 m, or positions within 3 km.
const p = recs.map((_, i) => i); const find = (i) => (p[i] === i ? i : (p[i] = find(p[i]))); const uni = (i, j) => { p[find(i)] = find(j); };
const firstOfArea = new Map();
recs.forEach((r, i) => { if (firstOfArea.has(r._area)) uni(i, firstOfArea.get(r._area)); else firstOfArea.set(r._area, i); });
for (let i = 0; i < recs.length; i++) for (let j = i + 1; j < recs.length; j++) {
  if (find(i) === find(j)) continue;
  const a = recs[i], b = recs[j];
  if ((a._th && b._th && km(a._th, b._th) < 0.6) || (a.at && b.at && km(a.at, b.at) < 3)) uni(i, j);
}
const groups = new Map();
recs.forEach((r, i) => { const k = find(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
// A cluster too big for one batch (a trailhead that serves a whole range) is split by peak, in
// north-to-south order so neighbours stay together.
const clusters = [];
for (const g of groups.values()) {
  g.sort((a, b) => (b.at ? b.at[0] : 0) - (a.at ? a.at[0] : 0) || a.peak.localeCompare(b.peak));
  if (g.length <= BATCH) { clusters.push(g); continue; }
  let cur = [];
  for (let i = 0; i < g.length; i++) { cur.push(g[i]); const next = g[i + 1]; if (cur.length >= BATCH - 10 && (!next || next._area !== g[i]._area)) { clusters.push(cur); cur = []; } }
  if (cur.length) clusters.push(cur);
}
clusters.sort((a, b) => (b[0].at ? b[0].at[0] : 0) - (a[0].at ? a[0].at[0] : 0));

fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) if (f.startsWith(state + "-")) fs.unlinkSync(path.join(outDir, f));
let batch = [], n = 0, count = 0; const files = [];
const flush = () => { if (!batch.length) return; const f = `${state}-${String(++n).padStart(3, "0")}.json`; fs.writeFileSync(path.join(outDir, f), JSON.stringify({ state, batch: n, clusters: batch }, null, 1)); files.push([f, count]); batch = []; count = 0; };
for (const c of clusters) {
  if (count && count + c.length > BATCH) flush();
  batch.push(c.map(({ _th, _area, at, ...r }) => ({ ...r, at: at ? at.map((x) => +Number(x).toFixed(4)) : null })));
  count += c.length;
}
flush();
console.log(`${recs.length} climbs, ${clusters.length} clusters (${clusters.filter((c) => c.length === 1).length} of one climb), ${files.length} batches`);
console.log(files.map((f) => f.join(":")).join(" "));
