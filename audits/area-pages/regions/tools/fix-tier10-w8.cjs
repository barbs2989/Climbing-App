// Tier 10-19 wave 8: r951-r959 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  957: { ky_cherokee_park: [["Its limestone stands somewhere between 5 and 25 feet tall, the rock quality", "Its limestone faces stand 5 to 25 feet tall, the rock quality"]] },
  958: { md_alberton_boulders: [["while others in the area have little to have.", "while others are less worthwhile."]] },
};
const skips = {
  951: {
    co_east_side_5: "Second source is the parent No Name Canyon page only.",
    co_falls_area: "Second source is the parent state park page only.",
  },
  952: { co_java_dome: "Second source is the parent Deckers page only." },
  953: { co_lower_tier_3: "Second source is a news article." },
  958: { me_e_penobscot_bay_to_schoodic_point: "Both sources are sub-area pages; no page about the region itself." },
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
