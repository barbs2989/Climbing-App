// Tier 5-9 wave 37: precheck hits-k (8-word runs shared with a source). Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1429, 1431, 1442, 1445, 1454, 1455].forEach(n => { B[n] = load(n); });
const cuts = [
  [1429, "ca_hercules_finger", "at the southern end of the Ord Mountains in", "where the Ord Mountains end to the south, in"],
  [1431, "ca_little_slide_spires", "Outguard Spire, The Turret, Regge Pole and The Duck make up the group", "The group is made up of four spires (Outguard Spire, The Turret, Regge Pole, The Duck)"],
  [1442, "co_kissing_couple_area", "Kissing Couple is the best known of the group.", "Of these towers, Kissing Couple is the most famous."],
  [1445, "ct_dean_s_ravine", "at the southern end of the Barrack Mountain forest block.", "where the Barrack Mountain forest block ends to the south."],
  [1454, "mt_emigrant_gulch", "on the western edge of the Absaroka Range above", "where the Absaroka Range meets its western edge, high over"],
  [1455, "mt_mouth_of_pike", "most of it is on the northern cliff above the creek bed.", "the north cliff, above the creek bed, holds most of it."],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
for (const n in B) save(n, B[n]);
console.log("ok");
