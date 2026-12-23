// Tier 10-19 wave 49: r1143-r1145 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1143: {
    ca_scot_rock: [[" A faint trail through oak and manzanita leads to it in around 20 minutes.", ""], ["Climbers rappel from bolted anchors to get back down, and some rock near the summit is loose, so take care on top.", "Some rock near the summit is loose."]],
    ca_sherwin_summit: [[", so be careful on the taller problems", ""], [" that repays the walk", ""]],
  },
  1144: {
    ca_snow_bird_ridge: [[", reached from near Highway 173", ""], ["It has several good rock formations with fairly short, simple approaches, though light traffic means you may have to push through brush and hunt for the way.", "It has several good rock formations and sees light traffic."], ["Missing Link, The holds", "The Missing Link holds"], [" The trail to it is faint and easy to lose.", ""]],
    ca_top_hat_rock: [[", so expect to walk around it to find them,", ","]],
  },
  1145: {
    ca_town_square: [["A faint trail marked with rock cairns runs west across the hillside for about five minutes, climbing toward a saddle between hills, and the main spot lies to the right just over the crest.", "The main spot lies just over the crest of a saddle between hills."], [", the first block on the right as you arrive,", ","]],
    ca_upper_cold_springs_canyon: [[", reached on foot up the west fork of the Cold Springs Trail", ", up the west fork of the Cold Springs Trail"], ["The long approach is tiring on the legs but keeps the crowds thinner.", "It sees thinner crowds than spots nearer town."], [", about 20 to 30 minutes in,", ""], [", past a creek crossing,", ","]],
    ca_warrior_valley: [["A short, easy walk along the main trail brings you in, and several boulders", "Several boulders"]],
  },
};
const skips = {
  1144: { ca_snow_play_walls: "Too thin once approach and crowding text was cut.", ca_talking_heads: "Two near-duplicate stub pages; text is mostly directions." },
  1145: { ca_trimmer_area: "Too thin once approach text was cut." },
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
