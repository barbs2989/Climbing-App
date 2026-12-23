// Tier 10-19 wave 45: r1137-r1142 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1137: {
    ca_camp_72: [[", reached from Highway 168", ""], ["The boulders stand among trees beyond the Balsam sno-park at roughly 6,700 feet, with a short, steep walk in.", "The boulders stand among trees at roughly 6,700 feet."], [" Some lines see little traffic, so a brush helps with cleaning holds.", " Some lines see little traffic."]],
    ca_cloud_ripper_towers: [[" The approach follows the trail toward Hinterland Buttress.", ""]],
  },
  1138: {
    ca_cormorant_rock_and_awkward_turtle: [["These two beach boulders belong to Dry Lagoon, a small bouldering spot roughly 20 minutes' drive north of Arcata.", "Cormorant Rock and Awkward Turtle are two beach boulders at Dry Lagoon, a small bouldering spot north of Arcata."], [" Easy fifth-class scrambling on its north and east sides is the way down.", ""]],
    ca_coyote_ridge: [[", reached by a walk of about 10 to 15 minutes", ""]],
    ca_dimmsdale_dimmaboulders: [[" It is barely a walk from the pavement.", ""], [" The road side of the boulder is the walk off.", ""]],
  },
  1139: {
    ca_el_dorado_ranch_park: [[" The walk to the boulder takes around 15 to 20 minutes.", ""]],
    ca_escape_rock: [[" and can be reached by scrambling east from Bed Rock", ""], [" Getting to that side means walking past the north end of Barker Dam and around Oasis Rock, about 20 minutes with some scrambling.", ""]],
    ca_flagpole_east_side: [[" The walk to the lower tier is about 1.1 miles from the Echo Lake PCT trailhead with around 340 feet of gain.", ""]],
    ca_flower_towers: [[" The hike in takes 45 minutes to an hour.", ""], ["Rose Tower is the first one reached on the walk. Jasmine Tower stands about 50 feet beyond it,", "Rose Tower is the lower of the two. Jasmine Tower stands about 50 feet beyond it,"]],
  },
  1140: {
    ca_grimsel_north: [["can still break, so belayers and onlookers need to stay well clear of the fall line of loose stone.", "can still break."], [" The walk in crosses Rush Creek, either on a log bridge or by wading when the water is low.", ""]],
    ca_ladybug_canyon: [[" The approach follows the creek up the canyon.", ""]],
    ca_lake_arrowhead_pinnacles_east: [[" and reached along Highway 173", ""], ["The walks in are short and not complicated, but the place sees few visitors, so expect some bushwhacking and route finding.", "The place sees few visitors."]],
  },
  1141: {
    ca_luna_boulders: [[", and walks from the boulders where you leave the car usually take five minutes or less", ""], [", a short hike up,", ","]],
    ca_maidu_rocks: [[", reached by backroads beyond Antelope Lake and a short walk on an old road", ""], [", sunny all day and easy to rig with a top rope", ", sunny all day"]],
  },
  1142: {
    ca_oz_rock: [[" Top ropes can be rigged by walking around behind the formation, though some anchors sit right on the lip and take care to reach.", ""]],
    ca_sawtooth_ridge: [[" The walk in drops to a seasonal creek and then follows cairns up to the rock.", ""]],
  },
};
const skips = {
  1139: { ca_east_bay_area: "Only thin sub-area pages; no page about the region itself.", ca_fort_ross: "Second source is an aggregator." },
  1140: { ca_juniper_flats: "Access crosses private property with no-trespassing signs; unclear." },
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
