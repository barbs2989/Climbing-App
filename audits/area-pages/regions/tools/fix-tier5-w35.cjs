// Tier 5-9 wave 35: r1465-r1487 review (crowd framing, reader advice). Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1465, 1466, 1467].forEach(n => { B[n] = load(n); });
const cuts = [
  [1465, "or_campfire_boulders", "is a secluded, high-elevation", "is a high-elevation"],
  [1466, "or_deathball", "Cleaning is ongoing, so expect some loose rock, dust and moss", "Cleaning is ongoing, and there is still some loose rock, dust and moss"],
  [1466, "or_deception_butte", "Development there is ongoing and loose rock is to be expected.", "Development there is ongoing and some rock is still loose."],
  [1466, "or_lost_honeycomb", " stripped away its moss and the forest around it, and the fire may have damaged bolts.", " stripped away its moss and the forest around it."],
  [1467, "or_new_wave", " It gets less traffic than most of the climbing spots on the mountain.", ""],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
for (const n in B) save(n, B[n]);
console.log("ok");
