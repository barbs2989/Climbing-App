// Tier 5-9 wave 32: r1453-r1458 review. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const b = load(1454);
const cuts = [
  ["mt_a_peak", " Lines on that side of the mountain have mixed steep ice with compact, featureless rock, and protection can be sparse, with long runouts on some of them.", ""],
  ["mt_emigrant_gulch", "Rockfall from parties above is a real hazard, and getting rescued could be very hard even though main roads are not far off.", "Rockfall from parties above is a real hazard."],
];
for (const [k, o] of cuts) { if (!b[k] || !b[k].blurb.includes(o)) throw new Error("missing " + k + ": " + o); }
const news = "https://alpinist.com/newswire/new-ice-routes-in-montanas-cabinet-mountains/";
if (!b.mt_a_peak.review.sources.some(s => s === news)) throw new Error("missing news src");
for (const [k, o, r] of cuts) b[k].blurb = b[k].blurb.replace(o, r);
b.mt_a_peak.review.sources = b.mt_a_peak.review.sources.filter(s => s !== news);
save(1454, b);
console.log("ok");
