// Tier 20-49 wave 28: r768-r770 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  768: { tn_blue_hole_falls: [
    ["while the Highball Area catches the most sun and is the better choice once it has been wet. Friction is generally better in the colder months, though summer climbing is manageable.", "while the Highball Area catches the most sun and dries first. The colder months are the main season, and it is also climbed in summer."],
  ] },
  769: {
    ut_city_creek_canyon: [[" Routes here span both old and new styles.", ""]],
    ut_labyrinth_canyon: [
      ["is a remote stretch of the lower Green River in southeast Utah, known first as a calm-water float, with climbing as a secondary draw.", "is a stretch of the lower Green River in southeast Utah, run mostly as a calm-water float."],
    ],
  },
  770: { wa_exfoliation_dome: [
    ["a full peak rather than a single crag. The rock is compact and good quality.", "a full peak rather than a single crag. The rock is compact."],
    ["and the best climbing runs from early July to late September.", "and the main season runs from early July to late September."],
  ] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
