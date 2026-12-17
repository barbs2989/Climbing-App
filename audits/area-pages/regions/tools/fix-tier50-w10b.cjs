const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const fixes = {
  "batch-r389.json": { az_chessman_area: [[" Sitting low on the mountain, it suits a relaxed day of cragging.", ""]] },
  "batch-r396.json": { ca_hvcg_west: [["HVCG West is a bouldering area in the Hidden Valley section of Joshua Tree, California, at about 4,200 feet.", "The west side of the Hidden Valley Campground boulders sits in Joshua Tree, California, at about 4,200 feet."]] },
};
const skips = {
  "batch-r388.json": {
    wv_main_wall: "both pages cover the parent gorge; rock and route-length facts come from a tourism page",
    wa_lake_cushman: "second page is the parent forest page and supports only one fact",
  },
  "batch-r389.json": { ca_cathedral_range: "second source is a classics list" },
};
for (const f of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const p = path.join(dir, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(fixes[f] || {})) for (const [o, n] of reps) {
    if (!b[id].blurb.includes(o)) throw new Error(f + " " + id + " missing: " + o);
    b[id].blurb = b[id].blurb.replace(o, n);
  }
  for (const [id, why] of Object.entries(skips[f] || {})) {
    if (!b[id]) throw new Error(f + " no entry " + id);
    delete b[id]; b._skipped = b._skipped || {}; b._skipped[id] = why;
  }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("ok");
