// Tier 5-9 wave 26: r1390-r1392, r1408-r1410 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1391, 1408, 1409, 1410].forEach(n => { B[n] = load(n); });
const cuts = [
  [1408, "ut_gold_bar_canyon", "opens off Potash Road near Moab and is more tucked away than some of the neighboring canyons.", "opens off Potash Road near Moab."],
  [1409, "ut_madison_wall", "It is an isolated spot with good climbing and still", "It has good climbing and still"],
  [1410, "ut_spring_canyon_2", " The canyon has seen relatively little climbing.", ""],
];
const skips = [
  [1391, "ma_westport_river", "reviewer: parking for The Nubble needs a town beach permit"],
  [1409, "ut_nuwuvi_ledge", "reviewer: its two main pages share wording, so they are not independent"],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
for (const [n, k] of skips) { if (!B[n][k]) throw new Error("missing " + k); }
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
for (const [n, k, why] of skips) { delete B[n][k]; B[n]._skipped[k] = why; }
for (const n in B) save(n, B[n]);
console.log("ok");
