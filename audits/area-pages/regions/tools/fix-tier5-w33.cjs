// Tier 5-9 wave 33: r1463 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const b = load(1463);
const o = ", with waterfalls and swimming holes that bring hikers as well as climbers.";
if (!b.nc_henson_creek_canyon || !b.nc_henson_creek_canyon.blurb.includes(o)) throw new Error("missing henson");
b.nc_henson_creek_canyon.blurb = b.nc_henson_creek_canyon.blurb.replace(o, ", with waterfalls and swimming holes.");
save(1463, b);
console.log("ok");
