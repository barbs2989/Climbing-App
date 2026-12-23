// Tier 10-19 wave 50: r1158-r1160 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1159: {
    ny_rattlesnake_cobble: [["The walk in is short, and the area", "The area"], [" of the first rock you reach on the way in", " of the first rock"]],
    nl_holyrood: [[", and a very good place for beginners", ""]],
    nl_second_cove: [[", reached by continuing beyond First Bay", ""], [" Getting down involves a scramble, and loose rock can be dislodged.", ""]],
  },
  1160: {
    nc_linville_gorge_bouldering: [[" Most of the gorge's boulders take a hike to reach, sometimes over rough ground.", ""], ["is the exception and holds the most climbs: these blocks are about the simplest in the gorge to get to, with", "holds the most climbs, with"], ["that are straightforward to reach from the Spence Ridge Trail", "near the Spence Ridge Trail"]],
    nt_ingraham_trail_crag: [[" that suit people new to climbing", ""]],
  },
};
const skips = {
  1160: { or_lost_world_spires: "Part of the spires is on private timber land; source also calls them unclimbed." },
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
