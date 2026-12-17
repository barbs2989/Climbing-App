// Tier 20-49 wave 13: r609-r611, r615-r617 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  609: {
    wa_overhaul_area: [["with a fair number of 5.8s and 5.9s", "with many 5.8s and 5.9s"]],
    wi_barrel_ridge: [["and the landings are mostly flat and forgiving. The rock here is of good quality by the standards of the park.", "and the landings are mostly flat."]],
  },
  610: {
    wy_full_tilt: [
      ["and the grades are demanding: 5.11 to 5.13,", "and the grades are hard: 5.11 to 5.13,"],
      ["and ask for edges, pinches, compression and slopers.", "and use edges, pinches, compression and slopers."],
    ],
    az_upper_boulder_creek: [["and a good number of climbs between 5.8 and 5.11.", "and many climbs between 5.8 and 5.11."]],
  },
  611: {
    bc_nordic_rock: [["with a good number of 5.11s through 5.13s as well.", "with many 5.11s through 5.13s as well."]],
    bc_slocan_lake_bluffs: [["holds 24 of the climbs, offers routes for beginners through to hard climbers, catches late-day sun and is the most popular place to climb in the valley.", "holds 24 of the climbs and catches late-day sun."]],
    ca_brownstone_mine: [
      ["stays shaded from early morning into early afternoon, which makes it a summer crag.", "stays shaded from early morning into early afternoon."],
      ["The granite offers cracks, dikes,", "The granite has cracks, dikes,"],
    ],
  },
  615: {
    ct_cathole_mountain: [
      ["Grades start at easy fives and reach 5.11, so beginners and stronger climbers can both find lines.", "Grades start at easy fifth class and reach 5.11."],
      ["though the rock is loose in places and a helmet is advised.", "though the rock is loose in places."],
    ],
    fl_citrus_wildlife_management_area: [
      ["The Citrus Wildlife Management Area offers bouldering in limestone caves, which makes it one of the few places to climb at all in Florida.", "The Citrus Wildlife Management Area in Florida has bouldering in limestone caves."],
      ["The limestone breaks easily when it is wet, so climbers wait for dry rock.", "The limestone breaks easily when it is wet."],
    ],
  },
  617: {
    nv_ash_spring: [["Red Rock sandstone is fragile and easily damaged when wet, so climbers stay off damp rock.", "Red Rock sandstone is fragile and easily damaged when wet."]],
    nv_wall_of_misfortune: [["Late fall and early spring are the best times to climb here.", "Late fall and early spring are the main seasons."]],
  },
};
const skips = { 609: { wi_potholes_trail: "Second source is a state tourism page; only one real page." } };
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
