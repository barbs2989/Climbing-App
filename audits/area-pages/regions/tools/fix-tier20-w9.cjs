// Tier 20-49 wave 9: r585-r587 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  585: {
    ut_south_fork_of_taylor: [
      ["It is the densest cluster of climbing in Kolob, with single-pitch routes leading the way", "Single-pitch routes lead the way here,"],
      ["and the Namaste Wall is the most popular wall, with bolted lines.", "and the Namaste Wall has bolted lines."],
    ],
    vt_82_crag: [["most routes fall in the 5.12 to 5.13 range and several are known as stiff for their grade.", "most routes fall in the 5.12 to 5.13 range."]],
  },
  586: {
    wy_4_stories_snowy_range_sport_climbing_area: [
      ["but most routes sit at 5.10 and 5.11, and they feel hard for their grade.", "but most routes sit at 5.10 and 5.11."],
      ["so it stays cool and shaded, and on summer days it is cooler than any other sport wall in the state.", "so it stays cool and shaded."],
    ],
  },
  587: {
    ak_ravine_lake_climbing_areas: [["with a good number of 5.12s and 5.9s.", "with many 5.12s and 5.9s."]],
    az_outcroppings: [["The crags mostly face south, yet they can be climbed on all but the hottest summer days.", "The crags mostly face south."]],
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
