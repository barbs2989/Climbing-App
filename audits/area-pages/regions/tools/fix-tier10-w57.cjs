// Tier 10-19 wave 57: r1185-r1187 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1185: {
    ca_whitney_cave: [["The Capricorn Wall, an orange face with good features, is the first formation you reach.", "The Capricorn Wall is an orange face with good features."], [", and getting into it involves some scrambling over boulders", ""]],
    co_alamo_ridge: [[" A climbing trail heading southeast from Crown Rock leads in on foot.", ""], [" Few other people turn up there.", ""]],
  },
  1186: {
    co_fish_creek_falls: [[" that suit beginners", ""]],
    co_grand_turk: [[" The way in leaves US 550 south of Silverton and uses dirt roads, power lines and game trails to gain high meadows with several benches. To get to Reign of Women, contour south from the meadows to a notch that drops to the foot of the face.", ""]],
  },
  1187: { co_mt_zirkel_wilderness: [[", and the Slavonia trailhead is the usual place to start", ""]] },
};
const skips = {
  1185: { ca_wanna_get_away_crag: "Seasonal closure covers half the year; sub-area pages are very thin." },
  1186: { co_deville_rocks: "Reaching it needs permission to cross private land." },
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
