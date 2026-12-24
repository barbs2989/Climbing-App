// Tier 10-19 wave 30: precheck rewords r1055-r1066 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1055: { wa_bouldering_in_dishman: [["Trailer Gully is a small canyon just off the road, with a few good lines and some moderate problems.", "Trailer Gully is a small roadside canyon holding a handful of good and moderate problems."]] },
  1059: { wy_klettergarten: [["Fly Boy, Rain Roof and Mini Me are grouped close together", "Mini Me sits close by Fly Boy and Rain Roof"]] },
  1065: { ca_group_campsite_11: [["is a slab set high on the formation above the end of the road", "is a slab perched up on the formation past the road's end"]] },
  1066: { ca_icebox_canyon: [["at the western end of Big Bear Lake", "west of Big Bear Lake"]] },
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
