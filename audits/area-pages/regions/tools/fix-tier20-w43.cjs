// Tier 20-49 wave 43: r861-r863, r876-r878 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  861: {
    ca_01_hoover_wilderness: [["with June through October the busiest.", "from June through October."]],
    ca_cathedral_peak_2: [["and 5.7 is the most common, so moderates are well covered.", "and 5.7 is the most common."]],
  },
  862: {
    ca_cirque_of_the_climbables: [["Among the crags on Queen Mountain, this is one of the easiest to reach, though it still needs a hike in along a cairned trail.", "A cairned trail leads in to it."]],
    ca_deep_creek: [["Good climbing weather runs from spring through to winter.", "The climbing season runs from spring into winter."]],
  },
  863: { ca_great_stone_face_rock_park: [[", with some crystals in it, and the park has not drawn many climbers.", ", with some crystals in it."]] },
  876: { nm_sitting_bull_falls: [["with sport routes from 5.10 into the upper 5.11s that serve as a warm-up for Big Horn. Shade is constant there as well.", "with sport routes from 5.10 into the upper 5.11s, and it stays in shade as well."]] },
};
const skips = {
  861: { bc_the_valley_of_shaddai: "Second source is a magazine story." },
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
