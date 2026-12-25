// Tier 5-9 wave 19: r1361 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const b = load(1361);
const o = "several routes that rival the classic New River faces for quality, in";
if (!b.wv_solar_slabs || !b.wv_solar_slabs.blurb.includes(o)) throw new Error("missing solar");
if (!b.wv_mccollum_campground_boulders) throw new Error("missing mccollum");
b.wv_solar_slabs.blurb = b.wv_solar_slabs.blurb.replace(o, "several routes of high quality, in");
delete b.wv_mccollum_campground_boulders;
b._skipped.wv_mccollum_campground_boulders = "reviewer: under 60 words, and the second page is an app guide";
save(1361, b);
console.log("ok");
