// Tier 10-19 wave 39: r1101-r1103 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1102: {
    ca_maze_the: [[", and the area is not ideal for climbing, though it has some potential if you are willing to scramble about", ""], [", provided it has not rained in the past day", ""]],
    ca_middle_tier_3: [[" Getting there involves hiking up from the lower falls and then scrambling beside the waterfall on easy fifth-class rock that years of running water have left dirty and polished. The creek crossing can be very slippery.", ""]],
  },
  1103: {
    ca_north_horror_rock: [[" A good trail makes the approach straightforward.", ""]],
    ca_outside_the_park: [[" and reached by way of El Portal Road", ""], [" Reaching it takes around ten minutes of walking straight up a steep, grassy hillside.", ""]],
  },
};
const skips = {
  1101: { ca_johnson_canyon: "Both sources are about one sub-area; no page about the region itself.", ca_lizard_s_landing: "Own page gives only the location; too thin.", ca_lower_east_side_4: "Second source is the parent page only." },
  1102: { ca_lunada_bay_area: "Sources are one sub-area page and the parent; no page about the region itself." },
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
