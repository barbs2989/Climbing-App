// Tier 10-19 wave 19: r1035-r1037 (files as they stood after the overlap) review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1035: {
    ca_hvcg_south: [["This is a small bouldering zone", "HVCG South is a small bouldering zone"]],
    ca_little_bighorn_area: [["This Joshua Tree bouldering spot lies east of", "Little Bighorn Area is a Joshua Tree bouldering spot east of"]],
    ca_mammoth_pool: [["It is reached from North Fork by way of Minarets Road, and the 2020 Creek Fire", "The 2020 Creek Fire"]],
  },
  1036: {
    ca_murphy_creek_area: [[" The ground along the creek can be boggy and thick with insects, and a stream crossing may be awkward early in the season.", ""], [" You can walk to the top from the right side to rig a top rope, though most anchors need your own gear.", ""]],
    ca_pacifica_headlands: [["but its south side is loose and should not be trusted.", "but its south side is loose."]],
    ca_road_boulder_area: [["This part of Hartley Springs, in the June Lake bouldering zone, is built around", "Road Boulder Area is the part of Hartley Springs, in the June Lake bouldering zone, built around"]],
  },
};
const skips = {
  1037: {
    ca_unknown_area_adjacent_to_cold_stream_rd: "Own page is one sentence; the rest is a single boulder and the parent. Too thin.",
    ca_wave_boulder_area: "Sources are one boulder page and the parent Druid Stones page; no page about the region itself.",
  },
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
