// Tier 20-49 wave 35: r807-r815 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  810: { ut_mexican_mountain_road_area: [
    ["The Wingate walls above the road are known for crack climbing,", "The Wingate walls above the road have a lot of crack climbing,"],
    ["on the west side of Red Canyon, with high-quality rock, a mix of cracks", "on the west side of Red Canyon, with a mix of cracks"],
  ] },
  812: { wy_highway_14a_boulders: [
    ["Rock quality varies from spot to spot, and some of it is excellent.", "Rock quality varies from spot to spot."],
    ["Most spots get plenty of sun.", "Most spots get a lot of sun."],
    ["The area works as a summer stop when climbing elsewhere is too hot, with afternoon thunderstorms", "Summer is the main season, with afternoon thunderstorms"],
  ] },
  813: { wy_highway_16_granite: [
    [" Most climbing along this highway happens in Ten Sleep, so these outcrops are a much smaller affair.", ""],
    ["has easy trad lines that have no fixed anchors, so climbers bring their own protection.", "has easy trad lines with no fixed anchors."],
  ] },
  814: {
    ab_lost_boys: [["and plenty of large holds.", "and many large holds."]],
    az_cataract_boulders: [
      ["and the rock quality is very solid overall.", "and the rock is solid."],
      ["and it stays surprisingly cool even in early summer.", "and it stays cool even in early summer."],
    ],
    az_miners_needle: [
      ["with almost no shade and no reliable water.", "with almost no shade."],
      ["November to mid-April is the comfortable window,", "November to mid-April is the main season,"],
    ],
  },
  815: { az_sabino_canyon: [["The routes can be adventurous, and loose rock is common, though some lines are of high quality.", "Loose rock is common."]] },
};
const skips = {
  807: { oh_dam_area_the: "No page about the region itself; sources are the parent and one sub-area page." },
  808: {
    pa_north_mountain: "Second source is the parent Haycock Mountain page only.",
    pa_smiley_area: "Second source is the parent park page only.",
  },
  809: {
    sd_delicacy_wall_bouldering: "Second source is the parent Delicacy Wall page only.",
    tn_east_parking_bouldering: "Second source is about the parent Dogwood area only.",
  },
  811: {
    wa_big_butte: "No page about the region itself; sources are the parent and one sub-area page.",
    wa_north_central_olympics: "No page about the region itself; sources are park-wide and single-peak pages.",
  },
  813: { ak_fairangel_gap_and_valley: "No page about the region itself; both sources are single sub-area pages." },
  814: { ak_tee_harbor: "Second source is a personal blog." },
  815: {
    bc_cat_walls: "Second source is a personal blog.",
    bc_fern_gully: "Second source is the parent Doctors' Group page only.",
  },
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
