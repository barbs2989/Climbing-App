// Tier 10-19 wave 48: r1152-r1154 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1152: { me_mt_kineo: [[", and you get there by water", ""], [", so take care at the base", ""]] },
  1154: {
    mt_east_rosebud: [[" is short with a quick approach from the road", " is short"]],
    mt_pike_creek: [[", so wear a helmet", ""], ["is the first set of cliffs on the walk in, where a stick clip helps with crumbly lower sections and high water", "is the lowest set of cliffs, with crumbly lower sections, and high water"]],
    nv_contra_canyon: [["reached from the Pyramid Highway north of Reno", "north of Reno"]],
  },
};
const skips = {
  1153: { mn_tomahawk_road: "Source coordinates disagree with ours; identity unclear.", mo_summit_camp_trail_valley: "Too thin once approach text was cut." },
  1154: { mt_gash_creek: "Too thin once gear advice was cut." },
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
