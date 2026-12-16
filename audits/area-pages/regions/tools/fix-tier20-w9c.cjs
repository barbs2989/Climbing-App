// Tier 20-49 wave 9c: r584 copy-hit rewords. Run from audits/area-pages/regions.
const fs = require("fs");
const f = "batch-r584.json";
const b = JSON.parse(fs.readFileSync(f, "utf8"));
const reps = {
  or_south_comb: [["Clock Tower is a pinnacle on the east side of the South Comb, and the base of its east side stays cool on hot days.", "Clock Tower is a pinnacle on the comb's eastern flank, and the foot of its east face stays cool in hot weather."]],
  tn_little_brushy: [["Dojo Right is a tall section of cliff and the first buttress reached at the top of the approach trail.", "Dojo Right is a tall part of the cliff, and it is the first buttress you come to where the approach trail tops out."]],
};
for (const [id, rs] of Object.entries(reps)) for (const [o, w] of rs) { if (!b[id].blurb.includes(o)) throw new Error(id); b[id].blurb = b[id].blurb.replace(o, w); }
fs.writeFileSync(f, JSON.stringify(b, null, 1) + "\n");
console.log("ok");
