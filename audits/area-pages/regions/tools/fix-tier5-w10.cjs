// Tier 5-9 wave 10: precheck hits (r1247, r1256, r1266, r1275) and r1279-r1293 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  _1247_applied_first_run: { or_leslie_gulch: [["Leslie Gulch is a canyon in Malheur County in southeast Oregon,", "Leslie Gulch, in southeast Oregon's Malheur County, is a canyon"]] },
  _1256_applied_first_run: { va_duck_run_boulders: [["and it sits above and around the corner from Duck Butt Boulder.", "and it sits above Duck Butt Boulder, just round a corner from it."]] },
  _1266_applied_first_run: {
    ca_carrizo_overlook_boulders: [["is a low, slightly overhanging boulder with solid crimps and rails.", "is a low boulder, a little overhung, with good crimps and rails."]],
    ca_castle_rock_slab: [["a mix of crack and face routes from 5.7 to 5.12a.", "with cracks and face climbs graded 5.7 to 5.12a."]],
  },
  _1275_applied_first_run: { ca_upper_bear_river_reservoir: [["The dome faces southeast and gets sun all day,", "Facing southeast, the dome is in sun from morning to evening,"]] },
  _1279_applied_first_run: {
    co_spring_creek_cragging: [["in a side canyon about a quarter of an hour's drive from Montrose, passed on the way down toward the Spring Creek boulders.", "in a side canyon near Montrose, close to the Spring Creek boulders."]],
    co_sundowners: [[", reached from the town of Dolores by way of the Dolores-Norwood Road.", " near the town of Dolores."], [" The walk in takes 15 to 20 minutes through ponderosa forest and scrub oak, without much of a trail to follow.", " The blocks sit in ponderosa forest and scrub oak."]],
  },
  _1280_applied_first_run: {
    co_tarryall: [[", about an hour's hike up the Beaver Dam Creek drainage", " in the Beaver Dam Creek drainage"], [", with two-pitch lines and an approach of about an hour and a half that ends in bushwhacking.", ", with two-pitch lines."], ["Fall and warm winter days are the best times, crowds are rare, and the country is dry.", "Fall and warm winter days are the main seasons, and the country is dry."]],
  },
  _1281_applied_first_run: {
    ct_east_of_naugatuck_river: [["is the part of Mattatuck State Forest bouldering found in Thomaston,", "is the part of the Mattatuck bouldering found in Thomaston,"]],
  },
  _1285_applied_first_run: {
    me_cirque_on_little_bigelow_mountain_the: [[" Lead climbers are better served here than first-time top-ropers, and there is", " There is"]],
  },
  1286: {
    ma_assonet_ledge_the: [["in the state forest at Freetown,", "at Freetown,"], [" Getting in means roughly a mile of dirt road.", ""]],
    ma_beebe_woods: [[" These are not problems worth a long trip, but they make a pleasant stop for anyone already nearby.", ""], ["Half Smile Boulder is reached by the other branch of the trail where it forks at a bench.", "Half Smile Boulder sits off the other branch of the trail."]],
    ma_halfway_to_hell_boulders: [[" Mountain bike paths through the woods form part of the walk in.", ""]],
    ma_hemlock_knoll: [["block a brief walk in from the entrance to the knoll,", "block,"]],
    ma_manchester_essex_land_trust: [["Around Colburn Road, old carriage tracks make the walking easy before smaller paths branch off to the individual blocks.", "Old carriage tracks wind through the woods around Colburn Road."]],
  },
  1287: {
    ma_poles_hill_sunset_hill: [[" Homes border some of the boulders and cliffs, so climbers need to stay discreet.", ""]],
    ma_stony_brook_reservation: [["is a bouldering area with well-kept trails that suits a day out for climbers who live nearby.", "is a bouldering area with well-kept trails."]],
  },
  1292: {
    ny_b_climbs_near_lake_placid: [[" Reaching it means crossing the Ausable River, which is much easier once the water is solidly frozen; a crossing on thin or partial ice is risky.", ""], [" draws big winter crowds, and the difficulty of getting to it changes with whoever has broken trail that season.", " draws big winter crowds."]],
  },
  1293: {
    ny_j_cranberry_lake: [[", so many cliffs take a long paddle or hike, and parties there are generally on their own and need to be self-sufficient.", ", and many cliffs lie far from any road."], [", reached by a long but easy approach of about 5 miles on flat ground from the trailhead near Wanakena", ""]],
    ny_laboratory_the: [["The approach is long and complicated, and the cliffs see few visitors.", "The cliffs see few visitors."]],
  },
};
const skips = {
  1291: { nh_the_flume_franconia_notch: "reviewer: a paid gorge attraction, and its two main pages are one text (not independent)" },
  1294: { ns_dover_island: "reviewer: the second and third sources are magazine news pieces about a festival" },
  1296: { on_orient_bay: "reviewer: both sources are magazine articles from one publisher" },
};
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
