// Saves what the routes in an apply file hold NOW, for the fields the file sets, before enrich:apply writes them.
//   node scripts/oneoff/list-pages-round4-rollback.mjs <apply.json> <rollback.json>
import fs from "node:fs";
import { SUPABASE_URL, headers, requireServiceKey } from "../lib/supabase-env.mjs";
const [, , inPath, outPath] = process.argv;
const key = requireServiceKey();
const apply = JSON.parse(fs.readFileSync(inPath, "utf8"));
const ids = Object.keys(apply), out = {};
for (let i = 0; i < ids.length; i += 30) {
  const part = ids.slice(i, i + 30);
  const r = await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,area_id,overview,approach,descent_text,season,hazards,gain_ft,dist_km,rappels&id=in.(${part.map(encodeURIComponent).join(",")})`, { headers: headers(key) });
  if (!r.ok) throw new Error(r.status + " " + (await r.text()).slice(0, 200));
  for (const row of await r.json()) {
    if (row.area_id !== apply[row.id].area) throw new Error(`${row.id}: area ${row.area_id} is not the ${apply[row.id].area} the batch names`);
    out[row.id] = { area_id: row.area_id };
    for (const k of Object.keys(apply[row.id].set)) out[row.id][k] = row[k];
  }
  await new Promise(res => setTimeout(res, 400));
}
const missing = ids.filter(id => !out[id]);
if (missing.length) throw new Error("not in the database: " + missing.join(", "));
fs.writeFileSync(outPath, JSON.stringify(out, null, 1));
const filled = Object.entries(out).flatMap(([id, o]) => Object.entries(o).filter(([k, v]) => k !== "area_id" && v != null && v !== "" && !(Array.isArray(v) && !v.length)).map(([k]) => id + "." + k));
console.log(`${ids.length} routes saved to ${outPath}; ${filled.length} field(s) already hold a value:`);
for (const f of filled) console.log("  " + f);
