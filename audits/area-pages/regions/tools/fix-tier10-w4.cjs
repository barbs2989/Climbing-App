// Tier 10-19 wave 4: r930-r938 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  930: { nh_wm_evans_notch: [["Many of the bolted lines are long enough that a climber needs plenty of quickdraws.", "Many of the bolted lines are long."]] },
};
const skips = {
  930: {
    nm_questa_dome: "Second source is a tourism page.",
    nm_lower_walls: "Sources are the parent canyon page and one wall page; no page about the region itself.",
    nm_left_side: "Sources are the parent canyon page and one sub-area page; no page about the region itself.",
  },
  935: { ut_east_side: "Both sources are sub-area pages; no page about the region itself." },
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
