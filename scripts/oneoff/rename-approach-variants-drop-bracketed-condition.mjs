#!/usr/bin/env node
// A way in's NAME is a name. Owner note, 2026-10-25 (Whitehorse, Northwest Shoulder): "this text isn't
// well for ui: Snow Gulch direct (deep snow only)". 18 way-in names on 17 routes carried a bracketed
// CONDITION ("(deep snow only)", "(late season, once the couloir has melted out)", "(standard)") that
// the card's own season window, its WHY GO THIS WAY line or its Most used badge already states, so the
// card said it twice and the name wrapped. The bracket is dropped; nothing else in the variant changes.
// Brackets that IDENTIFY the way in stay: a road number "(FR 4096)", "(Chair 8)", "(Holden Village)",
// a face "(west face)".
//
// Declared-state: each rename names the route's area and the exact old name at that index, and refuses
// if the live row differs. Writes one row at a time, paced, then re-reads and reconciles. The picked way
// in is keyed by name (lib/approaches.js approachKeyOf), so a shared `?approach=` link to one of these 18
// cards falls back to the route's default way in; nothing is stored under the key.
//
//   node scripts/oneoff/rename-approach-variants-drop-bracketed-condition.mjs [--apply]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { patchRow, SUPABASE_URL, headers, requireServiceKey } from "../lib/supabase-env.mjs";

const APPLY = process.argv.includes("--apply");
const RENAMES = [
  ["wa_chair_peak_northeast_buttress", "wa_chair_peak", 0, "Source Lake basin to the divide (summer and fall rock)", "Source Lake basin to the divide"],
  ["wa_cloudy_peak_southwest_slopes", "wa_cloudy_peak", 0, "Phelps Creek and Spider Gap (standard)", "Phelps Creek and Spider Gap"],
  ["wa_colchuck_peak_colchuck_glacier", "wa_colchuck_peak", 0, "Colchuck Lake, snow-covered glacier (early season)", "Colchuck Lake, snow-covered glacier"],
  ["wa_colchuck_peak_colchuck_glacier", "wa_colchuck_peak", 1, "Colchuck Lake, bare-ice glacier (late season)", "Colchuck Lake, bare-ice glacier"],
  ["wa_forbidden_peak_west_ridge", "wa_forbidden_peak", 1, "Cat Scratch gullies (late season, once the couloir has melted out)", "Cat Scratch gullies"],
  ["wa_glacier_peak_sitkum_glacier", "wa_glacier_peak", 1, "White Chuck River Trail #643 (closed since the 2003 flood)", "White Chuck River Trail #643"],
  ["wa_ingalls_peak_south_ridge", "wa_ingalls_peak", 1, "Ingalls Way Alternate #1390.2 through Headlight Basin (the camping branch)", "Ingalls Way Alternate #1390.2 through Headlight Basin"],
  ["wa_lizard_mountain_south_route", "wa_lizard_mountain", 1, "From the south — Downey Creek and Bachelor Creek (road closed at milepost 12)", "From the south — Downey Creek and Bachelor Creek"],
  ["wa_eldorado_peak_east_ridge", "wa_main_peak", 1, "Late-spring snow cover (skis or boots)", "Late-spring snow cover"],
  ["wa_mount_shuksan_north_face", "wa_mount_shuksan_climbs", 0, "White Salmon Lodge road (standard)", "White Salmon Lodge road"],
  ["wa_mount_shuksan_sulphide_glacier", "wa_mount_shuksan_climbs", 0, "Shannon Ridge Trail #742 (standard)", "Shannon Ridge Trail #742"],
  ["wa_early_winter_couloir", "wa_north_early_winters_spire", 0, "Spire Gully from the SR-20 hairpin (snow)", "Spire Gully from the SR-20 hairpin"],
  ["wa_south_early_winter_spire_direct_east_buttress", "wa_south_early_winters_spire", 0, "Spire Gully from the SR-20 hairpin (dry)", "Spire Gully from the SR-20 hairpin"],
  ["wa_south_early_winter_spire_southwest_couloir", "wa_south_early_winters_spire", 0, "Blue Lake Trail into the west basin (snow)", "Blue Lake Trail into the west basin"],
  ["wa_the_brothers_south_couloir", "wa_the_brothers", 0, "Lena Lake and the Brothers climbers' path (summer)", "Lena Lake and the Brothers climbers' path"],
  ["wa_three_fingers_south_peak_lookout", "wa_three_fingers", 0, "Tupso Pass trailhead, Trail #641 (road drivable)", "Tupso Pass trailhead, Trail #641"],
  ["wa_whitehorse_mountain_nw_shoulder", "wa_whitehorse_mountain", 1, "Snow Gulch direct (deep snow only)", "Snow Gulch direct"],
  ["wa_winter_spring_ice_snow_mixed_2_northeast_slabs", "wa_winter_spring_ice_snow_mixed_2", 0, "Alpental valley to the northeast basin (winter)", "Alpental valley to the northeast basin"],
];

