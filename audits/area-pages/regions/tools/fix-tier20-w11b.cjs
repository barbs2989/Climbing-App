// Tier 20-49 wave 11b: copy-hit rewords in r596, r597, r599. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  596: {
    wa_1st_field: [["River Boulder sits in the river just before the first talus field and holds the most climbs,", "River Boulder, out in the water short of the first talus field, holds the most climbs,"]],
  },
  597: {
    wy_rock_springs: [["Short ice flows form most winters in the foothills of White Mountain, on the northwest edge of town,", "Short ice flows form most winters on the lower slopes of White Mountain, northwest of town,"]],
    az_copper_basin_thumb_butte_loop: [["is a string of bouldering spots along Copper Basin Road and the Thumb Butte Loop near Prescott,", "is a string of bouldering spots beside two roads west of Prescott,"]],
  },
  599: {
    ca_casa_diablo_mountain: [["sits in the middle of the Long Valley Caldera in the Mammoth Lakes area,", "rises near the centre of Long Valley Caldera, in the Mammoth Lakes area,"]],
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
