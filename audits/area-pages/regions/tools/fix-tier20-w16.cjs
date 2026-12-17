// Tier 20-49 wave 16: r636-r641 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  637: { sd_babylon: [["The rock is good-quality limestone,", "The rock is limestone,"]] },
  638: { ut_hayden_peak: [["This is a summertime area, and the approach takes about an hour over a route with no official trail, including exposed fourth-class scrambling and a gully that stays snowy until mid-summer.", "It is climbed in summer, and the approach takes about an hour with no official trail."]] },
  641: { bc_anderson_river_group: [
    ["The peaks are modest in elevation but remote and committing, so the climbing has a true alpine feel, and they come into condition early in the year.", "The peaks are modest in elevation and come into condition early in the year."],
    ["and July through September gives it the most favorable weather.", "and July through September is its main season."],
  ] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
