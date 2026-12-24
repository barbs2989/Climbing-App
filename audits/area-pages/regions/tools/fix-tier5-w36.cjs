// Tier 5-9 wave 36: r1485 review (crowd framing). Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1485].forEach(n => { B[n] = load(n); });
const cuts = [
  [1485, "wy_mount_glory", " Beyond climbing, the peak draws people in both summer and winter, with hikers heading for the summit in the warm months and skiers dropping its slopes once snow arrives.", ""],
  [1485, "wy_new_fork_park", "the taller of two striking towers and sees few ascents.", "the taller of two striking towers."],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
const wc = B[1485].wy_mount_glory.blurb.split(/\s+/).length;
console.log("mount_glory words", wc);
if (wc < 60) { delete B[1485].wy_mount_glory; B[1485]._skipped.wy_mount_glory = "reviewer: under 60 words once the hiking and skiing sentence is cut"; }
for (const n in B) save(n, B[n]);
console.log("ok");
