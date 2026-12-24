// Tier 10-19 wave 13: r999-r1004 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1002: { bc_rose_valley: [["Only a handful of routes are bolted so far, which makes this a small, lightly developed place rather than a destination for a full day of varied climbing.", "Only a handful of routes are bolted so far."]] },
};
const skips = {
  1002: { bc_the_prow_2: "Second source is the parent Doctors' Group page only." },
  1003: { ca_an_cascade_area: "Both sources are sub-area pages; no page about the region itself." },
  1004: { ca_eagles_nest: "Both sources are sub-area pages; no page about the region itself." },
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
  if (n === "1004" && !b.ca_embryo_area && !(b._skipped||{}).ca_embryo_area) (b._skipped = b._skipped || {}).ca_embryo_area = "Left out of the research pass; no page found yet.";
  save(n, b);
}
console.log("ok");
