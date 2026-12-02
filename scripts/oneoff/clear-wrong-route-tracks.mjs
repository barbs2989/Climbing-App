// Clear the stored track (and its elevations) on two routes whose recording is a DIFFERENT WAY UP the
// same peak than the route the page names (GPX item, round 4, 2026-12-02; owner: "make sure that the
// route is correct"). Researched against the route's own text and pins:
//
//   wa_eldorado_peak_eldorado_glacier_nw  the line follows the standard East Ridge / Inspiration side to the
//                                         summit; the FKT research of 2026-10-29 already rejected this shape
//                                         for the Northwest Couloir (research-data/gpx-tracks-fkt-wa-2026-10-29)
//   wa_mount_walkinshaw_scramble          the recording comes in from the north and never enters Royal Basin
//                                         (1.6-2.4 km away), where the route's text and all its pins go
//
// The route then shows its pins alone and the Add a track prompt. Each row is re-checked before it is
// written: still filed under the same peak, and still the same recording (its point count).
//
//   node scripts/oneoff/clear-wrong-route-tracks.mjs                        # dry run
//   node scripts/oneoff/clear-wrong-route-tracks.mjs --write --rollback DIR # rollback file in DIR, patch, re-read
import fs from "fs";
import path from "path";
import { SUPABASE_URL, headers, requireServiceKey, patchRow } from "../lib/supabase-env.mjs";
import { metresBetween, pointOf } from "../../lib/track.js";

const WRITE = process.argv.includes("--write");
const RB = process.argv.includes("--rollback") ? process.argv[process.argv.indexOf("--rollback") + 1] : null;
if (WRITE && !RB) { console.error("--write needs --rollback DIR (a folder outside git: the before-state holds whole tracks)"); process.exit(2); }
const TARGETS = {
  wa_eldorado_peak_eldorado_glacier_nw: { area: "wa_main_peak", pts: 180 },
  wa_mount_walkinshaw_scramble: { area: "wa_mount_walkinshaw", pts: 2358 },
};
const ids = Object.keys(TARGETS);
const k = requireServiceKey();
const get = async p => { const r = await fetch(`${SUPABASE_URL}/rest/v1/${p}`, { headers: headers(k), signal: AbortSignal.timeout(30000) }); const t = await r.text(); if (!r.ok) throw new Error(`${p} -> ${r.status} ${t.slice(0, 200)}`); return JSON.parse(t); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const plan = [];
for (const id of ids) {
  await sleep(1000);
  const r = (await get(`routes?select=id,name,area_id,gpx,elev_pts&id=eq.${id}`))[0];
  if (!r) { console.log(`${id}: NOT FOUND, skipped`); continue; }
  if (r.area_id !== TARGETS[id].area) { console.log(`${id}: filed under ${r.area_id}, not ${TARGETS[id].area}, skipped`); continue; }
  if (!Array.isArray(r.gpx) || r.gpx.length < 2) { console.log(`${id}: no track now, skipped`); continue; }
  if (r.gpx.length !== TARGETS[id].pts) { console.log(`${id}: the track has ${r.gpx.length} points now, not ${TARGETS[id].pts} — a different recording, skipped`); continue; }
  const g = r.gpx.map(pointOf); let m = 0; for (let i = 1; i < g.length; i++) m += metresBetween(g[i - 1], g[i]);
  console.log(`${id} (${r.name}): ${r.gpx.length} points, ${(m / 1000).toFixed(1)} km -> clear track and elevations`);
  plan.push({ id, before: { gpx: r.gpx, elev_pts: r.elev_pts } });
}
if (!WRITE) { console.log(`\ndry run: ${plan.length} row(s) would be cleared. --write --rollback DIR to apply.`); process.exit(0); }
fs.mkdirSync(RB, { recursive: true });
const rbFile = path.join(RB, "rollback-clear-wrong-route-tracks.json");
fs.writeFileSync(rbFile, JSON.stringify({ note: "gpx and elev_pts before clear-wrong-route-tracks.mjs; restore with patchRow('routes', id, before)", at: new Date().toISOString(), rows: plan }));
for (const p of plan) { await patchRow("routes", p.id, { gpx: null, elev_pts: null }); await sleep(1000); }
const back = await get(`routes?select=id,gpx,elev_pts&id=in.(${plan.map(p => p.id).join(",")})`);
let bad = 0;
for (const p of plan) { const b = back.find(x => x.id === p.id); if (!b || b.gpx !== null || b.elev_pts !== null) { bad++; console.log(`  NOT CLEARED: ${p.id}`); } }
console.log(`\n${plan.length - bad} of ${plan.length} cleared and re-read as null. Rollback: ${rbFile}`);
process.exit(bad ? 1 : 0);
