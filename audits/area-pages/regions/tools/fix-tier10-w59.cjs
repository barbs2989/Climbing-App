// Tier 10-19 wave 59: r1182-r1202 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1182: {
    ca_red_obelisk_area: [["about a five-minute walk to the west, reached by dropping into a gully and climbing the far side", "a short way to the west"]],
    ca_riverside_quarry_bouldering: [["This is the bouldering side of Riverside Quarry", "Riverside Quarry Bouldering is the bouldering side of Riverside Quarry"], [", roughly a two to three minute walk from the road, and its landings are rocky enough that pads need careful placing", ", and its landings are rocky"], [", and is found by following the base of the wall", ""], [", so in summer it is best before noon", ", so mornings there are shaded"]],
    ca_runway_wash: [[", with a bit of uphill walking between some of them", ""]],
  },
  1183: {
    ca_seuss_wall: [[", and the walk in takes about ten to fifteen minutes", ""], [", several needing a scramble to reach the start,", ","]],
    ca_squaw_cliff_area: [["This Mendocino County spot lies", "Squaw Cliff Area lies"], ["Walks are very short, often only a couple of minutes, though some require wading the river, and traffic noise is constant.", "Traffic noise is constant."]],
    ca_the_anthill_boulders: [[", with a bolt on top for top-roping its south face and a tree used for chimneying back down", ""]],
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
