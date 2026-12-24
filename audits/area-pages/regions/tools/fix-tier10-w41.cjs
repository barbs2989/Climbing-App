// Tier 10-19 wave 41: r1116-r1133 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1116: {
    mt_red_lodge_creek: [["It stands right beside the gate that the trail from the Red Lodge Creek trailhead leads to, and its limestone", "Its limestone"], [", about 100 meters past the gate", ""]],
    nv_angel_lake: [[" Reaching it means either a brushy path above the north shore or a longer hike around the south and west sides of the lake that avoids the bushwhacking.", ""], ["is about five minutes on foot and has", "has"]],
    nv_big_ass_rocks_knob_hill_bouldering: [["This is a bouldering zone within Knob Hill", "Big Ass Rocks is a bouldering zone within Knob Hill"], [", and the approaches to them vary", ""]],
  },
  1117: {
    nv_campsite_canyon: [["is the easiest part of southern Nevada's Mormon Mountains to reach, at the dead end of a dirt road.", "is the most accessible part of southern Nevada's Mormon Mountains."], ["It is a very large cliff a few steps from the road end, with some sections right there and others a hike farther up the canyon.", "It is a very large cliff."]],
    nv_pier_42: [[" The approach starts from either the South Oak Creek or First Creek trailhead.", ""], [" and is the first part you reach, with a short, easy scramble up to a ledge below most routes", ""], [", up a blocky scramble", ""], ["little traveled, so expect loose and crumbly rock", "little traveled, with loose and crumbly rock"], [" Rappel anchors were webbing slung around blocks and deserve a close check.", ""]],
    nh_2_dumplingtown_hill_north: [[" A loop trail along the foot of Main Cliff reaches most of it.", ""], [", and trees make convenient toprope anchors", ""]],
    nh_lower_falls_area: [[", and you reach them by walking downstream on the Lower Falls Trail, near Beede Falls", ", near Beede Falls"]],
  },
  1118: {
    nh_monsters_trailside_crag: [[", about 10 to 15 minutes in by the Short Cut Trail", ""]],
    nh_right_side: [["reached from the main parking lot and lying to the right of the trail there", "beside the main parking lot"], [", approached by taking the path up to that wall and bearing left where it turns right", ""]],
  },
  1132: {
    wa_jungle_gym: [[", and the walk to them takes a minute or less", ""], [", so a dry spell in summer is the time to go", ", and it is best in a summer dry spell"]],
    wa_monte_cristo_group: [[", reached from the Mountain Loop Highway side,", ","]],
    wv_casey_jones: [["roughly ten minutes by car from Fayetteville", "near Fayetteville"], ["A walk of about five minutes reaches the boulder field, which is small and easy to get around, so a lot of good problems fit into a short session.", "The boulder field is small and easy to get around."], [" The rock is ready anywhere from a few hours to a day after rain.", ""]],
  },
  1133: {
    wy_avalanche_canyon: [["No maintained trail runs up it, so getting in means a faint path and cross-country travel past Shoshoko Falls to Lake Taminah, a walk of several hours from Taggart Lake.", "No maintained trail runs up it, and Shoshoko Falls and Lake Taminah lie along its length."], [" Most climbs are approached from Lake Taminah or beyond.", ""]],
    wy_dinwoody_glacier_area: [["The common approach follows the Glacier Trail for more than 20 miles.", "It is very remote."]],
  },
};
const skips = {
  1116: { mt_town_boulders: "Sources are local magazine and news pages." },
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
