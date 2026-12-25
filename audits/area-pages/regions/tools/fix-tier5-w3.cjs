// Tier 5-9 wave 3: r1219-r1221, r1228-r1230, r1237-r1239 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1219: {
    ar_andromeda: [[", and one of the earlier stops as you head back toward the other Cowell boulders", ""]],
  },
  1220: {
    bc_scafe_hill: [["at the northern end of Thetis Lake Park.", "near the north end of Thetis Lake."], [" holds the most climbs and is a short walk in.", " holds the most climbs."]],
  },
  1221: {
    bc_the_rambles: [[" for a day outing, which makes it very popular.", " for a day outing."], [", and the walk in is fairly short", ""]],
    ca_boy_scout_trail_area: [["in the Indian Cove part of Joshua Tree National Park, reached on foot along the Boy Scout Trail.", "in the Indian Cove part of Joshua Tree, along the Boy Scout Trail."]],
  },
  1228: {
    ca_rollerball_formation: [["Hidden Valley Area of Joshua Tree National Park.", "Hidden Valley Area of Joshua Tree."]],
    ca_sacred_land: [["in central Joshua Tree National Park.", "in central Joshua Tree."]],
  },
  1230: {
    ca_upper_dinosaur_rock: [[" The rock is very sharp, so tape helps on the crack climbs.", " The rock is very sharp."]],
  },
  1237: {
    me_south_bubble: [["in Acadia National Park, Maine.", "in Acadia, Maine."], [" that suit people who are new to placing their own protection", ""], [" From the top, parties scramble up fourth class ground and walk back down by the hiking trail.", ""]],
  },
  1238: {
    ma_pond_meadow_park: [["a multi-use green space of about 320 acres with a 20 acre pond, a dam and hiking trails that draw plenty of dog walkers.", "a multi-use green space with a pond, a dam and hiking trails that draw plenty of dog walkers."], ["the grades stay at the very bottom of the scale, from VB to V0.", "the grades stay at the very bottom of the scale, V0 and easier."]],
  },
  1239: {
    mo_south_wall_area: [[" Its rough stone is hard on ropes, which makes leading preferable to top-roping.", " Its rough stone is hard on ropes."]],
    mt_mill_creek: [[" The Great Awakening Wall takes up to two hours to reach, and its stone improves with height.", " On The Great Awakening Wall the stone improves with height."]],
  },
};
const skips = {
  1221: { bc_trail: "reviewer: under 60 words once the highway and trail approach sentences are cut" },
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
