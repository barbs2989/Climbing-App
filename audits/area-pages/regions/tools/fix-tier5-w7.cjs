// Tier 5-9 wave 7: r1264-r1269, r1277-r1278 review cuts (mostly approach directions). Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  _1264_applied_on_first_run: {
    ak_diamond_south: [[" Getting in means rock-hopping over the creek, with the boulders lying downstream of the crossing.", ""], [", reached by heading left and downhill on the trail after the creek", ""]],
    ak_gulkana_and_college_glacier: [[": walk to the end of the road, cross the suspension bridge and continue on the trail for roughly ten minutes, watching up and to the right.", "."], [" For that side, stay off the bridge and follow the trail west beside the creek.", ""]],
    ak_mile_high_wall: [["sits left of the gully used to reach those walls", "sits left of a gully"], [" You can come in from Reed Valley or drop down from the north edge of the Snowbird Glacier.", ""]],
    ar_king_s_river_overlook: [[", reached on foot in about 10 to 15 minutes by dropping through a break in the upper band", ""], [", a minute to climber's left once you are at the base", ""], ["Euro Wall, in the other direction, has", "Euro Wall has"]],
  },
  1265: {
    bc_illusion_peaks_group: [[" and the approach involves fourth-class ground", ""], [" Parties come in from Nesakwatch Creek, using the Rexford trail or bushwhacking straight uphill, or from Centre Creek, by way of old roads overgrown with alder or a steep line through old forest and bluffs.", ""]],
    ca_ant_trail_loop: [[" A faint path climbs from the trail to the formations, and the walk in takes 15 to 30 minutes depending on which one you want.", ""]],
  },
  1266: {
    ca_blackcap_basin_area: [["Approaches are very long and solitude is the norm. Blackcap Basin itself is usually reached from the Maxson Trailhead at Courtright Reservoir, upward of 20 miles by trail, or from the Rancheria Trailhead at Wishon Reservoir with hard cross-country travel.", "Approaches are very long."]],
    ca_breakfast_crags: [["Directly south, a loose, sandy gully leads to a large formation and bolted lines on north-facing rock that is generally good.", "Directly south, a large formation has bolted lines on north-facing rock that is generally good."]],
    ca_carrizo_overlook_boulders: [["graded VB to V0.", "graded V0 and below."], [" close to where you arrive and some room", " and some room"], ["A trail drops from the overlook to the Veggie Boulder, a highly featured block", "The Veggie Boulder, below the overlook, is a highly featured block"], ["Short Stuff lies a little way east along the trail and then off to the right: a low,", "Short Stuff, a little way east, is a low,"]],
    ca_castle_rock_slab: [[", and it is about a five-minute walk northwest from Castle Rock.", ", northwest of Castle Rock."]],
  },
  1267: {
    ca_ceremonial_rock: [["in Sue-meg State Park, the former Patrick's Point,", "at Sue-meg, formerly Patrick's Point,"], [" A stairway climbs to the summit, which gives access to the south face and makes setting ropes or walking off simple. The west face is approached from the main trail, while a short spur leads to the north side.", " A stairway climbs to the summit, which makes setting ropes or walking off simple."]],
    ca_chezem_cliffs: [[", reached from Highway 299 where it meets the upper end of Chezem Road.", ", near Highway 299."], [" The walk in takes only a few minutes, dropping downhill and working around the east side of the formation.", ""], [" A short scramble to the top allows ropes to be set for top-roping.", ""]],
    ca_contact_mine_road_area_aka_brittny_s_area: [["in Joshua Tree National Park,", "in Joshua Tree,"], [" Getting there means a hike of about a quarter hour southwest up a broad sandy wash; the rocks come into view up to the right, on the north side, where the wash begins to curve that way. Reaching Manny Rock involves a final climb north up a talus slope.", ""]],
  },
  1268: {
    ca_f_indian_canyon: [["Lehamite Falls is a more secluded outing, roughly an hour up the canyon past a large boulder field, with bolted ladders and a cable handrail along the way.", "Lehamite Falls is a more secluded crag higher up the canyon."], [" can give morning shade in midsummer to those who start early.", " can give morning shade in midsummer."]],
  },
  1269: {
    ca_high_top_crags: [[" To reach it, continue north along the base of the formations from High Top Crags, then turn northwest up a slope into a meadow-like opening.", ""], [" The approach to High Top Crags ends in a brief, steep scramble up loose rock and dirt beyond Lummox Rock.", ""]],
    ca_jam_or_slam_rock: [["in the Hidden Valley part of Joshua Tree National Park,", "in the Hidden Valley part of Joshua Tree,"], [" The walk in from the road takes just a few minutes, finishing with easy scrambling near the base.", ""]],
    ca_jasper_trail_boulders: [["lie in Anza-Borrego Desert State Park,", "lie in the Anza-Borrego desert,"], ["It is a quiet, lonely spot with few established trails, many problems have seen little traffic, and plenty of rock still waits to be explored, so expect an adventurous feel and some holds that need cleaning.", "There are few established trails, many problems have seen little traffic, plenty of rock still waits to be explored, and some holds need cleaning."], ["Fall through spring is the best time.", "Fall through spring is the main season."]],
  },
  1277: {
    co_east_side_of_monitor_rock: [[", and reaching it takes around ten minutes on foot", ""]],
  },
  1278: {
    co_marmot_rocks: [["in Black Canyon of the Gunnison National Park, just off the South Rim road near the Painted Wall Overlook.", "on the South Rim of the Black Canyon of the Gunnison, near the Painted Wall Overlook."], [" The walk in takes less than five minutes.", ""]],
  },
};
const skips = {};
for (const n of new Set([...Object.keys(fixes).filter(k => !k.startsWith("_")), ...Object.keys(skips)])) {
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
