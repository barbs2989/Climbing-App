// Tier 20-49 wave 8c: r570-r575 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  570: {
    nc_looking_glass_boulders: [
      ["with a fair number of moderates and plenty of hard ones.", "with some moderates and many hard ones."],
      ["which keeps it cooler for summer sessions.", "which keeps it cooler in summer."],
    ],
    nu_baffin_island: [["and is a remote Arctic destination known for big walls.", "and is an Arctic area with big walls."]],
  },
  572: {
    ut_three_peaks: [
      ["Bouldering is the main draw, with trad,", "Bouldering makes up most of it, with trad,"],
      [" At Chris Castle Mountain nearly every route faces a different direction, so sun or shade can be found at almost any time of day.", " At Chris Castle Mountain the routes face many different directions."],
    ],
  },
  573: {
    wi_east_bluff_06_balanced_rock: [
      ["The Balanced Rock Wall is the focal point and is very popular.", "The Balanced Rock Wall is the main feature."],
      ["A quieter ridge runs along the rim north of the wall and offers short scrambling pitches.", "A ridge runs along the rim north of the wall, with short scrambling pitches."],
    ],
  },
  574: {
    al_steele: [[" Traditional routes make up the great majority of the climbs at this cliff, and the sport lines are a small minority.", ""]],
    ab_emerald_lake: [["The cliff faces northeast and suits hot summer days.", "The cliff faces northeast."]],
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
