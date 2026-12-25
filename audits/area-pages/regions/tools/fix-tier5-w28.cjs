// Tier 5-9 wave 28: r1420 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const b = load(1420);
const cuts = [
  ["wy_loop_road_granite", "is cragging on granite with a sense of adventure and some distance from the crowds.", "is cragging on granite with a sense of adventure."],
  ["wy_loop_road_granite", "many the problems", "many of the problems"],
];
for (const [k, o] of cuts) { if (!b[k] || !b[k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
if (!b.wy_louis_lake_loop_granite) throw new Error("missing louis");
for (const [k, o, r] of cuts) b[k].blurb = b[k].blurb.replace(o, r);
delete b.wy_louis_lake_loop_granite;
b._skipped.wy_louis_lake_loop_granite = "reviewer: rests on the Loop Road Granite page, which lists its sub-areas, so it looks like the same area filed twice";
save(1420, b);
console.log("ok");
