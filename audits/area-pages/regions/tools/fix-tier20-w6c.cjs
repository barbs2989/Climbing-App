// Tier 20-49 wave 6c: r546-r548 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  546: {
    nl_fair_island: [["Expect crimps, pinches, gastons and jugs,", "Holds include crimps, pinches, gastons and jugs,"]],
    nl_north_shore_highway: [["Several crags near Corner Brook on Newfoundland's west coast sit on a hilltop", "North Shore Highway is a group of crags near Corner Brook on Newfoundland's west coast, on a hilltop"]],
  },
  547: {
    or_hunchback: [["Prime trad season runs from February through July.", "The main trad season runs from February through July."]],
  },
  548: {
    sd_breezy_point_boulders: [
      ["with Main Bouldering adding a pair more.", "with Main Bouldering adding two more."],
      ["and a good number of problems between V2 and V5. The hardest classics reach V9 to V10.", "and many problems between V2 and V5."],
    ],
    tn_graysville_dinner_branch: [
      ["near Graysville, Tennessee, on high quality sandstone.", "near Graysville, Tennessee, on sandstone."],
      ["Bachelor Buttress is the first crag reached when walking in and suits climbers who warm up on 5.11 and want to work on 5.12 and 5.13.", "Bachelor Buttress is the first crag reached when walking in."],
    ],
    ut_burma_road: [["with lots of problems, and it holds most of the hardest established climbing in the Burma area.", "and it holds most of the hardest problems in the Burma area."], ["and a few in the V3 to V5 range, and featured classics reach V8 to V9.", "and a few in the V3 to V5 range."]],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
