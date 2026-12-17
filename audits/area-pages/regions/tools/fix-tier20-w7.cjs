// Tier 20-49 wave 7: r561-r563 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  561: {
    wv_kanawha_state_forest: [
      ["Kanawha State Forest is a state forest near Charleston", "Kanawha State Forest is near Charleston"],
      ["and they are spread fairly evenly through the grades, so easy and hard problems both turn up.", "and they are spread fairly evenly through the grades."],
      ["The sandstone is skin friendly, and the rocks are modest in size rather than big crags.", "The rocks are modest in size rather than big crags."],
    ],
    az_cave_springs: [
      ["centred on the 5.11s with a solid share of 5.12s.", "centred on the 5.11s with many 5.12s."],
      ["and it stays shaded all day, so it stays cool even in summer heat.", "and it stays shaded all day."],
    ],
  },
  562: {
    az_four_peaks_wilderness: [["roughly 40 miles northeast of Phoenix, and it sits high enough that conditions differ from the city.", "roughly 40 miles northeast of Phoenix."]],
    bc_canoe_trail_crags: [["The crag gets sun in the morning, which suits colder days, and shade in the afternoon for hot ones.", "The crag gets sun in the morning and shade in the afternoon."]],
    bc_gold_rush: [["in a forested spot with good shade, offering low to mid-range problems, which makes it a handy warm-up on hot summer days.", "in a shaded forested spot, with low to mid-range problems."]],
  },
  563: {
    bc_squamish_valley: [
      ["north of Squamish in British Columbia, tucked away in a sheltered, secluded part of the valley.", "north of Squamish in British Columbia."],
      ["Colossus is a sun trap, a good choice for early or late in the season, with single-pitch routes", "Colossus gets a lot of sun and has single-pitch routes"],
    ],
    ca_cecilville_bluffs: [["and fall through spring is the time to climb because summer gets too hot.", "and fall through spring is the main season, since summer is hot."]],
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
