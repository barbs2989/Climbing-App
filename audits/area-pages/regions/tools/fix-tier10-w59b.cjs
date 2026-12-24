// Tier 10-19 wave 59b: r1183-r1202 + r1191-r1193 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1191: {
    ga_palisades_west_the: [["Some of the rock is loose or dirty, so the good climbing can take bushwhacking and scrubbing to reach.", "Some of the rock is loose or dirty."], [" You can get to its base by rappelling from the top or by taking a longer walk down to the river.", ""]],
    id_cedar_creek: [[" Reaching the upper climbs on that wall means scrambling up a ramp, where a fixed line helps you get to several of them.", ""]],
    id_jug_handle_bouldering: [["You approach by way of Louie Lake. A few boulders sit around the rim of the lake, roughly a mile's hike from parking, but", "A few boulders sit around the rim of Louie Lake, but"], ["Getting to the Midnight Boulder sector, just under Jughandle Mountain, takes a second climb up another scree field, passing through a gap at the base of some cliffs.", "The Midnight Boulder sector sits just under Jughandle Mountain."]],
    id_lightning_dome_left_side: [["The left side of Lightning Dome is part", "Lightning Dome - Left Side is part"], ["sits straight above the main pullout and is easy", "is easy"], ["is reached by continuing left along the base of the slab", "lies farther left along the base of the slab"], [" The approach crosses the highway to a roadcut and scrambles up a ramp to a trail, with about 10 to 15 minutes of walking to the Fat Albert and Black Pine walls.", ""]],
  },
  1192: {
    ky_inner_loop_trail: [[", so groups of differing ability can climb side by side", ""], [" Allow around 15 minutes for the walk in. Starting from where the Pine Mesa path meets the Inner Loop is the simplest way to find the crags on this trail.", ""]],
    me_01_maiden_cliff_frostbite_pete_s_blue_vein: [[" The approach goes up steep, rocky scree and a stream bed, then traverses along the foot of the cliff.", ""], [", and it is reached by a steep, loose gully a short walk south of Pete's Puzzle Area", ""]],
  },
  1193: {
    me_talus_boulders: [[" that are simple to rig as top ropes", ""], [", found by going around behind the other boulders,", ","]],
    md_bear_rocks: [["This is the most remote of the watershed's outcrops, about 1.9 miles from Pryor Road. The way in follows a fire road to a stream, then goes up the main fork and bushwhacks to the rocks.", "This is the most remote of the watershed's outcrops."]],
  },
  1183: {
    ca_seuss_wall: [[", and the walk in takes about ten to fifteen minutes", ""], [", several needing a scramble to reach the start,", ","]],
    ca_squaw_cliff_area: [["This Mendocino County spot lies", "Squaw Cliff Area lies"], ["Walks are very short, often only a couple of minutes, though some require wading the river, and traffic noise is constant.", "Traffic noise is constant."]],
    ca_the_anthill_boulders: [[" with a bolt on top for top-roping its south face and a tree used for chimneying back down", ""]],
  },
  1184: {
    ca_the_sacred_cove: [["as you walk into the cove", "from the cove"]],
    ca_trabuco_creek: [[" Problems can be reached by vehicle, bike or on foot.", ""], [", about a fifteen to twenty minute walk", ""]],
    ca_ugly_duckling_area: [["There are worthwhile problems for those who make the walk, but be ready for gritty stone and lichen.", "There are worthwhile problems, though the stone is gritty and lichen-covered."], [", approached by way of the Lower Talus area above the Seam", ""]],
    ca_university_boulders: [[" The climbing is close to the road, with a walk of only about a minute.", ""], [" and the first you come to on the way in", ""]],
  },
  1200: { nh_microwave_area: [[" The walk in comes from the Devil's Den side, passing a boulder field before climbing to the top of the hill, and faint climbers' trails lead down to the cliffs.", ""]] },
  1202: { nc_lower_dixon: [[", and it is the section of Dixon that is simplest to reach and that newcomers tend to learn first", ""]] },
};
const skips = {
  1191: { fl_santos: "Both sources are sub-area pages; no page about the region itself." },
  1183: { ca_state_route_39_san_gabriel_canyon_rd: "No page about the grouping; text leans on approach directions." },
  1184: { ca_trifling_rock: "Thin second page; too thin once directions were cut." },
  1201: { nm_twa_canyon: "Name is an initialism the all-caps check refuses; text leans on approach." },
  1202: { nc_stony_mountain_vineyards: "Climbing depends on a private-land agreement and waiver." },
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
