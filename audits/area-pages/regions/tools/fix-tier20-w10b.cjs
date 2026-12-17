// Tier 20-49 wave 10b: r591-r593 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  591: {
    co_tan_corridor: [
      ["on steep, vertical faces with interesting holds,", "on steep, vertical faces,"],
      ["which holds the most climbs and has a reputation for some of the park's finest 5.10 and 5.11 routes, and Lower Tan Corridor.", "which holds the most climbs, and Lower Tan Corridor."],
    ],
    co_tenmile_range: [["Summer and early fall are the main hiking and climbing seasons, while heavy snow keeps skiing going into spring.", "Summer and early fall are the main climbing seasons."]],
    ma_den_rock_park: [["The rock is rough and well supplied with big holds,", "The rock is rough and has many big holds,"]],
  },
  592: {
    mi_big_bay: [
      ["in remote Marquette County,", "in Marquette County,"],
      ["with a good number of top-ropes", "with many top-ropes"],
      ["with easier and harder routes on either side, so the grade spread is wide for such a small area.", "with easier and harder routes on either side."],
    ],
    nv_cactus_flower_tower: [["and lower tiers there offer shorter routes.", "and lower tiers there have shorter routes."]],
  },
  593: {
    nm_little_river_wall: [["Rockfall is possible, so helmets are advised.", "Rockfall is possible."]],
  },
};
const skips = { 592: { mt_mill_creek_north_rim: "Second source is a personal blog; only one real page." } };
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
