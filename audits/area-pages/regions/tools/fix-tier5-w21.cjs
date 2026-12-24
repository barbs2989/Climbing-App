// Tier 5-9 wave 21: r1363-r1371 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1369, 1371].forEach(n => { B[n] = load(n); });
const cuts = [
  [1369, "ca_cirque_crest", "a large number of walls and pinnacles that seldom see climbers. Trails are scarce or missing altogether, little has been written", "a large number of walls and pinnacles. Little has been written"],
  [1371, "ca_fry_boulders", "They stand close to the road, on the way from Cap Rock toward Ryan.", "They stand close to the road, between Cap Rock and Ryan."],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
for (const n in B) save(n, B[n]);
console.log("ok");
