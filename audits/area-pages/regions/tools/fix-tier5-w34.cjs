// Tier 5-9 wave 34: r1459-r1461 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const B = {}; [1460, 1461].forEach(n => { B[n] = load(n); });
const cuts = [
  [1461, "nm_rib_cage", "though some of it is loose and established rappel anchors are lacking.", "though some of it is loose."],
  [1461, "nm_whitewash_area_bouldering", "called Whitewash, which also draws hikers and people rappelling.", "called Whitewash."],
];
for (const [n, k, o] of cuts) { if (!B[n][k] || !B[n][k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
if (!B[1460].nh_smarts_brook_area) throw new Error("missing smarts");
for (const [n, k, o, r] of cuts) B[n][k].blurb = B[n][k].blurb.replace(o, r);
delete B[1460].nh_smarts_brook_area;
B[1460]._skipped.nh_smarts_brook_area = "reviewer: under 60 words once the approach and quick-workout advice are cut";
for (const n in B) save(n, B[n]);
console.log("ok");
