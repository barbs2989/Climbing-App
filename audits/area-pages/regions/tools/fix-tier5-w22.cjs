// Tier 5-9 wave 22: r1372-r1380 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1373, 1374].forEach(n => { B[n] = load(n); });
const cuts = [
  [1373, "ca_laguna_beach", "pleasant to climb on but slippery, and the spot sometimes gets crowded.", "pleasant to climb on but slippery."],
  [1373, "ca_leaning_tower_base_routes", "The Watchtower draws more people than any other part of the base and also holds the most climbs", "The Watchtower holds the most climbs"],
  [1373, "ca_leaning_tower_base_routes", " The base as a whole makes for enjoyable cragging well away from the busier spots in Yosemite.", ""],
  [1374, "ca_muffins_and_waterfall_boulders", "among the grades on have.", "among the grades here."],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
for (const n in B) save(n, B[n]);
console.log("ok");
