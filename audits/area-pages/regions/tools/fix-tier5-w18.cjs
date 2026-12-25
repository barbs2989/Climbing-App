// Tier 5-9 wave 18: precheck hit in r1340. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1340: { nh_mt_chocorua_all_summit_areas: [["Mount Chocorua rises at the eastern end of the Sandwich Range in New Hampshire's White Mountains, west of the town of Conway.", "Mount Chocorua stands where the Sandwich Range ends in the east, in New Hampshire's White Mountains, west of Conway."]] },
};
const out = {};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  out[n] = b;
}
for (const n of Object.keys(out)) save(n, out[n]);
console.log("ok");
