// Tier 5-9 wave 24: r1381-r1389 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const b = load(1385);
const o = "especially pleasant there in the evening, and crowds can build in summer and over holiday weekends.";
if (!b.ga_woody_gap || !b.ga_woody_gap.blurb.includes(o)) throw new Error("missing woody");
b.ga_woody_gap.blurb = b.ga_woody_gap.blurb.replace(o, "especially pleasant there in the evening.");
save(1385, b);
console.log("ok");
