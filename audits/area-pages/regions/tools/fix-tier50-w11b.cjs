const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const fixes = {
  "batch-r391.json": { co_gateway_vicinity_aka_the_west_end: [["its Wingate sandstone offers many moderate cracks and a few bolted lines", "its Wingate sandstone holds plenty of mid-grade cracks plus some bolted routes"]] },
  "batch-r392.json": { nv_windy_canyon_boulders: [["on the east and south sides of Windy Peak", "on Windy Peak's eastern and southern flanks"]] },
  "batch-r393.json": {
    pa_hangar_18: [["The approach has the shortest walk and easiest route-finding of any Haycock area.", "Of all the Haycock areas, this one is the quickest and simplest to reach on foot."]],
    qc_grand_morne: [["The rock is sharp, and routes can be dirty from light traffic, with some loose blocks about.", "The stone is sharp, and light traffic leaves some routes dirty, with the odd loose block."]],
  },
};
const skips = {
  "batch-r402.json": { ca_woodcrest_ridge_boulders: "rock and season come from a tourism page" },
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
