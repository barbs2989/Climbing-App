// Tier 10-19 wave 23: r1062-r1064 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1063: {
    ca_asylum_the_2: [[" Reaching the corridor takes a somewhat rugged walk and scramble, either through a rocky notch or past Conrad Rock to the upper entrance.", ""]],
    ca_billy_land: [[", and the usual way in follows the Pacific Crest Trail to the 5.12 Wall and then carries on to the formation", ""], [" Getting to its base involves pushing through brush and some third-class scrambling.", ""]],
  },
  1064: {
    ca_comic_strip_the: [[" A marked trail leads south along the hillside to it, usually a 15 to 20 minute walk.", ""]],
    ca_five_open_books: [[" From the Lower Yosemite Falls Trail, just south of the bridge, a climbers' path winds uphill to it. The walk is under half a mile and ends with some exposed third-class scrambling.", ""], ["rockfall is a real hazard", "rockfall is a hazard"]],
  },
};
const skips = {
  1062: { bc_gotham_city: "Sources are a personal blog and an aggregator listing.", bc_waterworld: "Sources are an aggregator listing and one sub-area page." },
  1064: { ca_diarrhea_dome: "Both sources are sub-area pages; no page about the region itself." },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id} to skip`);
    delete b[id]; (b._skipped = b._skipped || {})[id] = why;
  }
  save(n, b);
}
console.log("ok");
