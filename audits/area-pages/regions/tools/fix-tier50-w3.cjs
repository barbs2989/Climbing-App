// Tier 50-99, wave 3 (r298-r321): rewordings of the precheck's 8-word runs and review cuts, 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r298.json": {
    co_dynamite_shacks: [["near the east entrance of Colorado National Monument,", "close to Colorado National Monument's eastern entrance,"]],
    id_pins_and_needles_mccall_area: [["at the south end of the Lick Creek subrange of the Salmon River Mountains.", "where the Lick Creek subrange of the Salmon River Mountains ends to the south."]],
  },
  "batch-r299.json": { wa_mount_hull_lower_sw_face_oroville: [["on the east side of the northern Okanogan Valley, north of Tonasket.", "north of Tonasket, along the northern Okanogan Valley's eastern side."]] },
  "batch-r300.json": { wy_french_cattle_ranch: [["French Cattle Ranch is the highest sector on the main wall of the Upper Canyon in Ten Sleep Canyon,", "French Cattle Ranch sits highest of the sectors along the Upper Canyon's main wall in Ten Sleep Canyon,"]] },
  "batch-r311.json": { wa_peshastin_pinnacles_state_park: [["Summer afternoons can get very hot.", "Summer can get very hot."]] },
};
for (const [f, ids] of Object.entries(fixes)) {
  const p = path.join(D, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(ids)) for (const [a, c] of reps) {
    if (!b[id].blurb.includes(a)) throw new Error(`${f} ${id}: not found: ${a}`);
    b[id].blurb = b[id].blurb.replace(a, c);
  }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
console.log("fixed");
