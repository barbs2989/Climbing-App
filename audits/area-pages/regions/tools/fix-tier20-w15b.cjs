// Tier 20-49 wave 15b: reword precheck copy hits in r630-r635. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  630: { co_de_beque_canyon: [["The canyon's rock is Mesa Verde Sandstone of highly variable quality,", "The canyon's rock is Mesa Verde Sandstone, and its quality swings widely from one spot to the next,"]] },
  632: { ma_charlemont: [["is a bouldering area in western Massachusetts that is still young in terms of development.", "is a bouldering area in western Massachusetts where development began fairly recently."]] },
  634: { nm_super_rock: [["one of the boulder areas in the Sandia foothills on the east side of Albuquerque, New Mexico.", "one of several boulder areas in the foothills of the Sandias, at the eastern edge of Albuquerque, New Mexico."]] },
  635: { ok_10_cedar_valley: [["Much of the stone is low-angle slab with a few small cracks,", "Much of the stone is gently angled slab, cut by a few small cracks,"]] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
