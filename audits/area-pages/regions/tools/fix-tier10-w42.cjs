// Tier 10-19 wave 42: r1113-r1118 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1113: {
    md_rocky_island: [[" At the north end, climbers usually get down by rappelling to a ledge, and it is not a spot for solitude. Getting across can be very dangerous when the river is high. Summer water levels are usually low enough to reach the islands easily, while other times of year can call for a small boat or water gear.", " The river around the islands can be very dangerous when it is high."]],
    ma_damon_boulders: [["Reaching the boulders means leaving the trail and following a ridge through mountain laurel, and finding them can take some exploring.", "Finding the boulders can take some exploring."]],
    mi_picnic_area: [[", so belayers should stand off to one side", ""]],
  },
  1114: {
    mn_sawmill_creek_dome_2: [[", reached on foot along the Superior Hiking Trail", ", beside the Superior Hiking Trail"], ["The rock is sharp, so tape for fingers and something to pad the rope are sensible.", "The rock is sharp."]],
    mo_em_chubb_trail_crag: [[", and some rappel anchors can double as top ropes", ""], ["The walk in takes about 15 minutes, or 5 by bike, and ends with a steep scramble up an embankment. The approach crosses railroad tracks, and the trail", "The trail"]],
    mo_sw_shoal_creek_area: [[", and long webbing helps with building anchors", ""], [", reached by a short walk along the water", ""]],
  },
  1115: {
    mt_diamond_roadside_area: [[" and sits only a few steps from the pullout", ""], [", reached by a steep push through brush,", ","]],
    mt_lava_lake: [["reached by hiking about 3.5 miles up the Lava Lake Trail, usually one to two hours", "about 3.5 miles up the Lava Lake Trail"], [" Carrying a pad or two up is worth the effort.", ""]],
    mt_north_fork_teton_river_canyon: [[" Getting to that sector involves a short trail and a creek crossing, where flood damage has left brush and unstable banks.", ""]],
  },
};
const skips = {
  1114: { mn_lincoln_park: "Both sources are sub-area pages; no page about the region itself." },
  1115: { mt_little_mcgregor_massifs: "Second source is an aggregator listing." },
  1118: { nh_right_side: "Too thin once approach text was cut (under 60 words)." },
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
