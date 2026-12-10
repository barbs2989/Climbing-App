// Tier 50-99, wave 2, second precheck round: rewordings of the remaining 8-word runs, 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r287.json": {
    co_wolcott_crags_and_boulders: [["sit above I-70 near the town of Wolcott,", "sit above I-70 close to Wolcott,"]],
    md_morgan_run_nea: [["about 15 minutes northwest of Patapsco State Park.", "roughly a quarter hour's drive northwest of Patapsco State Park."]],
  },
  "batch-r288.json": { ny_middle_earth: [["Middle Earth is the main concentration of boulders at Nine Corner Lake,", "Middle Earth is where most of the Nine Corner Lake boulders cluster,"]] },
  "batch-r289.json": { ca_little_hunk: [["The southwest side has light, grainy rock, while much of the northeast face carries a patina.", "Rock on the southwest side is pale and grainy; a patina covers much of the northeast face."]] },
  "batch-r290.json": { co_badger_flats: [["around an hour west of Colorado Springs and northwest of Lake George,", "northwest of Lake George, roughly an hour's drive west of Colorado Springs,"]] },
  "batch-r291.json": { ma_wendell_state_forest: [["with a high concentration of easy and moderate boulders,", "most of them easy or moderate,"]] },
  "batch-r293.json": { ca_saddle_rocks_area: [["its faces hold some of the longest climbs in the park.", "its faces carry routes among the park's longest."]] },
  "batch-r294.json": {
    co_dry_creek_crag: [["Dry Creek Crag is a short sandstone cliff, about 30 to 50 feet tall,", "Dry Creek Crag is a sandstone cliff only about 30 to 50 feet tall,"]],
    co_turtle_lake: [["The rock is all sandstone of varying quality.", "Every wall is sandstone, and its quality varies."]],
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
