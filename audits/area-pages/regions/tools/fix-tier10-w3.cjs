// Tier 10-19 wave 3: r912-r923 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  916: { ca_d_half_dome: [["Half Dome stands at the eastern end of Yosemite Valley in Yosemite National Park, in the Sierra Nevada.", "Half Dome rises over the east end of Yosemite Valley, in the Sierra Nevada."]] },
  923: { co_shoshone_stones_the: [["Landings tend to be rocky, so bring plenty of pads.", "Landings tend to be rocky."]] },
};
const skips = {
  913: { wy_happy_hour_wall: "Second source is a news article." },
  914: {
    ab_mcgillivray_canyon: "Both sources are news articles about single walls.",
    bc_lighthouse_park: "Second source is a news article about one sub-area.",
  },
  921: { ca_upper_arboretum: "Second source is the parent Columbia Bouldering page only." },
  922: { co_high_cluster: "Second source is the parent Bristlecone Bouldering page only." },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id} to skip`);
    delete b[id]; (b._skipped = b._skipped || {})[id] = why;
  }
  save(n, b);
}
console.log("ok");
