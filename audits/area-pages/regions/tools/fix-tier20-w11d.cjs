// Tier 20-49 wave 11d: copy-hit rewords in r601, r605. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  601: {
    ca_south_face_5: [["The Lower Tier is smaller, with a few face routes and a few cracks reached across slabs,", "The Lower Tier is smaller, reached across slabs, with a handful of face climbs and crack lines,"]],
  },
  605: {
    nm_high_horns_the: [["The peaks include The Spike, The Spire, Razorback, Wildcat, Dingleberry, Lost Peak and The Wedge, and the climbing", "Razorback, The Wedge, Wildcat and The Spire are among its summits, and the climbing"]],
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
