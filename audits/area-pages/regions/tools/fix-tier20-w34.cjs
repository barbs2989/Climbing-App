// Tier 20-49 wave 34: r792-r794 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  792: { wy_the_spires: [
    [" The area has a handful of quality moderates and several harder lines at the top of the range.", ""],
    ["Summer is too hot, so the climbing season runs from late fall through early spring.", "Summer is hot, and the main season runs from late fall through early spring."],
    ["and it is exposed to the wind, which makes cold days feel colder.", "and it is exposed to the wind."],
  ] },
  793: {
    ak_black_rapids_bouldering: [
      ["left behind by the Black Rapids glacier, and the rock cleans up well and is generally good quality.", "left behind by the Black Rapids glacier."],
      [" There is room left for new hard lines.", ""],
    ],
    ab_waterton_lakes_national_park: [
      ["Scrambling is the most popular climbing activity here, and the climbs in this area are split", "The climbs in this area are split"],
      ["and can be climbed into early spring, though warm chinook winds can melt it and make it poor quality.", "and lasts into early spring, though warm chinook winds can melt it."],
    ],
    az_castle_rock: [["Both sun and shade can be found here year-round.", "Its north and south faces give shade and sun through the year."]],
  },
  794: {
    az_hog_heaven: [["of the Phoenix areas,", "of the Phoenix area,"]],
    az_slavin_gulch: [["and winter is often good on sunny faces.", "and in winter the sunny faces are climbed."]],
    ar_woods_mountain: [
      ["Strawberry holds nearly all of them and is the best-known zone on the mountain, home to many", "Strawberry holds nearly all of them, with many"],
      ["so climbing there is possible year-round for those who time the shade, overcast skies or wind.", "and it can be climbed year-round."],
    ],
  },
};
const skips = { 794: {
  az_west_kelly_canyon: "No page about the region itself; sources are sub-area pages and the parent.",
  bc_cat: "Second source is a scraped copy of the first.",
} };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { if (!b[id]) throw new Error(`${n}: no ${id}`); delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
