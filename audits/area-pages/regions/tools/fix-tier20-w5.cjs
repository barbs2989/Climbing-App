// Tier 20-49 wave 5: r528-r530 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  528: {
    az_east_twin_butte: [
      ["near Sedona, Arizona, and is known for its spires and buttresses.", "near Sedona, Arizona, and has spires and buttresses."],
      ["faces due south, so sun and warmth are the norm there.", "faces due south, so it is sunny."],
    ],
  },
  529: {
    ar_piney_bowl: [
      [" Cool shoulder-season days and mild winter days are the best fit for it.", ""],
      ["followed by Sun Wall, the FMO Wall, Bullet Wall and Shooting Range. The FMO Wall is the furthest left wall, and its routes begin around 5.11 and reach 5.13.", "followed by Sun Wall, Bullet Wall and Shooting Range."],
    ],
    bc_beach: [
      ["Beach is a popular sport climbing area", "Beach is a sport climbing area"],
      ["with a decent supply of 5.8 to 5.9", "with some 5.8 to 5.9"],
      ["Right Center has a good selection of 5.10s,", "Right Center has many 5.10s,"],
    ],
  },
  530: {
    ca_chipmunk_flat: [["Trad climbing is the main event, especially at Deadman Buttress,", "Trad is the main style, especially at Deadman Buttress,"]],
    ca_domeland_wilderness: [
      ["is a remote granite area", "is a granite area"],
      ["are made of golden, highly featured granite", "are made of highly featured granite"],
      ["The rock is not the same everywhere: the best routes have dikes, while less popular formations are crumbly.", "The rock is not the same everywhere: routes on dikes have the better rock, and some other formations are crumbly."],
    ],
    ca_hwy_44: [["is mainly a bouldering spot where it is easy to find sun or shade depending on the temperature.", "is mainly a bouldering spot with both sunny and shaded boulders."]],
  },
};
const skips = {
  528: { wy_jackson_hole_mountain_resort: "Second source is a local news story about a guidebook; only one real page." },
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
