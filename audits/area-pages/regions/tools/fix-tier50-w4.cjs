// Tier 50-99, wave 4 (r313-r321): rewordings of the precheck's 8-word runs and review cuts, 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r313.json": {
    ca_tatooine: [["on a small hill west of Fairview Dry Lake, in northeast Apple Valley in California's High Desert.", "on a low hill in California's High Desert, in the northeast corner of Apple Valley just west of Fairview Dry Lake."]],
    ma_bolton_lancaster: [["is a small boulder field right off I-495.", "is a small field of boulders beside I-495."]],
  },
  "batch-r314.json": { tx_big_bend_national_park: [["The park's own climbing notes call most vertical rock unstable igneous rock or sharply fluted limestone, with limestone in the river canyons and Dog Canyon and igneous rock in the Chisos, Grapevine Hills and Pine Canyon.", "Most vertical rock in the park is either unstable igneous rock or sharply fluted limestone: limestone in Dog Canyon and the river canyons, igneous rock at Pine Canyon, Grapevine Hills and the Chisos."]] },
  "batch-r315.json": { wi_west_bluff_02_misery_rocks_the_pantry: [["sits at the south end of the West Bluff at Devil's Lake", "sits where the West Bluff at Devil's Lake ends to the south,"]] },
  "batch-r317.json": {
    ca_el_cariso: [["and Aid Hill has old pitons and a bolt ladder for aid practice.", "and Aid Hill offers a bolt ladder and some aging pitons to practise aid on."]],
    ca_sugarloaf: [["Its lower elevation and mostly south-southwest facing position make it an excellent winter crag.", "Lower than its neighbours and facing mostly south-southwest, it is a strong winter crag."]],
  },
  "batch-r318.json": {
    co_glacier_gorge_trailhead_ice: [["low-angle slabs, thin mixed climbs, free-hanging icicles, top-rope areas and full ice falls.", "thin mixed lines, low-angled slabs, hanging icicles, full ice falls and spots to top-rope."]],
    ma_crow_hill_and_leominster_area: [["The season there starts in March after a dry winter, or as late as June after a wet spring,", "The season there can open in March following a dry winter, or not until June following a wet spring,"]],
  },
  "batch-r319.json": { tn_dogwood: [["is a sandstone climbing area just outside Dayton, Tennessee, about forty minutes north of Chattanooga.", "is a sandstone climbing area in Tennessee, about forty minutes north of Chattanooga."]] },
  "batch-r321.json": { ct_east_side: [["Little Guys Area holds the most climbs, and Welcome Wall and El Duque Wall are two of the larger single walls.", "Little Guys Area holds the most climbs."]] },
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
