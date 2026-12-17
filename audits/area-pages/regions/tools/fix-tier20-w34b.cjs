// Tier 20-49 wave 34b: precheck rewording r793-r794 and review cuts r798-r800. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  793: { az_castle_rock: [["just north of the Village of Oak Creek,", "a little way north of the Village of Oak Creek,"]] },
  794: { az_hog_heaven: [["The Upper Wall is a low-slung wall up and left of the Main Wall.", "The Upper Wall is a short wall above the Main Wall and to its left."]] },
  800: {
    ca_willow_hole_area: [["in Joshua Tree National Park, and counts among the more remote places to climb in the park.", "in Joshua Tree National Park."]],
    co_cougar: [["Sport climbing is the main draw, with many trad lines as well.", "Sport climbing is the main style, with some trad lines as well."]],
  },
};
const skips = { 798: { ca_narrows_right_2: "No page about the region itself; both sources are single sub-area pages." } };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { if (!b[id]) throw new Error(`${n}: no ${id}`); delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
