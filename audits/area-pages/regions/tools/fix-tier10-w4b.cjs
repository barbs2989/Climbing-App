// Tier 10-19 wave 4b: precheck rewords r932, r934 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  932: { or_trenchtown_gulley: [["The right side of the gulley is usually shaded in the morning and sunny in the evening, and the left side is the reverse.", "The gulley's right side gets evening sun after a shady morning, and the left side is the reverse."]] },
  934: { tx_tom_mays_park: [["Tom Mays Park is a handful of rock formations on the west side of the Franklin Mountains in Texas.", "Tom Mays Park, on the Franklin Mountains' western flank in Texas, has a handful of rock formations."]] },
};
const skips = {};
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
