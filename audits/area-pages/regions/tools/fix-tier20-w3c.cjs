// Tier 20-49 wave 3c: r513-r523 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  513: {
    ky_rockcastle_river: [
      ["along the southern stretch of the river in Kentucky, which carries a state wild river designation. The rock resembles what you find in the Red River Gorge,", "along the southern stretch of the river in Kentucky. The rock is like the Red River Gorge's,"],
    ],
  },
  514: {
    nm_los_alamos_canyon: [["the south side of the canyon draws ice climbers,", "the south side of the canyon holds ice,"]],
  },
  515: {
    ok_meadows_the: [
      ["is a section of climbing in the Wichita Mountains Wildlife Refuge in Oklahoma. The refuge's rock is granite,", "is a section of climbing in the Wichita Mountains of Oklahoma. The range's rock is granite,"],
      ["Across the refuge, climbing is possible year-round, and spring and fall are the most popular seasons.", "Across the Wichitas, climbing is possible year-round, and spring and fall are the main seasons."],
    ],
    on_kenora: [["Many of the older, popular cliffs stand beside the road, while the lesser-visited ones usually need a canoe.", "Many of the older cliffs stand beside the road, while others are reached by canoe."]],
    or_brogan_spire: [
      ["a remote corner on the east side of Smith Rock", "a corner on the east side of Smith Rock"],
      ["spring and fall are the comfortable seasons, summer can be uncomfortably hot,", "spring and fall are the main seasons, summer can be hot,"],
    ],
  },
  522: {
    mi_wetmore_pond_2: [
      ["and slab climbing is a feature of the pond itself.", "and there are slabs at the pond itself."],
      ["Across the wider trailhead zone this area belongs to,", "Across the Wetmore Pond Trailhead zone,"],
    ],
  },
  523: {
    mt_mill_creek_2: [["in Montana's Paradise Valley, up in the Absaroka and Beartooth mountains.", "in Montana's Paradise Valley."]],
    nv_old_spanish_trail_crags_story_crags: [
      ["on the west side of Mount Potosi in southern Nevada, a mountain known for limestone sport climbing.", "on the west side of Mount Potosi in southern Nevada."],
      ["That shade keeps it comfortable on most summer days, and it can feel cold when the city is mild.", "It stays mostly shaded in summer, and it can be cold on days that are mild in town."],
    ],
    nm_early_wall_2: [
      ["so it gets sun early in the day and shade afterward, which suits morning sessions in the cooler months. The upper tier has the best rock.", "so it gets sun early in the day and shade afterward. The upper tier has the better rock."],
    ],
  },
};
const skips = {
  513: { md_rachel_carson_conservation_park: "One of the two sources is an event listing; only one real page about the boulders." },
  514: { mt_locomotive_boulders: "No page about the region itself; the second source is a five-spots list article." },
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
