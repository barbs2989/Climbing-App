// Tier 20-49 wave 30: r771-r773, r783-r791 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  771: {
    wa_sunset_slabs: [["The larger, moderate Sunset Slab and Mountaineer's Wall are easy to reach and popular with beginners, while several", "The larger Sunset Slab and Mountaineer's Wall hold moderate routes, while several"]],
    al_middle_the: [
      ["and the park is known for slopers and difficult top-outs and mantles.", "and the park's problems often have slopers and hard top-outs and mantles."],
      ["Bouldering is possible all year, though conditions are best from early fall to late spring.", "Bouldering is possible all year, and the main season runs from early fall to late spring."],
    ],
  },
  772: {
    ab_cascade_mountain: [["Cascadia is a small, secluded sport area with moderate lines on good quality rock,", "Cascadia is a small sport area with moderate lines,"]],
    az_druid_the: [["and it is a good area for most of the year.", "and it can be climbed most of the year."]],
    az_nursery_the_2: [["with plenty of bulge climbing,", "with a lot of bulge climbing,"]],
  },
  773: { az_oak_creek_spire_area: [["and the grades are demanding: they run from 5.9 to 5.12,", "and the grades run from 5.9 to 5.12,"]] },
  783: { nb_kingston_crag: [["The rock is rhyolite and basalt of generally good quality, although some loose stone and pebbles are present.", "The rock is rhyolite and basalt, with some loose stone and pebbles."]] },
  784: { nh_newbury_cut_the: [["The holds were blasted out with black powder, so the climbing feels unusual and rewards body tension.", "The holds were blasted out with black powder."]] },
  785: {
    nm_sunny_side: [
      ["with long overhanging lines and a good warm-up.", "with long overhanging lines."],
      [" Cool days suit the full-sun hours.", ""],
    ],
    ny_spanky_s_area: [
      ["Birch Wall is the most dramatic cliff here, built around", "Birch Wall is built around"],
      [" Shade is on hand for hot, humid days.", ""],
    ],
  },
  786: { or_hunchback_boulders: [
    ["is where the crimpy, powerful pulling is found.", "has crimpy, powerful problems."],
    ["The boulders stay in good shade through the morning, which makes the area a summer choice on days when sunnier bouldering gets too hot.", "The boulders are shaded through the morning, so the area is climbed in summer."],
  ] },
  787: { or_vv_staender_ridge: [["Spring and fall are the comfortable seasons;", "Spring and fall are the main seasons;"]] },
  791: { wa_hamilton_boulders: [
    ["and the rock is featured and of good quality.", "and the rock is featured."],
    ["spring and fall are pleasant,", "spring and fall are the main seasons,"],
  ] },
};
const skips = {
  771: { wy_titcomb_basin_area: "Second source is a travel and tourism site." },
  788: { ut_south_side_boulders: "Second source is the parent Dry Creek page only." },
};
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
