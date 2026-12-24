// Tier 10-19 wave 65: r1209-r1214 + Curtis reword review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1209: {
    ut_gauntlet_gully: [[" A faint path leaves the trail near the weather station and leads into the talus.", ""]],
    ut_heathens_hideout_the_new_boulders: [["Highway 31 follows the water up the canyon, where the boulders are sandstone", "The canyon's boulders are sandstone"], ["expect to brush and clean holds, since many lines", "many lines"]],
    ut_land_that_time_forgot_the: [[", about a 15 minute walk from the Petroglyph area if you are not driving", ""], [" Heavy rain can turn its dirt roads to mud, and deep snow occasionally cuts them off.", ""]],
    ut_lower_narrows: [["These are the first Narrows crags you meet coming up the canyon, about a mile short of the busier walls above, and they have", "These are the lowest of the Narrows crags, below the busier walls, and they have"], ["works as the gentler warm-up wall before moving on to the harder lines at the Lower Narrows crag", "is the gentler wall, below the harder lines of the Lower Narrows crag"]],
    ut_moore_cutoff_road: [[", and the dirt tracks out to them are not well signed", ""]],
  },
  1210: {
    ut_mytoge_mtn_road: [[", and sharp enough that tape is worth packing", ", and sharp"]],
    ut_red_corners_the: [[", so start early when it is hot", ""], [" The walk in takes about 25 to 35 minutes and finishes near a talus field.", ""]],
    ut_right_side_sunny: [[" You meet it on your right hand as you walk into the canyon.", ""], [" The approach leaves the road, crosses the railroad tracks and follows a trail into the canyon.", ""]],
    ut_sand_flats: [[" From town, Sand Flats Road leads past the bike trail toward the towers; it gets steep and rough, and four wheel drive helps.", ""], [", a short easy summit with a long approach", ", a short easy summit"], [" There are no trails to these, so follow washes and slickrock and stay off the cryptobiotic soil.", ""]],
  },
  1211: {
    ut_slate_canyon: [[" Climbers walk in from Slate Canyon Park up the main trail.", ""], ["just off the north side of that trail, about a mile up", "just off the north side of the main trail"], [" past a red gate", ""], ["Expect plenty of uphill hiking for a modest amount of climbing, and see few other people. The walk is a slog on hot summer afternoons.", "It sees few other people."]],
    ut_topus_mountain: [[", reached from Delta by way of Highway 50 and dirt roads", ""]],
    va_5_hidden_hilltop: [["reached along a ridge", "on a ridge"], [" The walk in takes about 35 to 40 minutes, leaving the main trail on a faint path after the third creek crossing.", ""]],
    va_appalachian_barbed_wire_boulders: [[", about 45 minutes from Charlottesville", ""], [" The park's trails are steep and strenuous, and heavy foliage can make the way up to these boulders tricky.", ""]],
    va_arrow_boulder_area: [[" Getting there means a steady uphill walk of about 3.5 miles with your gear, roughly an hour and a half.", ""]],
  },
  1212: {
    va_north_river_gorge: [[" suited to newer climbers", ""], [" No bolts are needed: bring a length of static rope, around 50 feet, and a few slings to build anchors. A short, steep trail leads to the wall.", ""]],
    va_osborne_east: [[", and no trail leads to it", ""], ["; bring skin protection", ""]],
    va_turkey_area: [[" Bring every pad you have for the big block.", ""], ["the approaches are very short and most", "most"], [", so carry a brush", ""]],
  },
  1213: {
    wa_fantasia_boulders: [[", yet the walk in takes only about a minute", ""]],
    wa_fuzz_wall: [["is the easy one to reach, a very short walk up a trail from the road, and it serves", "serves"]],
  },
  1217: { wy_curtis_gulch_and_la_bonte_canyon: [["on the north side of upper La Bonte Canyon", "on the northern wall of the upper canyon"]] },
  1214: {
    wa_grand_central_tower: [[" A trail climbing to the left soon after the park gate leads toward the tower.", ""]],
    wa_lonely_planet_aka_no_name: [["reached from the Mount Persis approach road shortly before Index", "shortly before Index"], [", so expect pumpy climbing", ", and the climbing is pumpy"], [" A short walk on an old road and a level trail leads to Main Wall.", ""]],
    wa_quartz_camp: [["Short side paths from the valley trail lead to them, and the", "The"], [", so carry a brush,", ","]],
  },
};
const skips = {
  1210: { ut_notch_lake: "Text is mostly directions; thin pages." },
  1212: { va_new_beginnings_area: "Source coordinates disagree with ours; identity unclear." },
  1214: { wa_granite_hills: "Private property; climbers must ask before visiting." },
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
