// Tier 10-19 wave 1: r894-r911 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  898: {
    co_south_mineral_creek: [["Avalanche danger on the climbs is high, so conditions deserve a careful look.", "Avalanche danger on the climbs is high."]],
  },
  899: {
    me_bear_mountain_cliff: [[" The ice climbs add a winter option.", ""]],
  },
  894: {
    ca_shaver_lake_area: [["Bald Mountain also has climbing, and Condome holds the most climbs of the three sub-areas listed here.", "Condome holds the most climbs of the three sub-areas."]],
  },
  896: {
    co_left_wire: [["At Facts Wall, late in the year the rock is in shade early in the morning.", "Facts Wall is shaded early on late-season mornings."]],
  },
  900: {
    ma_chapel_ledge: [
      ["so its walls catch southern sun above the treeline", "so its walls catch the afternoon sun"],
      [" The ledge is a leading beginner crag for the region.", " It is a popular crag for newer climbers."],
    ],
  },
};
const skips = {
  899: { ky_nolin_river_dam: "Both sources are sub-area pages; no page about the region itself." },
  902: { mt_stillwater_canyon: "Second source is a tourism page; only one climbing page." },
  910: { va_title_fight_area: "Second source is the parent Cascades Bouldering page only." },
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
