// Tier 20-49 wave 2b: r489-r491 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  489: {
    nv_somersett_boulders: [["is a small cluster of high quality granite with few footholds.", "is a small cluster of granite with few footholds."]],
    nv_west_shoulder_of_kraft_mountain: [["and it is more dependable in the cooler months.", "and it is climbed mostly in the cooler months."]],
    nm_pueblo_canyon_areas: [["and seldom-visited cracks reaching around 120 feet.", "and cracks reaching around 120 feet."]],
  },
  490: {
    nl_conception_bay_south: [
      ["mostly 5.7 to 5.10, that suit newer sport climbers.", "mostly 5.7 to 5.10."],
      ["Summer brings many bugs, so the shoulder seasons are the better time to visit.", "Summer brings many bugs."],
    ],
    nl_swift_current: [["where overhung granite and high first bolts make a stick clip useful.", "with overhung granite and high first bolts."]],
    nc_melrose_mtn_climbing_park: [["though some sections are soft and best left alone.", "though some sections are soft."]],
    sd_raspberry_rocks: [
      ["is a secluded ridge on Iron Mountain", "is a ridge on Iron Mountain"],
      ["A few sport lines and some boulder problems round it out.", "There are also a few sport lines and some boulder problems."],
    ],
  },
  491: {
    ut_tusher_canyon: [
      ["near Moab, with plenty of untouched sandstone and solid cracks.", "near Moab, with sandstone cracks."],
      ["is known for hand cracks and liebacks,", "has hand cracks and liebacks,"],
    ],
  },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
