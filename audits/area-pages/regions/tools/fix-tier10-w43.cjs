// Tier 10-19 wave 43: r1122-r1124 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1122: {
    or_french_gulch_buttress: [[" A worn path leaves the gulch trail just past the creek crossing and climbs a grassy slope to it, passing Pig Face along the way.", ""]],
    or_rewilding_boulders: [[", reached by walking uphill into a boulder field", ""]],
    qc_l_extension: [["You pass it about midway on the walk to the main Sérénité wall, which is both taller and more difficult. The approach trail enters a gorge and crosses the creek on a bridge.", "It is smaller and easier than the main Sérénité wall."]],
  },
  1123: {
    qc_la_baie: [[" You can walk in on the Eucher trail and then follow paths along the shore, or come by boat, which is the easier way.", ""]],
    qc_lac_sylv_re: [[" Reaching the ice takes roughly twenty minutes on foot, and the top can be reached to set up anchors.", ""]],
    qc_rivi_re_dumoine: [[" Certain cliffs can be driven to from Rapides des Joachims.", ""], [", can be reached by road or boat", ""]],
  },
  1124: { sd_hippie_hole: [[", reached by dirt roads off South Rockerville Road", ""], ["A trail drops down a draw and follows the creek to a waterfall, about 10 to 15 minutes of walking.", "A creek runs down it to a waterfall."], [", so good spotting matters", ""]] },
};
const skips = {
  1124: { sd_roadside_boulders: "Second source is a blog." },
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
