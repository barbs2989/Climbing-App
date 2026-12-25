// Tier 5-9 wave 29: r1395, r1429-r1440 review (app-guide sources out). Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1395, 1429, 1431, 1440].forEach(n => { B[n] = load(n); });
const cuts = [
  [1429, "ca_hercules_finger", " It also goes by The Monument and is popular with climbers.", " It also goes by The Monument."],
  [1431, "ca_little_slide_spires", " The rock is considerably looser and poorer than on the nearby Incredible Hulk, and far fewer climbers come to these spires than to that formation.", ""],
];
const skips = [
  [1395, "nv_ice_box_canyon_bouldering", "reviewer: several facts rest on an app guide page alone"],
  [1431, "ca_lake_audrain_bouldering", "reviewer: the second page is an app guide"],
  [1440, "co_dowdy_lake_areas", "reviewer: the second page is an app guide, and the rock rests on it alone"],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
for (const [n, k] of skips) { if (!B[n][k]) throw new Error("missing " + k); }
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
for (const [n, k, why] of skips) { delete B[n][k]; B[n]._skipped[k] = why; }
for (const n in B) save(n, B[n]);
console.log("ok");
