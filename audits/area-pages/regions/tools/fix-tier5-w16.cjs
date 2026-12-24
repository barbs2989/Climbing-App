// Tier 5-9 wave 16: r1332 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1332: { id_town_hall: [[", and its bolting is friendly to people who are new to dry tooling", ""]] },
};
const skips = {
  1332: { id_sweet_17: "reviewer: Castle Rocks has land closed to climbing, and no page says which land this fin is on" },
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
