// Tier 20-49 wave 19b: reword precheck copy hits in r654-r662. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  654: { wa_side_walls_the: [["They line the canyon between the Lower Town Wall and the Inner Town Walls,", "They line the canyon from the Lower Town Wall up toward the Inner Town Walls,"]] },
  656: { ca_fisherman_s_buttress: [
    ["sits on the south side of Big Bear Lake", "sits south of Big Bear Lake"],
    ["The climbing is short and technical, with crimpy moves and thoughtful sequences.", "The routes are short and technical, on crimps that call for careful sequences."],
  ] },
  660: { ct_wolf_rock: [["Two short cliffs, the Upper Tier and the Lower Tier, hold most of the climbing,", "Most of the climbing is on two short cliffs, called the Upper and Lower Tiers,"]] },
  661: { mt_red_cliff_campground: [["on US 191 a few miles south of the Big Sky ski area.", "on US 191 a short drive south of the Big Sky resort."]] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) {
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  save(n, b);
}
console.log("ok");
