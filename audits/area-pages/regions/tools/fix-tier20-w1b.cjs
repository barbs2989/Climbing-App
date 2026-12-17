// Tier 20-49 wave 1b (r468-r470, r480-r482) review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
// move: vt_wheeler_mountain is in r482's input, was written into r481
{ const a = load(481), b = load(482); if (!a.vt_wheeler_mountain) throw new Error("no wheeler in 481");
  b.vt_wheeler_mountain = a.vt_wheeler_mountain; delete a.vt_wheeler_mountain; save(481, a); save(482, b); }
const fixes = {
  468: {
    bc_eldred_valley: [
      ["in British Columbia and is known for big granite walls.", "in British Columbia, and its walls are granite."],
      [" The valley also has boulders and hiking.", ""],
    ],
    ca_aquarian_valley: [["and its problems are known for being very steep.", "and its problems are very steep."]],
  },
  469: {
    ca_k_sunshine_face: [
      ["and 5.11 is the heart of the wall. Thin face climbing and slab are the main draw, with some cracks mixed in,",
       "and most are 5.11. The climbing is mostly thin face and slab, with some cracks mixed in,"],
    ],
    ca_southern_yosemite: [["Wawona holds the most climbs, and its granite is old Yosemite granite, where moss,", "Wawona holds the most climbs; its rock is granite, and there moss,"]],
  },
  470: {
    co_ice_cave_walls: [["is a group of sport crags inside Rifle Mountain Park in Colorado,", "is a group of sport crags in Rifle Mountain Park, Colorado,"]],
    co_phantom_canyon: [
      ["patches of solid stone carry plenty of routes.", "patches of solid stone hold many routes."],
      ["summers run hot, and climbers can find something in any month by choosing sunny or shaded walls.", "summers run hot, and with both sunny and shaded walls the area can be climbed in any month."],
    ],
  },
  480: {
    ny_indian_river_lakes: [["Other places to explore include Hidden Valley and The Entrance.", "Hidden Valley and The Entrance are other sub-areas."]],
    ny_peterskill_bouldering: [
      [" It packs in one of the densest collections of problems in the Gunks.", ""],
      [" Spring brings bugs.", ""],
    ],
    nm_new_canyon: [["summer is very hot and winter days are cold unless unusually warm.", "summer is very hot and winter is cold."]],
  },
  482: {
    vt_wheeler_mountain: [
      ["near Sutton, with old-school character.", "near Sutton."],
      ["pick up plenty of sun.", "get a lot of sun."],
    ],
    ut_lambs_knoll: [
      ["and the crags sit close together, so several fit into a day.", "and the crags sit close together."],
      ["with Mutton Block and Ram Wall as smaller options.", "and Mutton Block and Ram Wall are smaller walls."],
    ],
    ut_valley_of_zion_the: [
      ["The routes sit side by side, which suits a day of cragging. ", "The routes sit side by side. "],
      ["The area works as an early-season option, when March weather can bring rain, snow or a warm day.", "It is climbed early in the season, when March can bring rain, snow or warm days."],
    ],
  },
};
const skips = {
  468: { az_easter_peak: "Only one page about the region's own places (The Middle); the others are the parent Peavine Trail crags and the Granite Dells." },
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
