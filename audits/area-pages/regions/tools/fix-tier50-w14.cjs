const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const P = (n) => path.join(dir, "batch-r" + n + ".json");
const load = (n) => JSON.parse(fs.readFileSync(P(n), "utf8"));
const save = (n, b) => fs.writeFileSync(P(n), JSON.stringify(b, null, 1) + "\n");
const fixes = {
  449: {
    ny_beer_walls: [["It is a popular crag that can fill up on fine weekend days, and the cliffs sit low", "The cliffs sit low"]],
    ny_loop_the: [
      ["in the southwest part of Harriman State Park", "in the southwest corner of Harriman State Park"],
      ["; it is one of the most visited parts of Powerlinez.", "."],
    ],
    or_northern_point: [
      ["spring and fall are ideal, summer is often hot", "spring and fall are the prime seasons, summer is often hot"],
      ["in shade for much of the afternoon, especially on the left,", "shaded through most afternoons, the left side most of all,"],
    ],
  },
  450: { va_wintergreen: [["The main walls face west, which suits sunset climbing, though the exposure can make them windy.", "The main walls face west, catching the evening sun, and they can be windy."]] },
  451: { al_jamestown: [[" Its isolated setting gives it a remote, backcountry feel.", ""]] },
  452: {
    bc_chinese_mountains: [["so a 60 metre rope suits the area, and a few", "and a few"]],
    bc_great_white: [["Great White centers on a prominent west-facing cliff that is easy to spot, and it is shady in the morning.", "Great White centers on a prominent west-facing cliff that is shady in the morning."]],
  },
  453: { co_candy_store_area: [
    ["and quality here varies, with some choss but plenty of solid rock.", "and quality varies, from choss to solid stone."],
    ["Pool of Plenty feels secluded, and its creek gives it", "Pool of Plenty's creek gives it"],
  ] },
};
for (const n of Object.keys(fixes)) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n])) for (const [o, r] of reps) {
    if (!b[id] || !b[id].blurb.includes(o)) throw new Error(n + " " + id + " missing: " + o);
    b[id].blurb = b[id].blurb.replace(o, r);
  }
  save(n, b);
}
console.log("ok");
