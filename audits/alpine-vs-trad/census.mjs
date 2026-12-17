// READ-ONLY census: every alpine + trad route (primary), with its area's type, parent type, pitches, grades.
import { requireServiceKey, selectAll } from "../../scripts/lib/supabase-env.mjs";
import fs from "node:fs";
const key = requireServiceKey();
const out = process.argv[2] || "census.json";
const cols = "id,name,area_id,discipline,disciplines,grade,rock_grade,alpine_grade,ice_grade,pitches,length_m,gain_ft,high_point_ft,dist_km,rack,rappels,descent_text,approach,classic";
const rows = {};
for (const d of ["alpine", "trad"]) { rows[d] = await selectAll("routes", cols, `discipline=eq.${d}`, { key, pageSize: 1000 }); console.log(d, rows[d].length); }
const areas = await selectAll("areas", "id,name,parent_id,area_type,region,elevation_ft,approach_min,dominant_discipline", "", { key, pageSize: 1000 });
console.log("areas", areas.length);
fs.writeFileSync(out, JSON.stringify({ rows, areas }));
