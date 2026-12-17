// Tier 20-49 wave 19: r654-r662 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  655: {
    az_new_world: [
      ["and its best-known lines run two to four pitches.", "and its longer lines run two to four pitches."],
      ["the north side is sunny and suits winter, the south side is shady and suits warm months, and July and August run too hot and buggy.", "the north side is sunny in winter, the south side is shady in the warm months, and July and August are hot and buggy."],
    ],
    az_peanut_boulders: [[" Season and temperature have a strong effect on conditions here.", ""]],
  },
  656: {
    ca_asteroid_belt_circuit: [["The boulders are a sunny, exposed group, and the circuit is best suited to V0 to V3 problems.", "The boulders are a sunny, exposed group."]],
    ca_big_meadow_campground: [["in the Bear Valley part of California's Sierra country,", "in the Bear Valley part of California's Sierra Nevada,"]],
  },
  660: { ct_wolf_rock: [["The easier climbs suit beginners learning to top-rope, and some lines can also be led with decent protection.", "Some lines can also be led."]] },
  661: {
    mt_red_cliff_campground: [["Some shady spots and reasonable summer temperatures keep the crags workable through the warm months.", "Some shady spots keep the crags climbable in summer."]],
    mt_revenue_flats: [
      ["Sport climbing is the main attraction, with many trad and a few boulder problems and a top rope.", "Sport climbing makes up most of it, with some trad, a few boulder problems and a top rope."],
      ["spring is the favoured season.", "spring is the main season."],
    ],
  },
  662: {
    mt_scorched_earth: [["The walls get plenty of sunshine and little wind, which makes them an early-season choice.", "The walls get a lot of sun and little wind, so they are climbed early in the season."]],
    ny_antlion_cliff: [["The cliff has a remote, backcountry feel, and the rock is still being cleaned up,", "The rock is still being cleaned up,"]],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
