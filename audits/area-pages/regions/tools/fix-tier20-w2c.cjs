// Tier 20-49 wave 2c: r483-r485 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  483: {
    wy_aspen_glade: [["Cowboy King Wall, with Mock 10 Wall also listed beneath it.", "Cowboy King Wall, and Mock 10 Wall is also part of it."]],
    va_love_gap: [
      ["into the 5.10s, with a good spread of moderates.", "into the 5.10s, with many moderate routes."],
      ["with fall through spring the best stretch and summer hot and damp.", "with fall through spring the main season and summer hot and damp."],
    ],
  },
  484: {
    ab_black_feather_canyon: [["and Yankee Wall, End Wall and The Bottleneck round out the canyon. It does not get sun all day.", "and Yankee Wall, End Wall and The Bottleneck are the other walls."]],
    az_chimney_rock_area: [["Little Sugarloaf and Mac Wall are smaller stops.", "Little Sugarloaf and Mac Wall are smaller crags."]],
    az_linda_vista: [
      ["with a few days' worth of moderate roped climbing as well.", "with some moderate roped climbing as well."],
      ["up to some seriously hard ones.", "up to hard ones."],
    ],
    bc_cal_cheak: [["on granite that feels a bit different from Squamish's, with terrain", "on granite, with terrain"]],
    bc_sunshine_coast: [["Other stops include", "Other areas include"]],
  },
  485: {
    ca_buck_s_bar_dome: [["with plenty of chimneys,", "with many chimneys,"]],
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
