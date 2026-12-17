// Tier 20-49 wave 25b: reword precheck copy hits in r720-r734. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  724: { ma_00_rose_ledge_bouldering: [["a sprawling boulderfield below the Overhang Buttress and the Amphitheater,", "a wide boulderfield that spreads beneath the Overhang Buttress and Amphitheater,"]] },
  726: { nv_dreamland_gully: [["hold longer routes at a slightly under-vertical angle.", "hold longer routes on walls just short of vertical."]] },
  727: { nh_sweet_trail_boulders: [["which runs from Durham to the shores of Great Bay in Newmarket.", "which leads from Durham down to Great Bay at Newmarket."]] },
  730: { ri_woody_hill_south_county: [["Hollow is a ravine lined with granite walls, most of which suit scrambling better than bouldering,", "Hollow is a ravine whose granite walls are mostly scrambles rather than boulder problems,"]] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
