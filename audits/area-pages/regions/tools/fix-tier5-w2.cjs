// Tier 5-9 wave 2: r1225-r1227 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1225: {
    ca_lower_east_side_3: [[" Delancey Rock is about five minutes on foot east of Lost Orbit Rock, across a seasonal stream.", ""]],
    ca_marvel_at_the_view_area: [[" Climbers get there by gaining the eastern ridge and following it south.", ""]],
    ca_middle_area: [[" It takes only five to eight minutes up the trail beyond the riverbed, so it suits a short session.", ""]],
  },
  1226: {
    ca_north_dome_boulder_field: [["It is a roadside spot: from Zumwalt Meadows, climbers cross the highway to its north side and walk east, finding the boulders beside the trail or just above it to the north.", "It is a roadside spot."], [" A toprope anchor there uses a large boulder on top, with a few small cracks that take small nuts.", ""]],
    ca_north_goldenrod_area: [[" To find it, look east of the main Goldenrod sector, just short of the bigger cliffs at the north end; it repays the effort of tracking it down.", " It sits east of the main Goldenrod sector, just short of the bigger cliffs at the north end."]],
    ca_owl_the: [[" It comes into view first on the approach, but reaching its base means looping round the east side past several large boulders and hiking back up. The west face is the easier of the two to get to, immediately to the right on entering the valley. Descents go north.", " The west face sits immediately to the right on entering the valley."]],
    ca_pixar_wall_area: [[" It lies a few hundred yards off the dirt road, with a short scramble over boulders to get up to it.", ""], [" reached by a short approach", ""]],
  },
  1227: {
    ca_playground_boulders: [["right on the coast in Salt Point State Park, north of Jenner.", "right on the coast at Salt Point, north of Jenner."], ["Across the park, the sandstone", "Across Salt Point, the sandstone"]],
    ca_pluto_dome: [["Pluto Slab sits low on the right side, and climbing one of its lines is the best way to reach the right-hand routes on Main Dome.", "Pluto Slab sits low on the right side, below the right-hand routes on Main Dome."]],
    ca_road_side_circuit: [[", and a faint path branching left leads to it", ""], [", with the former possibly the closest of all to where the walk begins", ""]],
  },
};
const skips = {};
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
