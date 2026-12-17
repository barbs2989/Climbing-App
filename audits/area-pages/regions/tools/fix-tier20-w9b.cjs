// Tier 20-49 wave 9b: r582-r584 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  582: {
    nh_rock_rimmon: [["The warmer months suit climbing here, and the cliffs face the sun.", "The cliffs face the sun, and the warmer months are the main season."]],
    nh_the_meadows: [["and fall is the peak season.", "and fall is the main season."]],
  },
  583: {
    ok_treasure_cove: [["with a good number of bolted routes", "with many bolted routes"]],
    ny_stony_clove: [[" The notch's cliffs draw ice climbers in winter.", ""]],
  },
  584: {
    tn_little_brushy: [["The cliff line faces north and stays shady, which makes it a summer option.", "The cliff line faces north and stays shady."]],
    qc_pont_rouge: [["and La source enchantée has a few more.", "and a third sector has a few more."]],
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
