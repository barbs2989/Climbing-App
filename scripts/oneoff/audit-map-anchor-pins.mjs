#!/usr/bin/env node
// Does every route map show WHERE YOU START (parking / trailhead) and WHERE THE CLIMB IS (crag / summit)?
// Owner, 2026-12-16: "When you turn on the maps on route pages, you should see for all types the parking
// lot, trailhead, crag location or summit." This replays GPXMap's pin rules over the nightly static
// snapshot (network only, no DB), BEFORE and AFTER the change that answered that note, per discipline,
// and says why a route still lacks either.
//
//   node scripts/oneoff/audit-map-anchor-pins.mjs [--state Washington] [--json out.json]
import zlib from "zlib";
import fs from "fs";
import { recordedTrackPts } from "../../lib/track.js";

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? (argv[i + 1] ?? true) : d; };
const SITE = "https://barbs2989.github.io/Climbing-App";
const STATE = arg("--state", null), JSON_OUT = arg("--json", null);

// The same normalisation as core's wpType()/WP_TYPE_MAP, for the four types this question needs.
const TYPE = { trailhead: "Trailhead", "trailhead/pass": "Trailhead", summit: "Summit", topout: "Topout",
  base: "Base", "route base": "Base", crag_base: "Base", "crag base": "Base", "route start": "Base", "route-start": "Base",
  route_start: "Base", start: "Base", climb: "Base", "crag/route start": "Base", route: "Base", crag: "Crag", "climbing area": "Crag" };
const wpType = (w) => { const k = String((w && w.type) || "").trim().toLowerCase(); return TYPE[k] || k; };
const placed = (la, ln) => la != null && ln != null && la !== "" && ln !== "" && Number.isFinite(Number(la)) && Number.isFinite(Number(ln));
const wpPlaced = (w) => !!w && placed(w.lat, w.lng);

// parkingOf(): own area's pin, else (own area a crag, with no parking of its own) the nearest crag above's.
function parkingPin(area, areas) {
  if (!area) return false;
  const blank = (v) => v == null || String(v).trim() === "";
  if (!blank(area.parking_note) || placed(area.parking_lat, area.parking_lng)) return placed(area.parking_lat, area.parking_lng);
  if (area.area_type !== "crag") return false;
  for (let d = 0, p = areas.get(area.parent_id); p && d < 4; d++, p = areas.get(p.parent_id)) {
    if (p.area_type !== "crag") break;
    if (!blank(p.parking_note) || placed(p.parking_lat, p.parking_lng)) return placed(p.parking_lat, p.parking_lng);
  }
  return false;
}
const ancestorCoord = (area, areas) => { for (let p = areas.get(area && area.parent_id), d = 0; p && d < 8; p = areas.get(p.parent_id), d++) if (placed(p.lat, p.lng)) return p; return null; };

