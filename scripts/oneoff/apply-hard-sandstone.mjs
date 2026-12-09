// HARD SANDSTONE (owner, 2026-12-02, conditions accuracy round 6): mark the crags whose climbing rock is a
// quartz-cemented / quartz-arenite sandstone as areas.rock = 'quartz-cemented sandstone' (basis 'researched'),
// so the crag score treats it as family hardsandstone (24 h to dry, no "weak when wet" 1-star cap).
//
// HOW A CRAG IS DECIDED: by FORMATION, not region. Every area east of 100 W whose rock is sandstone (not
// conglomerate) was grouped into its crag system (path to depth 4), and the system's busiest area was looked up
// on Macrostrat's geologic map (scripts/lib/mapped-rock.mjs, the same ring walk as derive-area-rock). A system is
// hard only when that unit is one of the formations below, each confirmed as quartz-rich / quartz-cemented by a
// geological survey or a published abstract (2026-12-02):
//   Corbin Sandstone (Grundy/Lee Fm, Red River Gorge)  quartzose, conglomeratic          USGS Geolex Corbin; KGS 2005 Natural Bridge guide
//   Grundy Formation in Kentucky                         the Corbin's host on the RRG map  KGS 2005 (Corbin "now a member of the Grundy")
//   Lee Formation                                        "primarily quartzose"             USGS PP 1151-H; AAPG abstract 1990
//   Nuttall Sandstone / New River Formation             silica-cemented quartz arenite, ~98% quartz   e-WV; NPS New River Gorge geology
//   Rockcastle Sandstone, Bee Rock Formation            > 90% quartz                       GSA SE 2003 abstract
//   Warren Point Sandstone, Sewanee Conglomerate,       Pennsylvanian quartz arenites      GSA SE 2006 abstract (Sewanee shelters)
//     Crab Orchard Mountains Group
//   Caseyville Formation                                 "nearly pure quartz sandstone (quartz arenite)"   ISGS ILSTRAT Caseyville
//   Pottsville Formation (Alabama, Pennsylvania)        quartzose sandstone and conglomerate              USGS Geolex Pine/Shades/Wolf Ridge members
//   Tuscarora Formation                                  quartz arenite (Seneca Rocks)
// NOT hard (left with the cap): everything else, including Arkansas's Bloyd/Hale/Atoka (Horseshoe Canyon Ranch,
// Sam's Throne: no source found calling them quartz-cemented), Ohio's Black Hand and Allegheny-Pottsville
// undifferentiated, Wisconsin's and Minnesota's Cambrian sandstone, and every system the map could not read.
//
// Usage: node scripts/oneoff/apply-hard-sandstone.mjs --units <units.json> --east <east.json> [--apply]
//   Without --apply it prints the plan. With it, patches each area through patchRow (exactly one row each),
//   paced, and re-reads every written row to reconcile. Hold a dbslot (~/dev/db-throttle) first.
import { readFileSync, writeFileSync } from "node:fs";
import { patchRow, requireServiceKey, selectAll } from "../lib/supabase-env.mjs";
import { rockFamily } from "../../lib/rockType.js";

