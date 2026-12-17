// Tier 20-49 wave 32: r795-r797 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  795: { ca_burst_rock: [["sitting at roughly 8,500 feet with an alpine feel and cool temperatures.", "sitting at roughly 8,500 feet."]] },
  796: {
    ca_buttermilk_stem_area: [["with plenty of easy problems", "with many easy problems"]],
    ca_church_domes: [["The setting is remote, and the domes are reached by a hike of about half an hour.", "The domes are reached by a hike of about half an hour."]],
  },
  797: {
    ca_flagpole_peak_area: [
      [" The peak's granite is of high quality.", ""],
      ["This is a summer objective, since snow and ice linger on the slabs.", "Summer is the main season, as snow and ice linger on the slabs."],
    ],
    ca_gilligan_s_island_2: [["and spring, fall and winter suit it best since the walls warm up.", "and spring, fall and winter are the main seasons."]],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
