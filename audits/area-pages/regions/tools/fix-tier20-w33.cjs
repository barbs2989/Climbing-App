// Tier 20-49 wave 33: r801-r803 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  801: {
    co_gilman_canyon: [
      ["The rock is dark, heavily featured granite that rewards edging and pocket pulling on mostly vertical walls,", "The rock is dark, heavily featured granite with edges and pockets on mostly vertical walls,"],
      ["Climbing generally does not get going until mid-April, when it can be chilly, and midsummer suits the canyon well.", "The season starts around mid-April, when it can be chilly, and midsummer is the main season."],
    ],
    co_mee_canyon: [
      ["Mee Canyon is a remote desert canyon", "Mee Canyon is a desert canyon"],
      ["of which Arch Tower is the best known.", "including Arch Tower."],
    ],
    co_sawblade_ridge: [
      ["It is one of the more recently developed corners there, a secluded cluster of small crags built around spires and blades.", "It is a more recently developed cluster of small crags built around spires and blades."],
      ["its best lines run from 5.10 to 5.13, and the crag faces east, south and west and catches good afternoon sun.", "its lines run from 5.10 to 5.13, and the crag faces east, south and west and gets afternoon sun."],
    ],
    co_wild_ridge_area: [["The climbing is mostly trad face climbing with some cracks on solid rock, though the descent gully", "The climbing is mostly trad face climbing with some cracks, and the descent gully"]],
  },
  803: { id_window_rock: [["trad leads, with many sport routes,", "trad leads, with some sport routes,"]] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
