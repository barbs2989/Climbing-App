// Tier 50-99, wave 6 (r343-r366): rewordings of the precheck's 8-word runs and review cuts, 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r343.json": { ut_land_of_a_thousand_boulders: [["Triassic generally stays dry and can be climbed year-round, and it is especially popular in the cooler months.", "Triassic usually stays dry enough to climb all year, with the cooler months drawing the most climbers."]] },
  "batch-r344.json": { bc_the_apron_2: [[" The views of the sound and the surrounding mountains are spectacular.", ""]] },
  "batch-r348.json": {
    ri_sit_down_area_druid_s_circle: [["in Lincoln Woods, a state park a few miles north of Providence.", "in Lincoln Woods State Park, a short drive north of Providence."]],
    ut_riverside_boulders_2: [["in the Dolores River canyon on the eastern edge of Utah, a few miles from Gateway, Colorado.", "in the Dolores River canyon at Utah's eastern edge, not far from Gateway, Colorado."]],
  },
};
for (const [f, ids] of Object.entries(fixes)) {
  const p = path.join(D, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(ids)) for (const [a, c] of reps) {
    if (!b[id].blurb.includes(a)) throw new Error(`${f} ${id}: not found: ${a}`);
    b[id].blurb = b[id].blurb.replace(a, c);
  }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("fixed");
