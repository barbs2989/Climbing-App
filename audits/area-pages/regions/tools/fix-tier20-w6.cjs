// Tier 20-49 wave 6: r525-r527, r537-r539 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  525: {
    ut_tee_pee_area: [
      ["among the prominent blocks, and this part of the valley sees somewhat fewer people than the Sentinal, Duality and Pack Rat boulders.", "among the prominent blocks."],
      ["Moe's Valley as a whole is sandstone, and it is a premier winter bouldering destination thanks to its warm desert stone.", "Moe's Valley as a whole is sandstone and is climbed mostly in winter."],
    ],
  },
  526: {
    wa_booka_boulders: [
      ["The boulders are large, high-quality chunks of granite scattered through open second-growth forest,", "The boulders are large blocks of granite in open second-growth forest,"],
      ["and a solid group of V5 to V7 problems above them.", "and many V5 to V7 problems above them."],
    ],
    wa_icicle_buttress_and_bob_s_wall: [["that faces south, with a distinctly alpine feel, and it offers moderately angled slabs and cracks.", "that faces south, with moderately angled slabs and cracks."]],
    wa_sword_underwear_rock_the: [
      ["with the easier grades well represented: V0 is the most common", "with many easier problems: V0 is the most common"],
      ["Underwear Rock is shaded, has flat landings and is a popular spot for climbers newer to bouldering.", "Underwear Rock is shaded and has flat landings."],
    ],
  },
  527: {
    wv_moby_area: [["It packs a dense set of classic problems across nearly every grade, from V0 up to V9,", "Its problems cover nearly every grade, from V0 up to V9,"]],
    wy_deep_lake_area: [["Many of the classics here are multi-pitch.", "Many routes here are multi-pitch."]],
  },
  537: {
    ri_de_coppet_estate_the: [["granite with plenty of features,", "granite with many features,"]],
    ut_hanksville_area: [["in south-central Utah, a remote region where the climbing is scattered thinly.", "in south-central Utah, where the climbing is scattered thinly."]],
    ut_tank_canyon: [["on edges rather than the pockets American Fork is known for,", "on edges rather than pockets,"]],
  },
  538: {
    va_cliff_mountain_boulders: [
      ["on shorter blocks where the rock quality is great.", "on shorter blocks of good rock."],
      ["built around the huge Turkey Boulder, the most defining boulder at Cliff Mountain, which is visible from the road. Both areas are still being developed, with more problems and detail yet to come.", "built around the huge Turkey Boulder, which is visible from the road. Both areas are still being developed."],
    ],
    wa_cave_the: [["Middle Wall is the highlight, a face around 100 feet tall", "Middle Wall is a face around 100 feet tall"]],
  },
  539: {
    ak_archangel_valley_bouldering_diamond_fairangel_monolith_: [["The valley is relatively untouched, and nearly all the problems are in Archangel Bouldering,", "Nearly all the problems are in Archangel Bouldering,"]],
    az_rough_rider_zone: [["a remote high-desert sport area", "a high-desert sport area"]],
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