const key = requireServiceKey();
const read = async (id) => {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=eq.${encodeURIComponent(id)}&select=id,area_id,approach_variants`, { headers: headers(key) });
  if (!res.ok) throw new Error(`GET ${id} -> ${res.status} ${(await res.text()).slice(0, 200)}`);
  const rows = await res.json();
  if (rows.length !== 1) throw new Error(`${id}: ${rows.length} rows`);
  return rows[0];
};
const byRoute = new Map();
for (const [id, area, i, from, to] of RENAMES) { if (!byRoute.has(id)) byRoute.set(id, { area, edits: [] }); byRoute.get(id).edits.push({ i, from, to }); }

const rollback = {}; let wrote = 0, already = 0, refused = 0;
for (const [id, { area, edits }] of byRoute) {
  const row = await read(id);
  if (row.area_id !== area) { console.error(`REFUSING ${id}: area is ${row.area_id}, declared ${area}`); refused++; continue; }
  const vars = Array.isArray(row.approach_variants) ? row.approach_variants : null;
  if (!vars) { console.error(`REFUSING ${id}: no approach_variants array`); refused++; continue; }
  const next = vars.map((v) => (v && typeof v === "object" ? { ...v } : v)); let changed = false, bad = false;
  for (const e of edits) {
    const cur = next[e.i] && next[e.i].name;
    if (cur === e.to) { already++; continue; }
    if (cur !== e.from) { console.error(`REFUSING ${id}[${e.i}]: name is ${JSON.stringify(cur)}, declared ${JSON.stringify(e.from)}`); bad = true; continue; }
    if (next.some((v, j) => j !== e.i && v && v.name === e.to)) { console.error(`REFUSING ${id}[${e.i}]: another way in is already named ${JSON.stringify(e.to)}`); bad = true; continue; }
    next[e.i].name = e.to; changed = true; console.log(`${id}[${e.i}]: ${e.from}  ->  ${e.to}`);
  }
  if (bad) { refused++; continue; }
  if (!changed) continue;
  if (!APPLY) continue;
  rollback[id] = { approach_variants: vars };
  await patchRow("routes", id, { approach_variants: next }, { key });
  const after = await read(id);
  for (const e of edits) if (!(after.approach_variants[e.i] && after.approach_variants[e.i].name === e.to)) throw new Error(`${id}[${e.i}]: re-read does not show the new name`);
  if (JSON.stringify(after.approach_variants.map((v) => ({ ...v, name: null }))) !== JSON.stringify(vars.map((v) => ({ ...v, name: null })))) throw new Error(`${id}: something other than a name changed`);
  wrote++;
  await new Promise((r) => setTimeout(r, 1200));
}
if (APPLY && wrote) {
  const f = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", `rollback-approach-variant-names-${Date.now()}.json`);
  fs.writeFileSync(f, JSON.stringify(rollback, null, 1)); console.log(`rollback: ${f}`);
}
console.log(`${APPLY ? "applied" : "dry run"}: ${wrote} routes written, ${already} names already as declared, ${refused} refused`);
process.exit(refused ? 1 : 0);
