// Tier 20-49 wave 3b: r510-r512 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  510: {
    ca_plug_the: [
      ["within Lassen Volcanic National Park", "in Lassen Volcanic National Park"],
      ["Expect a long day: the walk in takes", "The walk in takes"],
    ],
  },
  512: {
    id_bear_creek_wall: [["and the climbing stays well short of vertical, which rewards careful footwork.", "and the climbing stays well short of vertical."]],
  },
};
const skips = {
  510: { ca_poway_crags: "Second source is a short hiking-app highlight; only one real page." },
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
