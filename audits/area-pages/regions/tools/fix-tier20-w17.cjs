// Tier 20-49 wave 17: r642-r647 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  642: { ca_atom_smasher_area: [["At Atom Smasher Boulders the big blocks are cleanly cleaved and the trad routes are protected with bolts, and the north face", "At Atom Smasher Boulders the big blocks are cleanly cleaved, and the north face"]] },
  643: {
    ca_jorge_s_slab_area: [["on a hillside in Box Springs Mountain Reserve, near Riverside", "on a hillside of Box Springs Mountain, near Riverside"]],
    ca_machete_ridge: [
      ["Multipitch climbing is the draw, with routes", "The climbing is multipitch, with routes"],
      ["Grades cover a wide spread from about 5.4 to 5.11, from easy moderates to hard climbs.", "Grades cover a wide spread from about 5.4 to 5.11."],
    ],
    ca_moro_rock_seki: [[" Among the park's climbing sites it is the easiest to get to.", ""]],
  },
  644: {
    ca_octagon_area_the: [["That face is sunny, which suits the coldest days and gets hot on warm ones.", "That face is sunny, so it is warm on cold days and hot on warm ones."]],
    ca_queen_s_throne_area: [
      ["with many trad and a few boulder problems.", "with some trad and a few boulder problems."],
      ["with moderate bolted routes in large numbers,", "with many moderate bolted routes,"],
    ],
  },
  645: {
    ca_saddles_the: [["while Saddle Boulder is the main draw for climbers after serious difficulty, with a large number of quality problems at V8 to V10.", "while Saddle Boulder has many problems at V8 to V10."]],
    ca_sentinel_the: [
      ["It is the biggest and tallest formation in the valley and one of the few in the park that suits multi-pitch climbing.", "It is the tallest formation in the valley and one of the few in the park with multi-pitch climbing."],
      ["point east-northeast and west-southwest, which gives climbers a choice of sun or shade as the season and weather change.", "point east-northeast and west-southwest."],
      ["while the West Face is a wall of high-quality routes, most of them a single pitch.", "while most West Face routes are a single pitch."],
    ],
    ca_short_wall: [
      ["Its face looks south and picks up plenty of sun.", "Its face looks south and gets a lot of sun."],
      ["and the climbs run from beginner level up through", "and the climbs run from easy grades up through"],
    ],
  },
  646: {
    ca_wheeler_crest: [["a band of pink rock of high quality forms", "a band of pink rock forms"]],
    co_beyer_s_walls: [["and has good slab climbing.", "and has slab climbing."]],
  },
  647: {
    co_inner_canyon_area: [["the rock is good-quality conglomerate", "the rock is conglomerate"]],
    co_wildcat_one: [
      [" It was laid out to have something for everyone, easy lines included.", ""],
      ["The South Face is the crag-like heart of the area and holds most of its climbs, with routes that get shorter from left to right without losing quality.", "The South Face is the main part of the area and holds most of its climbs, with routes that get shorter from left to right."],
    ],
    id_lemhi_range: [[" Peaks such as Bell Mountain and Diamond Peak have scrambles and alpine routes.", ""]],
  },
};
const skips = { 646: { co_eagle_s_peak: "Second source is a gear-shop blog page; only one real page." } };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
