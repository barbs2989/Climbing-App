// Tier 20-49 wave 41: r852-r857 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  852: { ut_emigration_canyon: [["This is the Choss. . . A Choss Climbing Park is a small slab area in an old quarry with moderate sport routes,", "A small slab area in an old quarry has moderate sport routes,"]] },
  853: {
    vt_green_brook: [
      ["The rock is abrasive, with a distinctive texture that does not suit everybody.", "The rock is abrasive, with a distinctive texture."],
      ["Late spring just before the black flies emerge, and fall, are the best times to visit;", "Late spring before the black flies emerge, and fall, are the main seasons;"],
    ],
    vt_right_vale: [["The boulders across Bromley Forest are high-quality gneiss,", "The boulders across Bromley Forest are gneiss,"]],
  },
  854: {
    wa_420_boulders_the: [["picking up some direct sun that helps on chilly days.", "picking up some direct sun."]],
    wa_east_wenatchee: [
      ["Bouldering is the main draw,", "Bouldering is the main style,"],
      [" The strongest lines on the Backbone ridge are toward its center-left side.", ""],
    ],
  },
  855: { wa_south_fork_cliff: [["The cliff takes plenty of sun,", "The cliff takes a lot of sun,"]] },
  857: { wy_skunk_hollow: [
    ["where there is plenty of traversing.", "with a lot of traversing."],
    ["which makes summer and fall pleasant for climbing.", "so summer and fall are the main seasons."],
  ] },
};
const skips = {
  855: {
    wa_tumblestone: "Second source is the parent Tyler Peak Crags page only.",
    wv_c_talus_area: "Second source is the parent Downstream Boulderfield page only.",
    wv_east_boulders: "Second source is the parent park page only.",
  },
  856: {
    wi_02_ghost_talus: "Second source is the parent South Bluff page only.",
    wi_03_near_east: "Second source is the parent Devil's Lake page only.",
    wi_5_above_and_beyond: "Second source is the parent West Bluff North page only.",
    wi_6_happy_go_highball_hidden_treasure: "Second source is a parent West Bluff North page only.",
  },
  857: {
    wi_west_bluff_01_stettner_rocks: "Second source is the parent Devil's Lake page only.",
    wy_garnet_canyon_rock_climbs_not_disappointment_peak: "Second source is a park hiking page.",
    wy_the_moonstone: "Under the word minimum, and the second source is a news article.",
    yt_grey_mountain: "Under the word minimum.",
  },
};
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
