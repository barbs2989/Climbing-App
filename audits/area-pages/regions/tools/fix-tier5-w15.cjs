// Tier 5-9 wave 15: precheck hits in r1280 and r1320. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1280: { co_tarryall: [["a large wall of coarse, good granite on the southwest slopes of South Tarryall Peak,", "a large wall of coarse, good granite low on South Tarryall Peak's southwest side,"]] },
  1320: { ca_crag_at_the_end_of_the_universe: [["Crag at the End of the Universe is a granite cliff on Keller Peak in the San Bernardino Mountains.", "This granite cliff stands on Keller Peak in the San Bernardino Mountains."]] },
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
