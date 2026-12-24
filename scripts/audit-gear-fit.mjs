// audit:gear-fit — what does lib/gearFit.js take out of RACK, per discipline, and why?
//
// Reads the NIGHTLY SNAPSHOT (<site>/states), not the database: network only, no key, no DB slot. Report-only. The page
// already prints the sorted result; this lists the stored lines that say nothing, so a data pass can clear them, and
// samples each pile so the rule can be read against real text.
//
//   node scripts/audit-gear-fit.mjs [--state Washington] [--list 10]
import zlib from "node:zlib";
import { fitGearLines } from "../lib/gearFit.js";
import { rackFromText, isRackEntry, isNonRackGear } from "../lib/rack.js";

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const SITE = "https://barbs2989.github.io/Climbing-App/states/", STATE = arg("--state", null), LIST = +arg("--list", 8);
const get = async (u) => { const res = await fetch(u); if (!res.ok) throw new Error(`GET ${u} -> ${res.status}`); return Buffer.from(await res.arrayBuffer()); };
const idx = JSON.parse((await get(SITE + "index.json")).toString("utf8"));
const files = Object.entries(idx.states).filter(([s]) => !STATE || s.toLowerCase() === STATE.toLowerCase()).flatMap(([, v]) => v.parts.map((p) => p.file));
const by = {}; let routes = 0;
/* The same order the page reads (lib/rack.js _rackSource, lib/db-route-row.js gearArr). */
const lines = (r) => { if (typeof r.detailed_rack === "string" && r.detailed_rack.trim()) return rackFromText(r.detailed_rack); if (typeof r.pro_needs === "string" && r.pro_needs.trim()) return rackFromText(r.pro_needs); const g = Array.isArray(r.rack) && r.rack.length ? r.rack : r.gear && typeof r.gear === "object" && !Array.isArray(r.gear) ? r.gear.rack : r.gear; return Array.isArray(g) ? g : typeof g === "string" ? g.split(/,\s*/) : []; };
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let f; (f = files.shift());) for (const r of JSON.parse(zlib.gunzipSync(await get(SITE + f)).toString("utf8")).routes) {
    routes++;
    for (const s of lines(r)) {
      if (typeof s !== "string" || !s.trim() || (!isRackEntry(s) && isNonRackGear(s))) continue; // boots and axes are the packing list, sorted before this rule
      const g = fitGearLines([s], r.discipline), d = (by[r.discipline] ??= { rack: [], wall: [], notes: [], nothing: [] });
      const k = g.rack.length ? "rack" : g.wall.length ? "wall" : g.notes.length ? "notes" : "nothing"; d[k].push(`${r.id}: ${s}`);
    }
  }
}));
if (!routes) { console.error("audit:gear-fit: read ZERO routes — refusing to call that clean"); process.exit(1); }
for (const [d, v] of Object.entries(by)) { console.log(`\n${d}: ` + Object.entries(v).map(([k, a]) => `${k} ${a.length}`).join(", ")); for (const k of ["wall", "notes", "nothing"]) for (const s of v[k].filter((_, i, a) => i % Math.max(1, Math.floor(a.length / LIST)) === 0).slice(0, LIST)) console.log(`   ${k} | ${s.slice(0, 170)}`); }
console.log(`\naudit:gear-fit: ${routes} routes read. "nothing" lines print nowhere; clear them at the source when convenient. Report-only.`);
