// Tier 10-19 wave 36: precheck rewords r1074-r1078 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1074: { id_8_mile_creek_boulders: [["are spread along Big 8 Mile Creek Road, southwest of Leadore", "lie beside Big 8 Mile Creek Road, to the southwest of Leadore"]] },
  1076: {
    me_big_bump: [["The Big Wall is a set of taller features just beyond", "The Big Wall groups taller features past"]],
    me_morgan_meadows: [["including problems just uphill on the east side of the stream", "including problems a little upslope, east of the stream"]],
  },
  1078: { mi_pine_creek_bouldering: [["It is a small field of fallen blocks beside Pine Creek.", "It is a small field of fallen blocks beside Pine Creek, and all of the climbing is bouldering."]] },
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
