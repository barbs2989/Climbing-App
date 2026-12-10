const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const P = (n) => path.join(dir, "batch-r" + n + ".json");
const load = (n) => JSON.parse(fs.readFileSync(P(n), "utf8"));
const save = (n, b) => fs.writeFileSync(P(n), JSON.stringify(b, null, 1) + "\n");
const fixes = {
  435: { ut_santaquin_canyon: [["The ice season is usually best from mid-December through February,", "Ice is normally in its best shape between mid-December and February,"]] },
  436: {
    wa_duty_dome_warrior_wall_peek_a_boo_area: [["lies on the north side of Icicle Creek Canyon near Leavenworth,", "lines Icicle Creek Canyon's northern wall near Leavenworth,"]],
    wa_powerhouse_area: [
      ["The difficulty builds from easy on the less-than-vertical sections to hard on the roofs.", "Lower-angle sections carry the easier lines, and the roofs hold the hard ones."],
      ["it sits in sun for most of the day, so an early start helps, and grades can feel stiff for the Coulee.", "it sits in sun for most of the day, and grades can feel stiff for the Coulee."],
    ],
  },
  438: {
    ca_eastern_choss_proving_grounds: [
      ["Choss Not Proud Enough To Name aka Entrance Piles is a set of small piles with loose rock, offering trad and top-rope climbs at around 5.7.", "Near the entrance, a set of small loose piles offers trad and top-rope climbs at around 5.7."],
      ["Kearsarge Dome aka The Battle Ship is the largest single crag here,", "Kearsarge Dome aka The Battle Ship holds the most climbs,"],
    ],
    ca_palos_verdes_peninsula: [[" Tides matter at the shore, so check a tide chart before heading out.", " Tides affect the shoreline climbing."]],
  },
};
const skips = {
  430: { az_howard_draw: "rock comes only from a magazine hiking article" },
  434: { tx_monster_rock: "second source is a gym/guide business page" },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) for (const [o, r] of reps) {
    if (!b[id] || !b[id].blurb.includes(o)) throw new Error(n + " " + id + " missing: " + o);
    b[id].blurb = b[id].blurb.replace(o, r);
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    if (!b[id]) throw new Error(n + " no entry " + id);
    delete b[id]; b._skipped = b._skipped || {}; b._skipped[id] = why;
  }
  save(n, b);
}
console.log("ok");
