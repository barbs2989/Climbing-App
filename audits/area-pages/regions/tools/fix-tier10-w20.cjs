// Tier 10-19 wave 20: precheck rewords r1012-r1035 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1012: { co_lost_canyon: [["The Claw Wall is the first sizeable wall you come to;", "The Claw Wall comes first;"]] },
  1013: { ga_murder_creek: [["Murder Creek is a small bouldering area in middle Georgia", "Murder Creek is a modest bouldering spot in central Georgia"]] },
  1024: { ri_slick_50_and_whale_area: [["a few miles north of Providence", "just north of Providence"]] },
  1027: { wa_goat_dome: [["reached by scrambling a ledge on the right side of the dome or by climbing up from below", "reached either along a ledge to the right or by climbing from below"]] },
  1033: { ca_forest_road_2n86: [["on the south side of Big Bear Lake", "south of Big Bear Lake"]] },
  1035: { ca_hvcg_south: [["HVCG South is a small bouldering zone", "This is a small bouldering zone"]] },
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
