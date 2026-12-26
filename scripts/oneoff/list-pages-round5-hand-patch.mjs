#!/usr/bin/env node
// List pages round 5: the handful of corrections enrich:apply cannot make, because it never sets
// `description` or `grade`. Reads { "<route id>": { "<column>": value } }, saves each row's current
// values to a rollback file, patches one row at a time through patchRow (paced, exactly-one-row),
// then re-reads every row and compares.
//
//   node scripts/oneoff/list-pages-round5-hand-patch.mjs <patch.json> <rollback.json>          preview
//   node scripts/oneoff/list-pages-round5-hand-patch.mjs <patch.json> <rollback.json> --apply
import fs from "node:fs";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../lib/supabase-env.mjs";

const ALLOWED = new Set(["description", "grade", "gain_ft", "dist_km", "approach", "descent_text"]);
const [patchFile, rollbackFile] = process.argv.slice(2);
const apply = process.argv.includes("--apply");
if (!patchFile || !rollbackFile) { console.error("usage: <patch.json> <rollback.json> [--apply]"); process.exit(2); }
const patch = JSON.parse(fs.readFileSync(patchFile, "utf8"));
const ids = Object.keys(patch);
for (const id of ids) for (const c of Object.keys(patch[id])) if (!ALLOWED.has(c)) throw new Error(`${id}: column ${c} is not one this script may set`);

const key = requireServiceKey();
async function read() {
  const cols = ["id", "name", "area_id", ...ALLOWED].join(",");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/routes?select=${cols}&id=in.(${ids.map(i => `"${i}"`).join(",")})`, { headers: headers(key), signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`read -> ${res.status} ${(await res.text()).slice(0, 200)}`);
  return Object.fromEntries((await res.json()).map(r => [r.id, r]));
}

const before = await read();
const missing = ids.filter(i => !before[i]);
if (missing.length) throw new Error(`no such route: ${missing.join(", ")}`);
const rollback = {};
for (const id of ids) {
  rollback[id] = Object.fromEntries(Object.keys(patch[id]).map(c => [c, before[id][c]]));
  for (const c of Object.keys(patch[id])) console.log(`${id} (${before[id].name}) ${c}:\n   was: ${JSON.stringify(before[id][c])}\n   now: ${JSON.stringify(patch[id][c])}`);
}
if (!apply) { console.log(`\npreview only: ${ids.length} routes. Add --apply to write.`); process.exit(0); }
fs.writeFileSync(rollbackFile, JSON.stringify(rollback, null, 1));
for (const id of ids) await patchRow("routes", id, patch[id]);
const after = await read();
let bad = 0;
for (const id of ids) for (const c of Object.keys(patch[id])) {
  if (JSON.stringify(after[id][c]) !== JSON.stringify(patch[id][c])) { bad++; console.error(`NOT landed: ${id} ${c}`); }
}
console.log(bad ? `${bad} fields did not land` : `${ids.length} routes verified on re-read`);
process.exit(bad ? 1 : 0);
