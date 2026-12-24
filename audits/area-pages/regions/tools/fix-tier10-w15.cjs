// Tier 10-19 wave 15: r1008-r1037 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1008: { ca_san_joaquin_river_gorge: [
    ["set along a river canyon roughly 45 minutes out of Fresno.", "set along a river canyon northeast of Fresno."],
    [" Always check water levels.", ""],
  ] },
  1035: {
    ca_hvcg_south: [["This is the southern slice of the Hidden Valley Campground bouldering circuit", "HVCG South is the southern slice of the Hidden Valley Campground bouldering circuit"]],
    ca_kudos_cliff: [[" The base is not prone to flooding.", ""]],
  },
  1036: {
    ca_pacifica_headlands: [[" Mori Point is not a major climbing destination.", ""]],
    ca_roadside_crag_2: [[", a fallback when the south side is too hard.", "."]],
  },
};
const skips = {
  1008: { ca_reverberation_rocks: "Both sources are sub-area pages; no page about the region itself." },
  1009: { ca_swallow_rock: "Third source is a personal blog and the other two are one area's pages; thin sourcing." },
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
