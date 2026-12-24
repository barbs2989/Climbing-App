// Tier 5-9 wave 14: r1321, r1327 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1327: { co_aspen: [["Lenado lies farthest from town, so it is a secluded spot.", "Lenado lies farthest from town."], ["Its cliffs are granitic and reach 100 feet or more.", "Its cliffs reach 100 feet or more."]] },
};
const skips = {
  1321: { ca_devil_s_canyon: "reviewer: under 60 words once the comparison with another crag and the crowd claim are cut" },
};
const ns = [...new Set([...Object.keys(fixes), ...Object.keys(skips)])];
const out = {};
for (const n of ns) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id} to skip`);
    delete b[id]; (b._skipped = b._skipped || {})[id] = why;
  }
  out[n] = b;
}
for (const n of ns) save(n, out[n]);
console.log("ok");
