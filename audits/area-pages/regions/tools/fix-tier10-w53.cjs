// Tier 10-19 wave 53: r1164-r1165 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1164: {
    ut_cape_the: [[" and close to a road, with plenty of sun", ", with plenty of sun"], [" Getting to its foot means heading up a broad wash and then scrambling over third and fourth class ground. Top-ropes there can be rigged on gear with long slings or a static line, and an easy chimney on the left gives a way to the top.", ""]],
    ut_cetacean_wall: [[" Reaching the rock takes a creek crossing and a short walk up a trail.", ""]],
  },
  1165: { ut_the_pocket_walls: [[" Expect to place gear in the pockets and to clip bolts across most of the blank sections.", ""], [", so cams need snug placements with ample room left to expand, and it", ", and it"], [", is reached by a 5.10a approach pitch and calls for very large cams", ""]] },
};
const skips = {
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
