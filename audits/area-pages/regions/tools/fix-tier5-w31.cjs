// Tier 5-9 wave 31: r1452 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const b = load(1452);
const o = "is a popular local hike that ends";
if (!b.mi_sugar_loaf_bouldering || !b.mi_sugar_loaf_bouldering.blurb.includes(o)) throw new Error("missing sugar");
b.mi_sugar_loaf_bouldering.blurb = b.mi_sugar_loaf_bouldering.blurb.replace(o, "is a local hike that ends");
save(1452, b);
console.log("ok");
