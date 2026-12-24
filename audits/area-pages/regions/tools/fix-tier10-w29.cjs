// Tier 10-19 wave 29: word-count fixes + r1086-r1088 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1047: { ny_st_nicholas_park: [["The wall gets sun,", "All of the climbing is bouldering. The wall gets sun,"]] },
  1087: { sd_elysium: [[" Reaching it is an easy walk of around 10 to 15 minutes.", ""], [" Most anchors there sit close to the top of the cliff and cannot be reached safely from above to rig a top rope.", ""]] },
};
const skips = {
  1048: { nc_upper_boulders_area_roped_climbs: "Too thin once approach text was cut (under 60 words)." },
  1086: { qc_la_bleue: "Second source is a sub-area page supporting one minor fact." },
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
