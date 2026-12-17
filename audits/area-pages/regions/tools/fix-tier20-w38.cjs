// Tier 20-49 wave 38: r828-r830 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  828: { sd_nacho: [["which makes Nacho a good choice in the canyon's cold months.", "so Nacho is climbed in the canyon's cold months."]] },
  829: {
    ut_2nd_tier_climbs: [["Its routes improve as the grade goes up, and onsights can be tricky because the holds are small.", "Its holds are small."]],
    ut_causey_reservoir: [["with 5.12 the most common grade, so it suits strong climbers more than beginners.", "with 5.12 the most common grade."]],
    ut_coalpit_gulch: [
      ["The two main walls face opposite directions, so a climber can chase shade through the day.", "The two main walls face opposite directions, so one is shaded while the other is in sun."],
      ["and gets morning shade and afternoon sun, making it a hot-day crag.", "and gets morning shade and afternoon sun."],
    ],
  },
  830: {
    ut_maybird_slide_area: [["so they work for hot summer afternoons.", "so they are climbed on hot summer afternoons."]],
    ut_neff_s_canyon: [
      ["that face west, with the best routes at mid-5.12.", "that face west."],
      ["It is a mid-summer sport crag, the walk in", "It is climbed in mid-summer, the walk in"],
    ],
    vt_chittenden_bouldering: [["with a distinctive texture, the setting is remote, and the boulders", "with a distinctive texture, and the boulders"]],
  },
};
const skips = { 830: {
  ut_hand_of_the_devil: "Second source is the parent complex page only.",
  ut_south_of_the_border_bouldering: "No page about the region itself; sources are the parent and one sub-area page.",
  vt_honey_hollow_bouldering: "Second source is the parent Bolton Bouldering page only.",
} };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { if (!b[id]) throw new Error(`${n}: no ${id}`); delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
