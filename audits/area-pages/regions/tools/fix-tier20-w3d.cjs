// Tier 20-49 wave 3d: precheck copy-run rewords (r501-r522). Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  501: {
    ar_2_the_outback: [
      ["in the Boston Mountains of north central Arkansas,", "in Arkansas's Boston Mountains,"],
      ["though some lines carry more lichen than those on the East Main Bluff.", "though some lines here are more lichen-covered than the East Main Bluff's."],
    ],
  },
  503: {
    ca_lembert_dome: [
      ["about a quarter mile east of the Tuolumne Meadows Store.", "a short distance east of the meadows' store."],
      ["West Face is a short walk from the picnic area.", "The West Face is close to the picnic area."],
    ],
  },
  512: {
    co_triple_tier_area: [["made up of the Chimney Sweep Wall, the Middle Class Wall and the Old Aid Wall aka Upper Echelon Wall.", "whose levels, from the top down, are the Old Aid Wall aka Upper Echelon Wall, then the Middle Class Wall, then the Chimney Sweep Wall."]],
  },
  514: {
    nm_los_alamos_canyon: [["Los Alamos Canyon lies just south of the town of Los Alamos, New Mexico.", "Los Alamos Canyon runs along the south edge of Los Alamos, New Mexico."]],
  },
  515: {
    on_kenora: [["The season normally runs from May through October, with spring and fall the best,", "Climbing usually lasts from May into October, and the spring and fall months are the prime ones,"]],
  },
  522: {
    mi_wetmore_pond_2: [["early spring, fall and winter are the best times to climb,", "climbing is at its best in fall, winter and early spring,"]],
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
