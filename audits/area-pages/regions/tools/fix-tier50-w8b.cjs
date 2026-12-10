const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const fixes = {
  "batch-r362.json": { nh_devil_s_den: [[", and the top of the crag looks out over the lake and the surrounding mountains", ""]] },
  "batch-r352.json": {
    nv_la_madre_north: [
      ["is a long hillside of limestone cliffs cut by a series of gullies, on the south side of State Route 157", "is a long limestone hillside, broken by gullies and lying south of State Route 157"],
      ["carries some of the hardest routes in the area", "holds several of the hardest lines around"],
    ],
  },
  "batch-r353.json": { sc_big_rock_boulders: [["on the south side of Big Rock Mountain", "on Big Rock Mountain's southern flank"]] },
  "batch-r354.json": { wi_1_box_canyon_boulders: [["The good side of the Godfather Boulder gets decent afternoon sun in late fall and early winter.", "In late fall and early winter, the main face of Godfather Boulder catches afternoon sun."]] },
  "batch-r357.json": { nh_wm_oliverian_notch: [["sits on the western edge of the White Mountains in New Hampshire", "lies at the western fringe of New Hampshire's White Mountains"]] },
  "batch-r359.json": {
    ca_indian_rock_2: [["The main area sits in shade most of the time, though the tops of some routes get sun, and", "Shade covers the main area for much of the day, with sun reaching only a few route tops, and"]],
    ca_sheep_pass_group_cg_area: [["with a mix of crack and face climbs from 5.7 to 5.11 and many moderate cracks", "offering both cracks and faces between 5.7 and 5.11, including plenty of moderate cracks"]],
  },
  "batch-r364.json": { al_noccalula_falls: [["Most of the roped routes are on the north side of the gorge and stay short", "The roped routes sit mainly on the gorge's north wall and are short"]] },
  "batch-r366.json": { nc_gold_coast_cliffs: [["is a run of broken cliff lines on the west side of Linville Gorge in North Carolina", "is a series of broken cliffs on Linville Gorge's west wall in North Carolina"]] },
  "batch-r370.json": { co_sleeping_rock_aka_sheep_s_nose_bouldering: [["The boulders sit at the base of the Sheep's Nose formation", "The boulders lie below the Sheep's Nose formation"]] },
};
for (const f of Object.keys(fixes)) {
  const skipNow = f === "batch-r362.json" ? { on_sudbury_area: "second source is a tourism page; the crags it covers differ from the first page" } : {};
  const p = path.join(dir, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(fixes[f])) for (const [o, n] of reps) {
    if (!b[id].blurb.includes(o)) throw new Error(f + " " + id + " missing: " + o);
    b[id].blurb = b[id].blurb.replace(o, n);
  }
  for (const [id, why] of Object.entries(skipNow)) { delete b[id]; b._skipped = b._skipped || {}; b._skipped[id] = why; }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("ok");
