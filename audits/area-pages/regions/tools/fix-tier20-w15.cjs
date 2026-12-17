// Tier 20-49 wave 15: r630-r635 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  630: {
    ca_vent_5: [["It is Marin's densest collection of easy bolted lines in the 5.8 to 5.10 range, and very few of them depend on the tide.", "Very few of the routes depend on the tide."]],
    co_clock_tower_the: [["It gets morning shade, which suits hot days, while the Sport Park around it takes many afternoon sun, and rock quality across the Sport Park is good.", "It gets morning shade, while the Sport Park around it takes a lot of afternoon sun."]],
    co_gore_mountain_range: [["Peak C, in the Eagles Nest Wilderness, has a mix of rock and snow on good rock,", "Peak C has a mix of rock and snow,"]],
  },
  631: {
    co_third_tier: [["is the most remote of Avalon's three tiers in Boulder Canyon, and the one that sees the fewest visitors.", "is the farthest of Avalon's three tiers in Boulder Canyon."]],
    ct_bunny_boulder_area: [["a stretch of coastal lowland forest in Cockaponset State Forest, near Stony Creek", "a stretch of coastal lowland forest near Stony Creek"]],
  },
  633: {
    mt_beartooth_mountains: [["East Rosebud holds the most climbs and is known for its ice and its rock towers.", "East Rosebud holds the most climbs, with ice and rock towers."]],
    nh_2_lost_river_crags_whole_area: [[" The climber's path winds through flat, open forest before it steepens over boulders on the way up to the walls.", ""]],
  },
  634: {
    nm_tres_piedras_bouldering: [[" The area is well regarded for bouldering, and it is not unusual to see as many crash pads as ropes.", " Crash pads are as common here as ropes."]],
    ny_measles_walls: [["so they suit early spring and late autumn,", "so they are climbed in early spring and late autumn,"]],
    nc_lower_wall: [
      ["Of all the sections at Cooks it asks for the longest hike in and the toughest walk out, but it holds some quality routes.", "Of all the sections at Cooks it has the longest hike in and the steepest walk out."],
      ["and its routes are tall and call for many gear.", "and its routes are tall and take a full rack."],
    ],
    nc_trailside_boulderfield: [["Many of the boulders are well featured, with many hard quartzite mixed in.", "Many of the boulders are well featured, and the rock is hard quartzite."]],
  },
};
const skips = { 631: { ia_prairie_wall: "Second source is a news story; only one real page." } };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
