// Tier 5-9 wave 12: r1300-r1317 review cuts. Run from audits/area-pages/regions.
// Checks every replacement before writing any batch, so a failed run changes nothing.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1300: { sd_loeber_s_leap: [[" By local standards it is out of the way, which suits climbers who would like fewer people around, although its", " By local standards it is out of the way, although its"]] },
  1301: { tn_bays_mountain: [[" The crag rarely gets crowded.", ""]] },
  1308: { wa_ancient_lakes_coulee: [["It is sunny and uncrowded, and getting to the rock is not difficult.", "It is a sunny spot."]] },
  1317: { bc_main_walls: [[" and is seldom crowded", ""]] },
};
const skips = {
  1301: { sd_the_og: "reviewer: the name holds an all-caps token (shouting check)" },
  1302: {
    tx_hillside_boulders: "reviewer: the parent Lake Palo Duro page asks for a park fee and a permit",
    tx_santa_elena_canyon: "reviewer: both sources are sub-area pages, none about the canyon itself",
  },
  1313: { wy_lost_twin_lakes: "reviewer: a wilderness permit is required at the trailhead (permit rule)" },
};
const ns = [...new Set([...Object.keys(fixes), ...Object.keys(skips)])];
const out = {};
for (const n of ns) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id} to skip`);
    delete b[id]; (b._skipped = b._skipped || {})[id] = why;
  }
  out[n] = b;
}
for (const n of ns) save(n, out[n]);
console.log("ok");
