// Tier 5-9 wave 17: r1343 skip. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const skips = {
  1343: { oh_city_of_cuyahoga_falls: "reviewer: the only land route to the base waits on a landowner, and two of its pages are one text" },
};
const out = {};
for (const n of Object.keys(skips)) {
  const b = load(n);
  for (const [id, why] of Object.entries(skips[n])) {
    if (!b[id]) throw new Error(`${n}: no ${id} to skip`);
    delete b[id]; (b._skipped = b._skipped || {})[id] = why;
  }
  out[n] = b;
}
for (const n of Object.keys(out)) save(n, out[n]);
console.log("ok");
