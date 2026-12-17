// Tier 20-49 wave 29: r774-r779 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  774: {
    ar_ode_hollow: [
      ["a handful each at 5.10 and 5.11 for getting started.", "a handful each at 5.10 and 5.11."],
      ["The crag is compact, but the lines are tightly packed and the rock is solid.", "The crag is compact, and the lines are close together."],
    ],
    bc_after_party_after_work: [["The two crags sit next to each other, so a day here can cover both.", "The two crags sit next to each other."]],
    bc_anderson_creek: [
      ["all of them fall between 5.5 and 5.9, which makes it a place for moderates.", "all of them fall between 5.5 and 5.9."],
      ["has a low-angle slab with good friction and a mix", "has a low-angle slab and a mix"],
    ],
    bc_kokanee_lake: [
      ["with a good number between V1 and V5.", "with many between V1 and V5."],
      ["This is a summer spot, best visited before the October snows arrive.", "Summer is the main season, before snow arrives in October."],
    ],
  },
  776: {
    ca_desolation_wilderness_bouldering: [
      ["behind long approaches over passes, so some see very little traffic.", "behind long approaches over passes."],
      ["and a large freestanding boulder on the plateau there works as a starting reference for finding the rest.", "and a large freestanding boulder stands on the plateau there."],
    ],
    ca_druid_stone_area: [
      ["and plenty of V0 to V2 for warming up.", "and many V0 to V2 problems."],
      ["Blood Kin Stone is a block with good warm-ups, while Odin's Cave is a steep wall with sharp holds that can hurt.", "Blood Kin Stone is a block with easier problems, while Odin's Cave is a steep wall with sharp holds."],
    ],
    ca_dry_creek_sea_crag: [["with many vertical cracks, good for trad practice, and The Couloir", "with many vertical cracks, and The Couloir"]],
    ca_flumes_formation: [
      ["and a good run of 5.6 to 5.8 climbs.", "and many 5.6 to 5.8 climbs."],
      ["The cliffs here are taller and see fewer climbers than the park's east side.", "The cliffs here are taller than those on the park's east side."],
    ],
    ca_jerry_s_quarry_and_lost_pencil_areas: [
      ["This is a remote corner of Joshua Tree National Park,", "This area lies in Joshua Tree National Park,"],
      [" The area has a mix of small formations rather than one big cliff.", ""],
    ],
  },
  777: { ca_luther_spires: [["with easy to moderate lines and room for more.", "with easy to moderate lines."]] },
  778: { ca_satellite_rocks: [["Sport routes here are short and carry plenty of bolts.", "Sport routes here are short and closely bolted."]] },
  779: { co_capitalist_crag: [["The wall faces east and was bolted with a shady place to climb in mind.", "The wall faces east, so it is shaded in the afternoon."]] },
};
const skips = { 775: { bc_slocan_lake_bluffs_lower: "Second source is a personal blog." } };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { if (!b[id]) throw new Error(`${n}: no ${id}`); delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
