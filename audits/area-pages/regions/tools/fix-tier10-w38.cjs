// Tier 10-19 wave 38: r1107-r1109 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1107: { co_cactus_park: [[", reached from Colorado 141", " off Colorado 141"], [", and the walk in is short", ""]] },
  1108: {
    co_diamond_officer_s_wall_massif_the: [[" Reaching it means hiking straight up a scree slope.", ""]],
    co_eldora: [["The approach there crosses loose scree, and rockfall is a real hazard, so wear a helmet.", "Rockfall is a hazard there."]],
    co_gateway: [["about an hour's drive from Grand Junction", "southwest of Grand Junction"]],
  },
  1109: {
    co_maze_zone: [[" Walks to the blocks take between five and twenty minutes.", ""]],
    co_stove_prairie_road_areas: [["These crags sit in Poudre Canyon", "Stove Prairie Road Areas are crags in Poudre Canyon"], [" Getting to it takes about 45 minutes after wading the Poudre River, over ground with plenty of cactus.", ""]],
  },
};
const skips = {
  1108: { co_cross_mountain_boulders: "Second source is about the mountain's hiking, not the bouldering." },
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
