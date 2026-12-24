// Tier 10-19 wave 64: r1215-r1217 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1215: {
    wa_south_west_face: [[", which is reached along a sheep trail from the Garden Ledge", ""], [" The lower left end is only a short walk from the start of the trail.", ""], [", so wear a helmet", ""]],
    wa_squire_ridge: [["Expect to lead on routes that are not tightly bolted and that ask for a cool head.", "Routes are not tightly bolted."], [" The walk in starts pleasantly on maintained trail and old road, then turns rough, with faint paths through brush and brambles on eroded slopes. Long pants and work gloves help.", ""]],
    wa_west_face_2: [[", a good place for new leaders, beginners and rappel practice", ""], [" The slabs are reached from the foot of the trail where it starts up the face.", ""], [", so wear a helmet", ""]],
  },
  1216: { wv_blackwater_falls_state_park: [[" and have good quality without any bushwhacking", " and have good quality"]] },
  1217: {
    wy_curtis_gulch_and_la_bonte_canyon: [[" A creekbed trail leads toward its left side, while the right side is reached by following a ridge with occasional cairns. Those paths are faint, so watch your route for the way back, and leather boots help against cactus and spear grass.", ""], [", reached by a short, steep uphill hike from the creek", ""]],
    wy_first_round_wall: [[" The usual approach takes about half an hour using the Bridger Gondola and the Cirque Trail, then follows the base of the cliff to the left.", ""]],
    wy_laramie_peak_sides_summit: [[" To get there, hike about two miles up the Laramie Peak Summit Trail to the second switchback, near Friend Creek Falls, then leave the trail for roughly a quarter mile.", ""]],
  },
};
const skips = {
  1215: { wa_west_side_6: "Second source is the parent page only." },
  1216: { wv_powerline_boulders: "Private land; climbing allowed by the owner with a risk of closure." },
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
