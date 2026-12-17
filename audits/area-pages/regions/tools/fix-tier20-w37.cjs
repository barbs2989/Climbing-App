// Tier 20-49 wave 37: r817 under-minimum skip and r819-r821 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  820: {
    ca_varnished_wall_boulders: [["The shade suits warmer weather, and the wall can be climbed in any season.", "The wall can be climbed in any season."]],
    ca_walt_s_rocks: [
      ["The trad climbing here is among the more demanding in the park, built on cracks, faces and mixed-protection lines.", "The trad climbing here follows cracks, faces and mixed-protection lines."],
      ["Spring, fall and winter are the seasons for climbing here.", "Spring, fall and winter are the main seasons."],
    ],
  },
};
const skips = {
  817: { ca_east_cottage_dome_aka_erratic_dome: "Under the word minimum." },
  819: { ca_saddle_peak: "Both source links resolve to the same page; only one real page." },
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
