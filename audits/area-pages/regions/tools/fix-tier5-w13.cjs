// Tier 5-9 wave 13: r1309 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1309: {
    wa_cutthroat_lake_crags: [[" Hikers and anglers frequent the area, but other climbers are a rare sight.", ""]],
    wa_little_west_canyon: [[", and it draws few visitors.", "."]],
  },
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
