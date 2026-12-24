// Tier 10-19 wave 44: r1116 reword + r1134-r1136 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1116: { nv_big_ass_rocks_knob_hill_bouldering: [["at the northern tip of the Ireteba Peaks", "at the north end of the Ireteba Peaks"]] },
  1136: {
    bc_north_shore_mountains: [["The peaks are modest in height but rough, and reaching the climbing often means a lot of elevation gain on foot.", "The peaks are modest in height but rough."]],
    ca_becky_s_buttress_area: [["is a little formation passed on the walk toward the main buttress", "is a little formation near the main buttress"]],
  },
};
const skips = {
  1134: { ak_juneau_bouldering_areas: "Second source is a blog.", ab_knob_hill: "Second source is a hiking page." },
  1135: { bc_kootenay_lake: "Sources are a sub-area page and blogs; no page about the region itself." },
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
