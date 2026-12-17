// Round 4 of the off-route pin pass (owner note, GPX item; 2026-12-02). Applies researched
// verdicts on pins that sit off the route's own recorded track: REMOVE drops the pin, MOVE sets
// it to the researched coordinate, KEEP leaves it. Each pin is re-read and must still match by
// index and name, or that route is skipped. Rollback saved before any write; patchRow paces
// writes (1 s); every row is re-read and compared BY CONTENT (JSONB reorders keys).
// Usage: node scripts/oneoff/gpx-offroute-apply-verdicts.mjs <verdicts.json> <rollback.json> [--dry]
//   verdicts.json: [{ id, pins: [{ index, name, verdict: "REMOVE"|"MOVE"|"KEEP", lat?, lng? }] }]
import fs from "fs";
import { SUPABASE_URL, headers, requireServiceKey, patchRow } from "../lib/supabase-env.mjs";

const [vFile, rollbackFile] = process.argv.slice(2);
const dry = process.argv.includes("--dry");
const verdicts = JSON.parse(fs.readFileSync(vFile, "utf8"));
const key = requireServiceKey();
const read = async id => (await (await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${id}&select=id,waypoints`, { headers: headers(key) })).json())[0];
const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(n => [n, x[n]])) : x));

const plan = [];
for (const v of verdicts) {
  const acts = v.pins.filter(p => p.verdict === "REMOVE" || p.verdict === "MOVE");
  if (!acts.length) continue;
  const row = await read(v.id);
  const wps = row?.waypoints || [];
  if (!acts.every(p => wps[p.index] && wps[p.index].name === p.name)) { console.log("SKIP changed since measured:", v.id); continue; }
  const drop = new Set(acts.filter(p => p.verdict === "REMOVE").map(p => p.index));
  const moves = new Map(acts.filter(p => p.verdict === "MOVE").map(p => [p.index, p]));
  const after = wps.map((w, i) => (moves.has(i) ? { ...w, lat: moves.get(i).lat, lng: moves.get(i).lng } : w)).filter((_, i) => !drop.has(i));
  plan.push({ id: v.id, before: wps, after, removed: [...drop].map(i => wps[i].name), moved: [...moves.keys()].map(i => wps[i].name) });
}
fs.writeFileSync(rollbackFile, JSON.stringify(plan.map(p => ({ id: p.id, waypoints: p.before, removed: p.removed, moved: p.moved })), null, 1));
console.log(`rollback ${rollbackFile}: ${plan.length} routes, removed ${plan.reduce((s, p) => s + p.removed.length, 0)}, moved ${plan.reduce((s, p) => s + p.moved.length, 0)}`);
if (dry) process.exit(0);
let bad = 0;
for (const p of plan) {
  await patchRow("routes", p.id, { waypoints: p.after });
  const back = await read(p.id);
  if (canon(back.waypoints) !== canon(p.after)) { bad++; console.log("RECONCILE FAIL", p.id); }
  else console.log("ok", p.id, "-" + p.removed.length, "moved " + p.moved.length);
}
console.log("done; reconcile failures:", bad);
