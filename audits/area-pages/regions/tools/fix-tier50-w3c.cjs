// Tier 50-99, wave 3 second precheck round + Quarry Wall skip, 2026-12-09.
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "..");
const fixes = {
  "batch-r298.json": { id_pins_and_needles_mccall_area: [["in the Gold Fork area, where the Lick Creek subrange of the Salmon River Mountains ends to the south.", "in the Gold Fork area of Idaho's Salmon River Mountains, at the southern tip of their Lick Creek range."]] },
  "batch-r302.json": {
    id_pins_the: [["in Idaho, at the south end of the Lick Creek subrange of the Salmon River Mountains.", "in Idaho, where the Lick Creek peaks of the Salmon River Mountains taper out southward."]],
    on_east_ontario_ottawa_to_toronto: [["Diamond Lake has beginner-friendly climbs and easy access to the top of the cliff.", "Diamond Lake suits beginners, and its clifftop is simple to reach."]],
  },
  "batch-r305.json": { ky_muscle_beach: [["is made up of distinct blocks of a low cliffline and a few free-standing boulders,", "is a short, broken cliffline plus a handful of separate boulders,"]] },
  "batch-r308.json": { ca_g_west_face: [["a granite monolith above the town of Idyllwild on the western slope of the San Jacinto Mountains.", "a granite monolith above Idyllwild, on the San Jacinto Mountains' western flank."]] },
  "batch-r310.json": { ut_mount_olympus: [["Mount Olympus rises above the east side of Salt Lake City in the Central Wasatch.", "Mount Olympus, in the Central Wasatch, towers over Salt Lake City's eastern edge."]] },
  "batch-r311.json": { wa_peshastin_pinnacles_state_park: [["above the orchards of the Wenatchee River Valley, east of Leavenworth and near Cashmere.", "looking over Wenatchee River Valley orchards, near Cashmere and east of Leavenworth."]] },
  "batch-r312.json": { bc_bugaboos: [["from ridge scrambles and moderate free climbs to hard test pieces,", "ranging from scrambles along ridges and moderate free routes up to very hard lines,"]] },
};
for (const [f, ids] of Object.entries(fixes)) {
  const p = path.join(D, f), b = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const [id, reps] of Object.entries(ids)) for (const [a, c] of reps) {
    if (!b[id].blurb.includes(a)) throw new Error(`${f} ${id}: not found: ${a}`);
    b[id].blurb = b[id].blurb.replace(a, c);
  }
  fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n");
}
const p = path.join(D, "batch-r305.json"), b = JSON.parse(fs.readFileSync(p, "utf8"));
if (b.co_quarry_wall_complex) { delete b.co_quarry_wall_complex; b._skipped = { ...(b._skipped || {}), co_quarry_wall_complex: "both fetched pages describe the whole canyon (the parent), not the Quarry Wall" }; fs.writeFileSync(p, JSON.stringify(b, null, 1) + "\n"); }
console.log("fixed");
