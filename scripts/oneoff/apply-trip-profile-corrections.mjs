// Corrects stored waypoint DISTANCES that disagree with the published figure for the same place, so every
// route through one place states one figure (owner's TRIP PROFILE note: "it must match up among sections").
// Found by round 3's cross-check (research-data/trip-profile-2026-12-02/CORRECTIONS.json, each with its
// sources). Each correction names the route, the waypoint, the value now stored and the value to store:
//   { id, name, from, to }       one waypoint's distMi, refused unless it still reads `from`;
//   { id, clear: true, expect }  a whole list set back to [] (a figure found disputed, and nothing else on
//                                the list), refused unless the stored list's NAMES are exactly `expect`.
// Rollback JSON first, one write at a time (patchRow paces), re-read after every write, stop on a slow one.
//   node scripts/oneoff/apply-trip-profile-corrections.mjs [--dry] CORRECTIONS.json
import "../lib/load-env.mjs";
import fs from "fs";
import path from "path";
import { selectAll, requireServiceKey, patchRow } from "../lib/supabase-env.mjs";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const file = args.find((a) => !a.startsWith("--"));
const { corrections } = JSON.parse(fs.readFileSync(file, "utf8"));
const key = requireServiceKey();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, x[q]])) : x));
const rbFile = path.join("scripts", `rollback-trip-profile-corrections-${Date.now()}.json`);
const rollback = [], done = [], refused = [];
const byId = new Map();
for (const c of corrections) byId.set(c.id, [...(byId.get(c.id) || []), c]);
for (const [id, cs] of byId) {
  const t0 = Date.now();
  const [row] = await selectAll("routes", "id,waypoints", `id=eq.${id}`, { key, pageSize: 10 });
  if (Date.now() - t0 > 10000) { console.error(`read of ${id} took ${Date.now() - t0} ms — database slow, stopping`); break; }
  if (!row || !Array.isArray(row.waypoints)) { refused.push({ id, why: "route or waypoints missing" }); continue; }
  let wps = row.waypoints.map((w) => ({ ...w }));
  const changes = [];
  for (const c of cs) {
    if (c.clear) {
      if (canon(row.waypoints.map((w) => w.name)) !== canon(c.expect)) { refused.push({ id, why: "stored list is not the one expected; not cleared" }); continue; }
      wps = []; changes.push("cleared"); continue;
    }
    const hits = wps.filter((w) => w.name === c.name);
    if (hits.length !== 1) { refused.push({ id, name: c.name, why: `${hits.length} waypoints of that name` }); continue; }
    if (Number(hits[0].distMi) !== c.from) { refused.push({ id, name: c.name, why: `stored ${hits[0].distMi}, expected ${c.from}` }); continue; }
    hits[0].distMi = c.to; changes.push(`${c.name}: ${c.from} -> ${c.to}`);
  }
  if (!changes.length) continue;
  const known = wps.filter((w) => w.distMi != null && w.distMi !== "").map((w) => Number(w.distMi));
  if (known.some((d, k) => k && d < known[k - 1])) { refused.push({ id, why: "the corrected distances would be out of order: " + known.join(", ") }); continue; }
  if (dry) { done.push({ id, changes, dry: true }); continue; }
  rollback.push({ id, waypoints: row.waypoints });
  fs.writeFileSync(rbFile, JSON.stringify(rollback, null, 1));
  const tw = Date.now();
  await patchRow("routes", id, { waypoints: wps });
  const [back] = await selectAll("routes", "id,waypoints", `id=eq.${id}`, { key, pageSize: 10 });
  const ok = back && canon(back.waypoints) === canon(wps);
  done.push({ id, changes, verified: ok });
  if (!ok) { console.error(`${id}: re-read does not match — stopping`); break; }
  if (Date.now() - tw > 10000) { console.error(`write of ${id} slow — stopping`); break; }
  await sleep(1000);
}
console.log(JSON.stringify({ done, refused, rollback: dry ? null : rbFile }, null, 1));
