// Traverse audit follow-ups (owner note 2026-12-17), after the Ptarmigan repair:
//  - wa_enchantment_enchainment: the Mount Stuart pin stood 55 m off the summit on 9,273 ft of ground and stated 9,257;
//    moved to the Stuart area's own coordinate (local maximum, 9,354 ft on the 10 m raster) and 9,415 ft, the stored high point.
//  - wa_lena_lake_to_mt_stone_traverse: waypoints listed out of walking order (Scout Lake before Upper Lena Lake; Lake of the Angels,
//    which is BELOW the summit, before the pass). Reordered to TH, Lena Lake, creek, Upper Lena, Scout Pass, Scout Lake, St. Peter's Gate, Stone, Lake of the Angels, Putvin cliff.
import fs from "fs";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../lib/supabase-env.mjs";
const DRY = process.argv.includes("--dry");
const H = headers(requireServiceKey());
const get = async (id) => (await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=waypoints&id=eq.${id}`, { headers: H })).json())[0];
const saved = {};
{
  const id = "wa_enchantment_enchainment"; const r = await get(id); saved[id] = r;
  const waypoints = r.waypoints.map((w) => w.name === "Mount Stuart" ? { ...w, lat: 47.4750106, lng: -120.9022286, elev: 9415 } : w);
  if (!DRY) await patchRow("routes", id, { waypoints });
}
{
  const id = "wa_lena_lake_to_mt_stone_traverse"; const r = await get(id); saved[id] = r;
  const order = ["Lena Lake Trailhead", "Lena Lake", "Lena Creek crossing", "Upper Lena Lake", "Scout Pass", "Scout Lake", "St. Peter's Gate", "Mount Stone", "Lake of the Angels", "Putvin Trail"];
  const waypoints = order.map((n) => { const w = r.waypoints.filter((x) => x.name === n || (n.length > 10 && x.name.startsWith(n))); if (w.length !== 1) throw new Error("waypoint " + n + " x" + w.length); return w[0]; });
  if (waypoints.length !== r.waypoints.length) throw new Error("count changed");
  if (!DRY) await patchRow("routes", id, { waypoints });
}
if (!DRY) fs.writeFileSync(`scripts/rollback-traverse-audit-${Date.now()}.json`, JSON.stringify(saved, null, 1));
console.log(DRY ? "dry ok" : "written");
