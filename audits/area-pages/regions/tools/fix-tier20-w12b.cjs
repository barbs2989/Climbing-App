// Tier 20-49 wave 12b: JBMF skip (all-caps name), South Park copy-hit reword. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
let b = load(612);
if (!b.ca_jbmf_boulders) throw new Error("no jbmf");
delete b.ca_jbmf_boulders;
(b._skipped = b._skipped || {}).ca_jbmf_boulders = "Name is an all-caps initialism the apply step refuses.";
save(612, b);
b = load(613);
const e = b.ca_south_park_2;
const o = "Most routes are 30 to 50 feet tall, with a few reaching 80 feet,";
if (!e.blurb.includes(o)) throw new Error("south park");
e.blurb = e.blurb.replace(o, "Routes are mostly between 30 and 50 feet long, though some reach 80,");
save(613, b);
console.log("ok");
