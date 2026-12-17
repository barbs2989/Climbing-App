// Tier 20-49 wave 10: r588-r590 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  588: {
    ca_grizzly_peak_boulders: [["is a small, tucked-away group of rocks", "is a small group of rocks"]],
    ca_houda_point: [["The climbing is at its best at low tide when the sand is in, and summer and fall are the best seasons.", "Low tide with the sand built up leaves the most rock to climb, and summer and fall are the main seasons."]],
  },
  590: {
    ca_summit_lake_area: [["is a bouldering zone of scattered boulders in an alpine setting, part of", "is a bouldering zone of scattered boulders, part of"]],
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
