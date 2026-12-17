// Read-only: print the routes already filed under each named area id (and its children) so a research brief can avoid duplicates.
//   node scripts/oneoff/census-peak-routes.mjs out.json id1 id2 ...
import fs from "fs";
import { SUPABASE_URL, requireServiceKey, headers } from "../lib/supabase-env.mjs";
const [out, ...ids] = process.argv.slice(2);
const key = requireServiceKey();
const get = async q => { const r = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, { headers: headers(key) }); if (!r.ok) throw new Error(q + " " + r.status); return r.json(); };
const res = {};
for (const id of ids) {
  const [a] = await get(`areas?id=eq.${id}&select=id,name,area_type,parent_id,lat,lng,elevation_ft,route_count`);
  const kids = await get(`areas?parent_id=eq.${id}&select=id,name,route_count`);
  const areaIds = [id, ...kids.map(k => k.id)];
  const routes = await get(`routes?area_id=in.(${areaIds.join(",")})&select=id,area_id,name,grade,discipline,pitches,length_m&limit=200`);
  res[id] = { area: a, kids, routes };
  await new Promise(z => setTimeout(z, 600));
}
fs.writeFileSync(out, JSON.stringify(res, null, 1));
for (const [id, v] of Object.entries(res)) console.log(id, v.area?.name, v.area?.parent_id, "routes", v.routes.length, v.routes.slice(0, 12).map(r => `${r.name} ${r.grade}`).join(" | "));
