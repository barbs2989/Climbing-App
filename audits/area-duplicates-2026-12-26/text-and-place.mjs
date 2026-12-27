// After the folds in plan.json: descriptions that no longer say what the area holds, and Oliverian Notch's ice
// climbs filed inside the notch. (An area with sub-areas cannot hold climbs itself, so that pair nests, not folds.)
//   node audits/area-duplicates-2026-12-26/text-and-place.mjs [--apply]
import { runDataJob } from "../../scripts/lib/data-job.mjs";
import { selectAllIn } from "../../scripts/lib/supabase-env.mjs";
const now = new Map((await selectAllIn("areas", "id,blurb", "id", ["ct_grey_matter_area_the", "co_alberta_falls_wall"])).map((r) => [r.id, r.blurb || ""]));
const swap = (id, from, to) => { const b = now.get(id); if (!b.includes(from)) throw new Error(`${id}: the description is not as read`); return b.replace(from, to); };
await runDataJob({ job: "area-duplicates-text-and-place", table: "areas", plan: [
  { id: "co_daniels_park", expect: { name: "Daniels Park", parent_id: "co_denver_south", blurb: "A small gneiss bouldering area at Daniels Park in the South Platte region. Four routes are recorded." },
    set: { blurb: "Daniels Park is a small climbing spot close to Denver, in a park people also visit for the view. It has two trad climbs, 5.7+ and 5.10, and four boulder problems up to V4. The rock is coarse near the top and gets better farther down the hill." } },
  { id: "ct_grey_matter_area_the", expect: { name: "Grey Matter Area, The", blurb: now.get("ct_grey_matter_area_the") },
    set: { blurb: swap("ct_grey_matter_area_the", "It has six routes: five sport lines and one trad crack.", "It has six routes, five sport lines and one trad crack, and five boulder problems up to V4.").replace("Grades run from", "Route grades run from") } },
  { id: "co_alberta_falls_wall", expect: { name: "Alberta Falls Wall", blurb: now.get("co_alberta_falls_wall") },
    set: { blurb: swap("co_alberta_falls_wall", "Six ice and mixed routes climb it,", "In summer it has one 5.11 trad route. In winter six ice and mixed routes climb it,") } },
  { id: "ca_uphill_boulder_3", expect: { name: "Uphill Boulder", parent_id: "ca_muffins_and_waterfall_boulders", blurb: null },
    set: { blurb: "Uphill Boulder is a pair of sandstone boulders in the Muffins group at Castle Rock State Park. They sit about a hundred feet above the Middle Muffin, trending slightly left. One V4 problem is on file." } },
  { id: "nh_oliverian_notch", expect: { name: "Oliverian Notch", parent_id: "nh_western_nh" }, set: { name: "Oliverian Notch Ice Climbs", parent_id: "nh_wm_oliverian_notch" } },
] });