export const HARD_UNITS = [
  /corbin sandstone/i, /\blee formation/i, /\bnuttall\b/i, /new river formation/i, /rockcastle/i, /bee rock formation/i,
  /warren point/i, /sewanee/i, /crab orchard mountains/i, /caseyville/i, /pottsville formation/i, /tuscarora/i,
];
// ONE MAP POINT CAN MISS A GORGE: the busiest area's coordinate is often the rim or the parking, so the map reads
// the unit above or below the cliff. These systems were checked by hand and their cliff rock is sourced:
export const OVERRIDES = {
  "usa.west_virginia.wv_new_river_gorge_the.wv_new_river_gorge_proper": "Nuttall Sandstone (NPS New River Gorge geology: the lower gorge's cliffs; map read the Kanawha above the rim)",
  "usa.west_virginia.wv_northern_wv.wv_coopers_rock_state_forest": "Connoquenessing Sandstone of the Pottsville, quartz-rich (e-WV; map read the Mauch Chunk below)",
};
// Left WITH the cap for want of a source naming the cliff's unit: Jackson Falls IL (Caseyville or Tradewater),
// Cheat Canyon WV, Guest River Gorge and the Breaks VA (Norton), Horse Pens 40 and Sand Rock AL (mapped as residuum
// and Parkwood shale; no source names the Pottsville there, and HP40 has sandstone that "crumbles to the touch").
// Seneca Rocks WV is not here at all: 298 of its routes' areas already said quartzite (Tuscarora), and the round-6
// follow-up set its 90 sandstone-filed areas to quartzite too.
// Written 2026-12-02: 1,547 PATCHes, each one row (patchRow); the read-back ran by id afterwards (the whole-table
// filter read below timed out under load).
// The Grundy Formation is hard only where it carries the Corbin: in Kentucky. In Tennessee the Gizzard Group holds the
// Warren Point Sandstone, the cliff-former of the Tennessee Wall, Sunset and Denny Cove (USGS Geolex Gizzard), and the
// plateau's "Pennsylvanian undifferentiated" in Georgia and Tennessee is that same Lookout/Warren Point interval (Rocktown).
export function hardUnit(unit, state, system) {
  if (system && OVERRIDES[system]) return true;
  const u = String(unit || "");
  if (!u) return false;
  if (/grundy formation/i.test(u)) return state === "kentucky";
  if (/gizzard group/i.test(u)) return state === "tennessee";
  if (/^pennsylvanian undifferentiated$/i.test(u.trim())) return state === "georgia" || state === "tennessee";
  if (/allegheny and pottsville/i.test(u)) return false; // Ohio's undifferentiated map unit: not one rock
  return HARD_UNITS.some((re) => re.test(u));
}

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const APPLY = process.argv.includes("--apply");
const units = JSON.parse(readFileSync(arg("--units"), "utf8"));
const east = JSON.parse(readFileSync(arg("--east"), "utf8"));
const sysOf = (a) => String(a.path || "").split(".").slice(0, 4).join(".");
const hardSys = new Set(Object.entries(units).filter(([k, v]) => hardUnit(v.unit, k.split(".")[1], k)).map(([k]) => k));
const targets = east.filter((a) => hardSys.has(sysOf(a)) && rockFamily(a.rock) === "sandstone" && !/conglomerate/i.test(a.rock));
const perSys = {};
for (const a of targets) { const k = sysOf(a); (perSys[k] ||= { areas: 0, routes: 0, unit: OVERRIDES[k] ? "OVERRIDE: " + OVERRIDES[k].slice(0, 40) : units[k].unit }); perSys[k].areas++; perSys[k].routes += a.route_count || 0; }
console.log(JSON.stringify({ hardSystems: hardSys.size, areas: targets.length, routes: targets.reduce((s, a) => s + (a.route_count || 0), 0) }));
for (const [k, v] of Object.entries(perSys).sort((a, b) => b[1].routes - a[1].routes)) console.log(String(v.routes).padStart(5), String(v.areas).padStart(4), k, "|", v.unit);
const out = arg("--plan"); if (out) writeFileSync(out, JSON.stringify(targets.map((a) => ({ id: a.id, from: a.rock, basis: a.rock_basis })), null, 1));
if (!APPLY) process.exit(0);

requireServiceKey();
let done = 0;
for (const a of targets) {
  await patchRow("areas", a.id, { rock: "quartz-cemented sandstone", rock_basis: "researched" });
  if (++done % 100 === 0) console.log("written", done);
  await new Promise((r) => setTimeout(r, 120));
}
// Reconcile: a 200 is not proof the row changed.
const ids = new Set(targets.map((a) => a.id));
const back = await selectAll("areas", "id,rock,rock_basis", "rock=eq.quartz-cemented%20sandstone", { pageSize: 1000 });
const have = new Set(back.filter((r) => r.rock_basis === "researched").map((r) => r.id));
const missing = [...ids].filter((id) => !have.has(id));
console.log(JSON.stringify({ written: done, readBack: [...ids].filter((id) => have.has(id)).length, missing: missing.length, sample: missing.slice(0, 5) }));
if (missing.length) process.exit(1);
