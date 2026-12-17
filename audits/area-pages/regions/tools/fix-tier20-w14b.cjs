// Tier 20-49 wave 14b: r624-r629 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  625: {
    wa_tyler_peak_crags: [[" The climbing has an alpine feel, with low traffic and some encroaching scrub.", ""]],
    wa_prospector_crags: [["and most fall between 5.9 and 5.11, so the cliffs suit climbers working through the middle and upper grades.", "and most fall between 5.9 and 5.11."]],
  },
  626: {
    wy_death_canyon: [["make many routes workable early in the season.", "mean many routes are dry early in the season."]],
    az_grand_canyon_bouldering: [["offering a handful of decent moderates and a few harder projects.", "with a handful of moderates and a few harder projects."]],
    az_grasshopper_point_boulders: [["Fall and winter are the good seasons here. Summer can be too hot,", "Fall and winter are the main seasons. Summer is hot,"]],
  },
  627: {
    bc_copper_cove: [["with a fair handful of 5.11s.", "with some 5.11s."]],
    bc_diamondback: [["Diamondback has sport climbing with many trad,", "Diamondback has sport climbing with some trad,"]],
    bc_kitselas: [[" Lower Kitselas is a compact crag that climbs quite differently from the others.", " Lower Kitselas is a compact crag."]],
  },
  628: {
    ca_a_ribbon_falls_area: [["which drops about 1,600 feet in one free fall and is the tallest unbroken waterfall in the park.", "which drops about 1,600 feet in one free fall."]],
  },
  629: {
    ca_lone_valley_boulders: [["Bouldering is the main draw,", "Bouldering makes up most of it,"]],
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
