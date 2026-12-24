// Tier 10-19 wave 31: r1074-r1079 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1074: { ct_meshomasic_state_forest: [[", each reached on its own", ""], [", scrambles lead from the base to the summit, and some walls could be top roped", ""]] },
  1075: {
    id_auger_falls_park: [[" Easy access makes it a good pick for families.", ""], [", set up for top ropes from bolted anchors reached by walking up the back", ""], [" It suits beginners and works well for practicing gear placement and anchor building. The walk in takes about five minutes.", ""]],
    id_king_on_the_throne: [[" and takes little or no walking to reach", ""], [" Rappels are an option for getting down.", ""]],
    id_lightning_dome: [[" Getting off the top involves some third-class scrambling down ridge and gully terrain.", ""], [" at the summit, so watch for thunderstorms.", " at the summit."]],
  },
  1076: {
    me_big_bump: [[", a hike of a little over a mile from the Emerys Bridge Road trailhead", ""]],
    me_brook_trail_bouldering: [[", and one easy place to cross is by a small waterfall that drops into a big pool", ""]],
    ma_annese_bluffs: [[" Expect some bushwhacking to reach them.", ""], [", so be ready for tricky slopers and small crimps", ", with slopers and small crimps"]],
  },
  1077: {
    ma_doane_street_entrance_east: [["This bouldering sector takes in", "Doane Street Entrance East is the bouldering sector covering"], [" and chances to set a top rope from trees or fixed gear along much of its length", ""]],
    ma_essex_greenbelt_area: [["Part of the Tompson Street Reservation in Gloucester, on Cape Ann, this is a bouldering sector with blocks", "Essex Greenbelt Area is a bouldering sector of the Tompson Street Reservation in Gloucester, on Cape Ann, with blocks"], [", so it suits climbers who are already comfortable on moderately hard boulders", ""]],
    ma_hilltop_egg_boulder_area: [["This is one pocket of the bouldering in Dogtown", "Hilltop Egg Boulder Area is one pocket of the bouldering in Dogtown"]],
    ma_second_overlook_areas: [[", a short uphill walk from Jerusalem Road", ""]],
    ma_toprope_walls: [[", reached by a brief walk through the woods", ""], [", and trees along the top serve as anchors", ""]],
  },
  1078: {
    ma_wyman_hill_aka_crooked_lane: [[", and blazed trails circle the hill to link the two sides", ""], ["Its good windows are short: expect swampy ground", "Its good conditions are brief, with swampy ground"]],
    mi_grand_island: [["depends on the cold: reaching the routes means crossing frozen water or going by boat, so check ice conditions carefully, as lake currents can make some stretches dangerous.", "depends on the cold."]],
    mi_pine_creek_bouldering: [[", which makes this a place for easier and moderate climbing", ""], [", and getting to it involves crossing the creek", ""]],
  },
  1079: { mt_3_sentinel_slabs: [[", which makes them a good pick in cold weather", ""], [" Reaching the walls takes about ten minutes on a trail through talus and woods.", ""]] },
};
const skips = {
  1076: { me_5_the_amphitheater_area: "Second source is a college outing-club blog post." },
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
