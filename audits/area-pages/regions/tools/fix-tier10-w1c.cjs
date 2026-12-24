// Tier 10-19 wave 1c: r891-r908 skips + precheck rewords review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  896: { co_gate_view_canyon: [["Other walls include Have a Little Help From My Friends Wall, Marble Wall and Wet Wall.", "Marble Wall and Wet Wall are among the other walls."]] },
  905: { nc_little_bearwallow_falls: [["Little Bearwallow Falls is a small crag and waterfall in Hickory Nut Gorge, North Carolina, with both rock and ice.", "Little Bearwallow Falls, in Hickory Nut Gorge, North Carolina, offers both rock routes and a waterfall that freezes."]] },
};
const skips = {
  891: { ca_chimney_rock_4: "Second source is the parent Hidden Valley Campground formations page only." },
  906: { pa_brown_rocks: "Second source is the parent Pondbank page only." },
  907: { qc_mont_eudore_fortin: "Both sources are sub-area pages; no page about the region itself." },
  908: {
    sd_norbeck_boulders: "Second source is the parent Iron Mountain page only.",
    sd_old_baldys_melon_patch: "Second source is the parent Mount Baldy page only.",
    ut_blacksmith_wall: "Sources are a sub-area page and the parent canyon page; no page about the wall itself.",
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
