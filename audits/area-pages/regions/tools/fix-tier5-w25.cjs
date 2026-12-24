// Tier 5-9 wave 25: r1394-r1404 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1395, 1396, 1399, 1400].forEach(n => { B[n] = load(n); });
const cuts = [
  [1395, "nv_ice_box_canyon_bouldering", "a very secluded set of boulders", "a set of boulders"],
  [1396, "nv_prison_sex_bouldering_area_aka_jean_boulders", " The area sees little climbing traffic.", ""],
];
const skips = [
  [1399, "ny_cove_boulders_rogers_rock_campground", "reviewer: the campground charges a day-use fee"],
  [1400, "nc_bluejay_canyon", "reviewer: a raptor closure of January 15 to August 15 is reported for it, and under 60 words"],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
for (const [n, k] of skips) { if (!B[n][k]) throw new Error("missing " + k); }
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
for (const [n, k, why] of skips) { delete B[n][k]; B[n]._skipped[k] = why; }
for (const n in B) save(n, B[n]);
console.log("ok");
