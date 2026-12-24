// Tier 10-19 wave 12: r975-r995 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  993: { tn_look_rock: [["along the Foothills Parkway, about half an hour from Maryville or Townsend.", "along the Foothills Parkway."]] },
  994: { ut_north_fork: [["in the La Sal Mountains, roughly an hour's drive from Moab, at about 7,000 feet.", "in the La Sal Mountains east of Moab, at about 7,000 feet."]] },
};
const P = "Second source is the parent area page only.";
const skips = {
  976: { bc_gondola_area: "Second source is a news article.", bc_the_gorge: "Sources are the parent canyon page and one sub-area page; no page about the region itself." },
  977: { ca_boxcar_woody_boulders: P },
  979: { ca_hall_of_mirrors_area: P, ca_heller_rocks: P, ca_highball_area: P },
  980: { ca_misery_area: P, ca_north_end: P },
  995: { ut_white_pine_th: "Second source is a news article." },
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
