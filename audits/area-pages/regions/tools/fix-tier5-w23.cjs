// Tier 5-9 wave 23: precheck hits in r1358, r1359. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1358, 1359].forEach(n => { B[n] = load(n); });
const cuts = [
  [1358, "wa_apex_boulders", "It is a tall piece of rock with big trees growing on its top, so finishing a problem there means pulling over among them.", "Large trees crown this tall block, so topping out a problem there means pulling over among them."],
  [1359, "wa_melmont_boulders", "with three on the east side of the river and one on the west.", "three of them east of the river and the fourth across it."],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
for (const n in B) save(n, B[n]);
console.log("ok");
