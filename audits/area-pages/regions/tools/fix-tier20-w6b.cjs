// Tier 20-49 wave 6b: r540-r545 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  540: {
    ca_05_convict_lake_mcgee_creek: [["and the rock is loose in many places, which makes climbing and scrambling less enjoyable here than elsewhere in the Sierra.", "and the rock is loose in many places."]],
  },
  541: {
    ca_candy_store_the: [["Spring brings the best weather for climbing here.", "Spring is the main season here."]],
    ca_dance_floor_the_2: [["and the area is mainly a summer destination for escaping the Southern California heat.", "and the area is climbed mainly in summer."]],
    ca_dixon_lake: [["Summer mornings are shady, and fall afternoons are the other comfortable time to climb.", "Summer mornings are shady."]],
  },
  542: {
    ca_left_hand_of_darkness: [
      ["is home to moderate cracks and faces", "has moderate cracks and faces"],
      ["The West Face feels more secluded, with a concentration of routes in the 5.11 range,", "The West Face has many routes in the 5.11 range,"],
    ],
    ca_pelican_cove_area: [["Landings are usually over rocks, water or both, so a spotter helps, and high tide can get in the way, so tide charts matter.", "Landings are usually over rocks, water or both, and high tide covers some problems."]],
  },
  543: {
    co_redstone_boulders: [
      ["on the road south of Carbondale, Colorado, with aspens along the way in.", "on the road south of Carbondale, Colorado."],
      ["with a good number of easy problems and a solid group in the V5 to V10 range. The Stein Boulder holds the most climbs by a wide margin, and many of the area's best-known problems are on it.", "with many easy problems and many in the V5 to V10 range. The Stein Boulder holds the most climbs by a wide margin."],
    ],
  },
  544: {
    co_the_royal_meadow: [["Easy Valley is a sector made for people trying bouldering for the first time, with plenty of V0 problems.", "Easy Valley is a sector with many V0 problems."]],
  },
};
const skips = {
  540: { bc_marble_canyon_rock: "Second source is a news piece about a new route; only one real page." },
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
