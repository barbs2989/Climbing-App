// Tier 20-49 wave 39: r837-r842 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  837: { ca_f_west_face_bulge_routes: [["with the heaviest concentration at 5.11, so it suits strong leaders.", "with the heaviest concentration at 5.11."]] },
  838: { ca_hodgepodge_rock: [
    ["Grades are friendly: most climbs fall between 5.4 and 5.8,", "Most climbs fall between 5.4 and 5.8,"],
    ["short moderate routes that catch a fair bit of sun and give vertical relief when the rest of the park is too cold.", "short moderate routes that catch a fair amount of sun."],
  ] },
  839: { ca_raker_peak: [["and the grades lean hard: mostly 5.10 to 5.13,", "and the grades are mostly 5.10 to 5.13,"]] },
  842: { co_needles_the: [["in southwestern Colorado, with much of the range inside a wilderness area.", "in southwestern Colorado."]] },
};
const skips = { 837: { ca_deadman_buttress: "No page about the region itself; both sources are single sub-area pages." } };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { if (!b[id]) throw new Error(`${n}: no ${id}`); delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
