// Tier 20-49 wave 40: r843-r851 review cuts (r843-r845 already edited inline). Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  846: { nh_mammoth_rock_area: [["holds the most climbs of any boulder here, including several well-rated lines and room for harder projects.", "holds the most climbs of any boulder here."]] },
  847: {
    ny_duck_pond_point_boulders: [[" The Golden Boulder has three of the most classic lines on Long Island.", " The Golden Boulder is another named block."]],
    ny_f_the_central_region: [["Hoffman Notch is a remote, narrow notch", "Hoffman Notch is a narrow notch"]],
  },
  849: { or_coethedral: [
    ["the climbing is technical face and knob work that differs from most other rock in the state.", "the climbing is technical face and knob work."],
    ["and it is best in the dry, warm summer months.", "and summer is the main season."],
  ] },
  850: { sd_elkhorn_mountain: [
    ["has excellent rock, with routes averaging around 95 feet.", "has routes averaging around 95 feet."],
    ["and many face south, which suits cooler days.", "and many face south."],
  ] },
};
const skips = {
  846: {
    nh_slablands_the: "Second source is the parent Yellowjacket Crags page only.",
    nm_sandia_foothills: "No page about the region itself; sources are the parent and one sub-area page.",
  },
  847: { ny_belleview: "No page about the region itself; sources are one sub-area page and the parent." },
  849: { or_tick_ranch: "One source is a local magazine article." },
  850: { ri_main_crag: "Second source is the parent Riverwood page only." },
};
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
