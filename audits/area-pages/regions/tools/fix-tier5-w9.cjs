// Tier 5-9 wave 9: r1288-r1290 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1288: {
    mt_ainger_lake: [[" Reaching the formation takes roughly one and a half to two hours on a switchbacking trail.", ""], [" Getting there means crossing a ridge and dropping into the basin.", ""]],
  },
  1289: {
    mt_green_canyon: [[" From White Sulphur Springs the way in heads east by road and ends with a hike to the rock.", ""], [", found past Welcome Rock,", ""], [" The small stream along the approach dwindles to very little in summer, so it cannot be relied on for water.", ""]],
  },
  1290: {
    nh_laughing_lion: [[" On the approach, a climbers' path marked by a small cairn branches from the main trail and later forks, with the low branch going to the Main Cliff and the uphill one to the Gully Wall.", ""]],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
