// Day gain/loss corrections from audit:itinerary-gain-loss (2026-12-17). Each plan returns to its trailhead, so its days must
// climb what they drop; the days named here did not. Compare-and-set: a day is only changed when it still holds the audited
// figures. Writes the old plan to a rollback JSON first, one row per second.
import fs from "node:fs";
import { requireServiceKey, SUPABASE_URL, headers, patchRow } from "../lib/supabase-env.mjs";
const key = requireServiceKey();
// id -> [[gain,loss] before, [gain,loss] after] per day index
const FIX = {
  wa_three_fingers_r1: [[[4400,100],[4400,100]],[[2400,2400],[2400,2400]],[[0,3000],[100,4400]]],
  wa_three_fingers_r2: [[[4400,100],[4400,100]],[[2100,2100],[2100,2100]],[[0,3000],[100,4400]]],
  wa_three_fingers_south_peak_lookout: [[[4400,100],[4400,100]],[[1200,4200],[1200,5500]]],
  wa_prusik_peak_alpine_craggers_delight: [[[4500,500],[6200,500]],[[900,900],[900,900]],[[300,5800],[300,5800]]],
  wa_prusik_peak_sail_away: [[[4500,500],[6200,500]],[[700,700],[700,700]],[[300,5800],[300,5800]]],
  wa_prusik_peak_taylor_wood_route: [[[4500,500],[6200,500]],[[900,900],[900,900]],[[300,5800],[300,5800]]],
};
const roll = {};
for (const [id, days] of Object.entries(FIX)) {
  const r = await fetch(SUPABASE_URL + "/rest/v1/routes?select=id,itinerary&id=eq." + encodeURIComponent(id), { headers: headers(key) });
  const [row] = await r.json();
  if (!row) throw new Error("no row " + id);
  const it = JSON.parse(JSON.stringify(row.itinerary));
  if (it.days.length !== days.length) { console.log("SKIP " + id + ": day count changed"); continue; }
  let ok = true;
  days.forEach(([b, a], i) => { if (it.days[i].gainFt !== b[0] || it.days[i].lossFt !== b[1]) ok = false; it.days[i].gainFt = a[0]; it.days[i].lossFt = a[1]; });
  if (!ok) { console.log("SKIP " + id + ": figures differ from the audited ones"); continue; }
  roll[id] = row.itinerary;
  if (process.argv.includes("--dry")) { console.log("DRY " + id); continue; }
  fs.writeFileSync("scripts/rollback-day-gain-loss-2026-12-17.json", JSON.stringify(roll, null, 1));
  await patchRow("routes", id, { itinerary: it }, { key });
  console.log("wrote " + id);
  await new Promise((s) => setTimeout(s, 1500));
}
