// Tier 20-49 wave 20b: reword precheck copy hits in r663-r671. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  665: {
    sc_climber_s_trail_boulders: [["are scattered between the parking lot and the base of the main wall", "are spread out from the parking area up to the foot of the main wall"]],
    tx_freshman_mountain: [["Freshman Mountain is the smallest of the three domes", "Of the three domes, Freshman Mountain is the smallest one"]],
  },
  666: { ut_millcreek_canyon: [["Church Fork Wall has rock that is more solid than most in the canyon,", "Church Fork Wall has sounder rock than much of the canyon,"]] },
  670: { ca_drug_dome_boulders: [["Drug Dome is a granite dome in the Tuolumne Meadows area of Yosemite National Park,", "Drug Dome is one of the granite domes near Tuolumne Meadows in Yosemite National Park,"]] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