const get = async (u) => { const res = await fetch(u); if (!res.ok) throw new Error(`GET ${u} -> ${res.status}`); return Buffer.from(await res.arrayBuffer()); };
const idx = JSON.parse((await get(`${SITE}/states/index.json`)).toString("utf8"));
const by = {}, missing = [];
const bump = (d, k) => { (by[d] ||= { routes: 0, map: 0, startB: 0, startA: 0, anchorB: 0, anchorA: 0, bothB: 0, bothA: 0, noStartInfo: 0, noAreaCoord: 0, parentCoordOnly: 0 })[k]++; };
let total = 0;
for (const [state, v] of Object.entries(idx.states)) {
  if (STATE && state.toLowerCase() !== String(STATE).toLowerCase()) continue;
  const parts = [];
  for (const p of v.parts) parts.push(JSON.parse(zlib.gunzipSync(await get(`${SITE}/states/${p.file}`)).toString("utf8")));
  const areas = new Map();
  for (const j of parts) for (const a of j.areas || []) areas.set(a.id, a);
  for (const j of parts) for (const r of j.routes) {
    total++;
    const d = String(r.discipline || "?"), area = areas.get(r.area_id);
    const wps = Array.isArray(r.waypoints) ? r.waypoints : [];
    const pl = wps.filter(wpPlaced);
    const track = !!recordedTrackPts(r.gpx, r.waypoints);
    const pk = area && placed(area.lat, area.lng);
    const peak = !!area && String(area.area_type || "").toLowerCase() === "peak";
    const anchorTypes = peak ? ["Summit", "Topout"] : ["Crag", "Base"];
    const al = r.approach_logistics || {};
    const logi = placed(al.trailheadLat, al.trailheadLng);
    const thPin = pl.some((w) => wpType(w) === "Trailhead" || /trailhead|parking|\bth\b/i.test(String(w.name || w.label || "")));
    const park = parkingPin(area, areas);
    const content = track || pl.length > 0;
    const mapB = track || wps.length > 0 || pk, mapA = mapB;
    bump(d, "routes");
    if (!mapA) continue;
    bump(d, "map");
    // BEFORE: an empty map (no track, no waypoints at all) drew the area point; the logistics trailhead
    // beside it on a peak only, or beside real content; crag parking never (not a pin). A recorded
    // track's first point is drawn as Start/Trailhead, so a track counts as a start in both.
    const emptyB = !track && wps.length === 0 && pk;
    const startB = thPin || track || (logi && (content || (emptyB && peak)));
    const anchorB = pl.some((w) => anchorTypes.includes(wpType(w))) || emptyB;
    // AFTER: the area point whenever there is no anchor pin; logistics trailhead OR crag parking beside
    // any map, empty or not; "empty" counts PLACED pins.
    const emptyA = !track && pl.length === 0 && pk;
    const startA = thPin || track || ((logi || park) && (content || emptyA));
    const anchorA = pl.some((w) => anchorTypes.includes(wpType(w))) || pk;
    if (startB) bump(d, "startB"); if (startA) bump(d, "startA");
    if (anchorB) bump(d, "anchorB"); if (anchorA) bump(d, "anchorA");
    if (startB && anchorB) bump(d, "bothB"); if (startA && anchorA) bump(d, "bothA");
    if (!startA) bump(d, "noStartInfo");
    if (!anchorA) { bump(d, "noAreaCoord"); if (ancestorCoord(area, areas)) bump(d, "parentCoordOnly"); }
    if (!startA || !anchorA) missing.push({ id: r.id, state, name: r.name, discipline: d, area: area && area.name, areaType: area && area.area_type, noStart: !startA, noAnchor: !anchorA });
  }
}
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + "%" : "-");
const rows = Object.entries(by).sort((a, b) => b[1].routes - a[1].routes);
const sum = rows.reduce((s, [, x]) => { for (const k in x) s[k] = (s[k] || 0) + x[k]; return s; }, {});
console.log(`snapshot ${new Date(idx.generatedAt).toISOString().slice(0, 10)}, ${total} routes${STATE ? " in " + STATE : ""}\n`);
console.log("discipline".padEnd(16) + "with map".padStart(9) + "  start before→after".padStart(24) + "  crag/summit before→after".padStart(30) + "  BOTH before→after".padStart(24));
for (const [d, x] of [...rows, ["ALL", sum]]) {
  console.log(d.padEnd(16) + String(x.map).padStart(9) + `${pct(x.startB, x.map)} → ${pct(x.startA, x.map)}`.padStart(24) + `${pct(x.anchorB, x.map)} → ${pct(x.anchorA, x.map)}`.padStart(30) + `${pct(x.bothB, x.map)} → ${pct(x.bothA, x.map)}`.padStart(24));
}
console.log(`\nStill missing after: no parking/trailhead stored anywhere: ${sum.noStartInfo}; no crag/summit point (area has no coordinate): ${sum.noAreaCoord}, of which ${sum.parentCoordOnly} have a coordinate on an area above.`);
console.log(`Routes with no map at all (no track, no pins, area has no coordinate): ${sum.routes - sum.map}.`);
if (JSON_OUT) { fs.writeFileSync(JSON_OUT, JSON.stringify({ by, missing }, null, 1)); console.log("wrote " + JSON_OUT); }
