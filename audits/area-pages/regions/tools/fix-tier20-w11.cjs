// Tier 20-49 wave 11: r594-r599 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  594: {
    ny_roadside_nine: [["with plenty in the V1 to V4 range.", "with many in the V1 to V4 range."]],
    pa_boxcar_rocks_chinese_wall: [["Late spring and early summer are the best climbing months.", "Late spring and early summer are the main season."]],
  },
  595: {
    ut_asbury_park: [
      ["with 5.11 and 5.12 the most common, so it suits climbers already working in the harder grades.", "with 5.11 and 5.12 the most common."],
      ["Plenty of projects are still open.", "Some projects are still open."],
    ],
    ut_overlook_the: [["Routes at The Starting Block face east and west, so sun or shade can be chosen.", "Routes at The Starting Block face east and west."]],
    ut_redmond_rocks: [["with a good number of top-rope lines as well.", "with many top-rope lines as well."]],
    va_luminary_area: [["Luminary Boulder, a big and bold block,", "Luminary Boulder, a big block,"]],
  },
  596: {
    va_roadside_boulders_2: [["The rock is friendly sandstone, with slopey holds and tough top-outs, and the site suits cool-weather trips.", "The rock is sandstone, with slopey holds and tough top-outs."]],
    va_sunset_walls: [
      ["with a good share of sport routes", "with many sport routes"],
      ["and a fair number at 5.8.", "and many at 5.8."],
    ],
  },
  597: {
    wy_rock_springs: [
      ["Trad makes up the largest share of our climbs,", "Trad makes up the largest share of the climbs,"],
      ["and the Red Desert offers basalt splitter cracks.", "and the Red Desert has basalt splitter cracks."],
    ],
  },
  598: {
    az_lower_devil_s_east_lde: [["whose east face is often shaded and whose rock quality stands out within the area.", "whose east face is often shaded."]],
    bc_buntzen_lake_boulders: [
      ["and is home to the largest boulder in the area, which has some strong lines.", "and has the largest boulder in the area."],
      ["stands about 25 feet and has excellent face holds.", "stands about 25 feet and has good face holds."],
    ],
    bc_golden: [
      ["and is known mostly for winter waterfall ice.", "and is mainly a winter waterfall ice area."],
      ["Ice makes up nearly all of our climbs,", "Ice makes up nearly all of the climbs,"],
      ["the ice on its north side gets more sun, avalanche hazard is lower than at many Rockies areas, and the climbs are day trips from town.", "the ice on its north side gets more sun, and the climbs are day trips from town."],
      ["Icefall Brook is a remote cirque of large waterfalls,", "Icefall Brook is a cirque of large waterfalls,"],
    ],
  },
  599: {
    ca_bald_rock: [
      ["around Big Bald Rock, and local climbers from Chico use it year round.", "around Big Bald Rock, and it is climbed year round."],
      ["with old-school, bold trad lines,", "with older trad lines,"],
    ],
    ca_big_hunk: [["gets almost no sun from early November on, so it suits warm weather.", "gets almost no sun from early November on."]],
    ca_casa_diablo_mountain: [
      ["It is a mild-weather spot with a fair number of easy and moderate climbs, and development is still going on.", "It has many easy and moderate climbs, and development is still going on."],
      ["a sport buttress of good rock with routes on every side and varied aspects for both cold and hot days.", "a sport buttress with routes on every side."],
    ],
    ca_deadman_s_point: [["with rock quality ranging from decent to excellent.", "and rock quality varies."]],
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
