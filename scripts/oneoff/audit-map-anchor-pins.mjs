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
import { mapAnchor } from "../../lib/mapAnchor.js";
import { metresBetween as metres } from "../../lib/geo.js";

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
function parkingPoint(area, areas) {
  if (!area) return null;
  const blank = (v) => v == null || String(v).trim() === "";
  const pt = (a) => (placed(a.parking_lat, a.parking_lng) ? { lat: Number(a.parking_lat), lng: Number(a.parking_lng) } : null);
  if (!blank(area.parking_note) || placed(area.parking_lat, area.parking_lng)) return pt(area);
  if (area.area_type !== "crag") return null;
  for (let d = 0, p = areas.get(area.parent_id); p && d < 4; d++, p = areas.get(p.parent_id)) {
    if (p.area_type !== "crag") break;
    if (!blank(p.parking_note) || placed(p.parking_lat, p.parking_lng)) return pt(p);
  }
  return null;
}

const get = async (u) => { const res = await fetch(u); if (!res.ok) throw new Error(`GET ${u} -> ${res.status}`); return Buffer.from(await res.arrayBuffer()); };
const idx = JSON.parse((await get(`${SITE}/states/index.json`)).toString("utf8"));
const K = ["routes", "map", "startB", "startA", "anchorB", "anchorA", "bothB", "bothA", "noStart", "noAnchor", "added", "onPin", "tooFar", "parkFar", "finishPlusSummit", "approxAdded"];
const by = {}, missing = [], skipped = [], parkFar = [];
const bump = (d, k) => { by[d] ||= Object.fromEntries(K.map((x) => [x, 0])); by[d][k]++; };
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
    const trackPts = recordedTrackPts(r.gpx, r.waypoints);
    const track = !!trackPts;
    const pk = !!area && placed(area.lat, area.lng);
    const peak = !!area && String(area.area_type || "").toLowerCase() === "peak";
    const al = r.approach_logistics || {};
    const logi = placed(al.trailheadLat, al.trailheadLng) ? { lat: Number(al.trailheadLat), lng: Number(al.trailheadLng) } : null;
    const thTyped = pl.some((w) => wpType(w) === "Trailhead");
    const thNamed = pl.some((w) => /trailhead|parking|\bth\b/i.test(String(w.name || w.label || "")));
    const park = parkingPoint(area, areas);
    // trailheadPoint()'s order: a Trailhead pin, the logistics point, a pin NAMED like one, the crag's parking.
    // The map draws the logistics point or the parking beside the pins (the pins draw themselves).
    const thDrawn = thTyped ? null : logi ? logi : thNamed ? null : park;
    const content = track || pl.length > 0;
    bump(d, "routes");
    if (!(track || wps.length > 0 || pk)) continue;
    bump(d, "map");
    // BEFORE: an empty map (no track, no waypoints at all) drew the area point; the logistics trailhead
    // beside it on a peak only, or beside real content; crag parking never. A track's first point is a
    // Start/Trailhead dot; an alpine/mountaineering track's end wore the Summit glyph.
    const emptyB = !track && wps.length === 0 && pk;
    const startB = thTyped || thNamed || track || (logi && (content || (emptyB && peak)));
    const ownB = peak ? ["Summit", "Topout"] : ["Crag", "Base"];
    const alpineEnd = track && ["alpine", "mountaineering"].includes(d) && peak && !pl.some((w) => ["Summit", "Topout"].includes(wpType(w)));
    const anchorB = pl.some((w) => ownB.includes(wpType(w))) || emptyB || alpineEnd;
    // AFTER, through the map's own rule.
    const emptyA = !track && pl.length === 0 && pk;
    const startA = thTyped || thNamed || track || (!!thDrawn && (content || emptyA));
    const res = content && pk ? mapAnchor({ type: peak ? "Summit" : "Crag", area: { lat: area.lat, lng: area.lng }, pins: pl.map((w) => ({ lat: w.lat, lng: w.lng, type: wpType(w) })), track: trackPts, trailhead: thDrawn }) : null;
    // The place is SHOWN when: a pin of its own, the empty map's pin, the added pin, or a pin already on that spot.
    const anchorA = emptyA || (res && (res.draw || res.why === "has-own-pin" || res.why === "on-a-pin"));
    if (res && res.draw) { bump(d, "added"); if (area.coords_approx) bump(d, "approxAdded");
      if (track && peak && ["alpine", "mountaineering"].includes(d)) { const e = trackPts[trackPts.length - 1]; if (metres([+e[0], +e[1]], [+area.lat, +area.lng]) >= 150 && !pl.some((w) => metres([+w.lat, +w.lng], [+e[0], +e[1]]) < 150)) bump(d, "finishPlusSummit"); } }
    if (res && res.why === "on-a-pin") bump(d, "onPin");
    if (res && res.why === "too-far") { bump(d, "tooFar"); skipped.push({ id: r.id, state, d, area: area.name, nearestKm: +(res.nearestM / 1000).toFixed(1) }); }
    // Is the crag's parking plausibly the crag's? (drawn as a solid pin, so it had better be)
    if (thDrawn === park && park && pk && metres([park.lat, park.lng], [+area.lat, +area.lng]) > 5000) { bump(d, "parkFar"); parkFar.push({ id: r.id, state, d, area: area.name, km: +(metres([park.lat, park.lng], [+area.lat, +area.lng]) / 1000).toFixed(1) }); }
    if (startB) bump(d, "startB"); if (startA) bump(d, "startA");
    if (anchorB) bump(d, "anchorB"); if (anchorA) bump(d, "anchorA");
    if (startB && anchorB) bump(d, "bothB"); if (startA && anchorA) bump(d, "bothA");
    if (!startA) bump(d, "noStart"); if (!anchorA) bump(d, "noAnchor");
    if (!startA || !anchorA) missing.push({ id: r.id, state, name: r.name, discipline: d, area: area && area.name, areaType: area && area.area_type, noStart: !startA, noAnchor: !anchorA, why: res ? res.why : (pk ? null : "no-area") });
  }
}
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + "%" : "-");
const rows = Object.entries(by).sort((a, b) => b[1].routes - a[1].routes);
const sum = rows.reduce((s, [, x]) => { for (const k in x) s[k] = (s[k] || 0) + x[k]; return s; }, {});
console.log(`snapshot ${new Date(idx.generatedAt).toISOString().slice(0, 10)}, ${total} routes${STATE ? " in " + STATE : ""}\n`);
console.log("discipline".padEnd(16) + "with map".padStart(9) + "  start before→after".padStart(24) + "  crag/summit before→after".padStart(30) + "  BOTH before→after".padStart(24) + "   added  on-a-pin  too-far  park>5km");
for (const [d, x] of [...rows, ["ALL", sum]]) {
  console.log(d.padEnd(16) + String(x.map).padStart(9) + `${pct(x.startB, x.map)} → ${pct(x.startA, x.map)}`.padStart(24) + `${pct(x.anchorB, x.map)} → ${pct(x.anchorA, x.map)}`.padStart(30) + `${pct(x.bothB, x.map)} → ${pct(x.bothA, x.map)}`.padStart(24) + String(x.added).padStart(8) + String(x.onPin).padStart(10) + String(x.tooFar).padStart(9) + String(x.parkFar).padStart(10));
}
console.log(`\nAdded crag/summit pins: ${sum.added} (on an area flagged approximate: ${sum.approxAdded}); left off because a pin already marks that spot: ${sum.onPin}; left off as too far to be this route's: ${sum.tooFar}; alpine track end drawn as Finish beside the summit: ${sum.finishPlusSummit}.`);
console.log(`Still missing: no parking/trailhead stored anywhere: ${sum.noStart}; no crag/summit shown: ${sum.noAnchor}. Crag parking more than 5 km from its crag: ${sum.parkFar}.`);
if (JSON_OUT) { fs.writeFileSync(JSON_OUT, JSON.stringify({ by, missing, skipped, parkFar }, null, 1)); console.log("wrote " + JSON_OUT); }
