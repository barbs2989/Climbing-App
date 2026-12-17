// Tier 20-49 wave 27b: precheck rewording + an under-minimum skip, r750-r767. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  755: {
    ca_boulder_gulch: [["and more problems lie toward the lake and on the rolling hills.", "and more problems are found on the low hills that run down to the lake."]],
    ca_cave_area: [["Its large boulders sit in the middle of the boulder field, low on the hillside.", "Its large boulders sit near the centre of the field, on the lower slope."]],
  },
  756: { ca_lamb_dome: [["Lamb Dome is a granite dome in the Tuolumne Meadows area of Yosemite National Park, in the Sierra Nevada,", "Lamb Dome is a granite formation near Tuolumne Meadows, in Yosemite National Park,"]] },
  758: { co_bear_creek_ca_on_park: [["in the canyon where Bear Creek meets the Front Range, west of Colorado Springs.", "in Bear Creek's canyon at the edge of the foothills, west of Colorado Springs."]] },
  759: { co_twin_lakes_area: [["along Highway 82, between Monitor Rock and the town of Twin Lakes,", "beside Highway 82, from Monitor Rock down to the town of Twin Lakes,"]] },
  762: { mo_wm_raven_rocks: [["rising beside the Pomme de Terre arm of Truman Lake in Missouri.", "rising beside Truman Lake in Missouri, on its Pomme de Terre arm."]] },
};
const skips = { 755: { bc_pictograph_area: "Under the word minimum after cutting an unsupported quality line." } };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
