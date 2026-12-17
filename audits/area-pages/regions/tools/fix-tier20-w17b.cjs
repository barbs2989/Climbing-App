// Tier 20-49 wave 17b: reword precheck copy hits in r642-r647. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  643: { ca_mariuolumne_dome: [["Mariuolumne Dome is a granite dome in the Tuolumne Meadows area of Yosemite National Park,", "Mariuolumne Dome rises among the granite domes around Tuolumne Meadows in Yosemite National Park,"]] },
  644: {
    ca_north_face_6: [["It is one of the few true north-facing crags on the Summit.", "Few other crags on the Summit face due north."]],
    ca_queen_s_throne_area: [["on Shuteye Ridge, on the western slope of the Sierra Nevada south of Yosemite,", "on Shuteye Ridge, on the Sierra Nevada's west side below Yosemite,"]],
  },
  645: { ca_south_wonderland_approach: [["Ash Gordon Rock is a large formation on the west side of the approach trail,", "Ash Gordon Rock is a big formation west of the approach trail,"]] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
