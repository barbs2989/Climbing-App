// Tier 5-9 wave 1: r1222-r1224, r1231-r1236, r1240-r1242 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1222: {
    ca_crescent_city_area: [["Grades are mainly VB and V0 on the boulders", "Grades are mainly V0 and easier on the boulders"], [" Getting to them can mean wading a shallow stretch of the river.", ""]],
    ca_darwin_dome: [["is a formation in the Galapagos group, in the Queen Valley part of Joshua Tree National Park, reached from Geology Tour Road.", "is a formation in the Galapagos group in Queen Valley."], [", and you scramble up to reach its base", ""]],
  },
  1223: {
    ca_dotons_point: [[" How you reach them changes over the year with the level of the lake.", ""]],
    ca_eagle_peak_area: [[", and you meet them first on the way in", ""], [" The walk follows the trail toward Aquarian Falls, then crosses Peters Creek and climbs a steep hillside.", ""]],
    ca_emigrant_wilderness: [[", along with single-pitch trad lines, and the way in is a hike of a couple of miles on a backpacking trail from Crabtree Trailhead.", ", along with single-pitch trad lines."]],
    ca_f_campsite_7: [[" holds the most climbs and sees the most visitors of the group.", " holds the most climbs."], [" Expect about twenty minutes of easy walking to reach it.", ""]],
  },
  1231: {
    co_bear_lake_and_bear_s_den: [["sit in Rocky Mountain National Park, where Bear Lake Road ends, more than 9,000 feet up.", "sit more than 9,000 feet up, at the end of Bear Lake Road."]],
    co_disappointment_valley_bouldering: [[", reached by way of Colorado Highway 141 near Slick Rock.", " near Slick Rock."], [" The dirt roads here turn to slick mud when wet.", ""]],
  },
  1232: {
    co_finback_crags: [[" Reaching them means a walk of roughly two miles that finishes steeply, with loose boulderfields to steer around.", ""]],
    co_gash_the: [[" It is very steep, covered in angular, three-dimensional holds, and climbs a lot like the routes at Rifle.", " It is very steep and covered in angular, three-dimensional holds."]],
  },
  1233: {
    co_horse_gulch_open_space: [[" Leading on the entrance cliffs takes a bold head and does not suit inexperienced climbers.", " Leading on the entrance cliffs is bold."], [" Horse Gulch is the sector that holds the climbs.", ""]],
    co_lower_7_mile_boulders: [["and tucked right under the road, about a minute down a clear trail.", "and sit just below the road."]],
    co_mary_s_lake: [[" Simple anchors make it handy for a session after work or an outing with young children, and guides use it too.", " Simple anchors make it quick to set up."], [" Top ropes can be rigged by scrambling up the east side.", ""]],
  },
  1234: {
    co_stultz_gulch: [[" Reaching that wall takes about ten to fifteen minutes on foot, with cairns leading down toward the creek.", ""]],
    co_terra_tower_buttress: [["is a desert crag in Colorado National Monument, in Mesa County in western Colorado.", "is a desert crag in Mesa County in western Colorado."], [" The walk in follows the Liberty Cap and Monument trails.", ""]],
  },
  1236: {
    id_north_side: [[", and a climbers' trail leads over the base of a rock fin and around a buttress to reach it", ""]],
    id_owl_rock: [[" A full rack and a 60 m rope are needed there.", ""]],
  },
  1241: {
    nb_parlee_brook: [[", and getting to the ice is fairly easy", ""], [" The amphitheater also draws heavy foot traffic, at times around 200 hikers a day on weekends, so falling ice is a real hazard to people below.", " Many hikers pass below the amphitheater, so falling ice is a real hazard to people under it."]],
    nh_iron_mountain: [[" Plan on about 1 to 1.5 hours of walking, followed by a rappel or a bushwhack to reach the bottom of the cliff.", ""]],
  },
  1242: {
    nj_upper_solitude: [[", forming the higher part of Solitude", ""]],
  },
};
const skips = {
  1235: { fl_the_vortex: "reviewer: an old quarry with no page saying climbing is allowed, and a forum hint about trespass" },
  1236: {
    ky_big_wall_crag: "reviewer: Clifty Hollow is private land climbed by the owners' leave (tier 10 private-land rule)",
    ky_graffiti_cave: "reviewer: Clifty Hollow is private land climbed by the owners' leave (tier 10 private-land rule)",
  },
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
