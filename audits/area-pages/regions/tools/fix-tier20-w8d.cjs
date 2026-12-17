// Tier 20-49 wave 8d: r576-r578 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  576: {
    ca_bc_elephant_rock_area: [
      ["This cluster of crags sits in the Lower Merced River Canyon,", "Elephant Rock Area is a cluster of crags in the Lower Merced River Canyon,"],
      ["The area is a shady destination, much like the Rostrum.", "The area is mostly shaded."],
      ["and Killer Pillar offers a few bolted lines.", "and Killer Pillar has a few bolted lines."],
    ],
    ca_borson_s_area: [["and packs over a dozen problems between V-easy and V6 into a compact layout.", "and has over a dozen problems between V-easy and V6."]],
    ca_corral_wall: [["make it a winter favorite,", "make it a winter crag,"]],
    ca_daff_dome: [[" Crack climbing is prominent among the better-known lines, and the east side", " The east side"]],
  },
  577: {
    ca_dike_wall_2: [["It is mainly a summer crag, a cooler alternative to the lower, hotter Owens Valley crags, and snow", "It is mainly a summer crag, and snow"]],
    ca_fairview_dome_2: [[" It counts among the largest and steepest of the domes reached easily from the road in Tuolumne.", ""]],
  },
  578: {
    ca_l_buttress_of_cracks: [
      ["climbed best from May to October,", "climbed mainly from May to October,"],
      ["Trad leads here, and crack climbing is the main draw, with some face routes mixed in.", "Trad leads here, and most routes are cracks, with some face routes mixed in."],
    ],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
