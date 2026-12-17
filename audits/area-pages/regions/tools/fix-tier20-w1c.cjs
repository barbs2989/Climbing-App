// Tier 20-49 wave 1c (r459-r467) review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  459: {
    ak_delta_range: [
      [" It is lower in altitude than the mountains farther west and sees far fewer visitors than the Denali region.", " It is lower than the mountains farther west."],
      ["are the next largest sub-areas, and Canwell Crag is the range's main trad crag.", "hold the next most climbs, and Canwell Crag is a trad crag."],
    ],
    az_anvil_boulders_the: [
      ["with plenty of easy and middle-grade problems", "with many easy and middle-grade problems"],
      [" The area is a good early-season choice in Arizona's shoulder season.", ""],
    ],
    az_upper_devils_canyon: [
      ["which faces east, so cooler summer days are workable once the morning is under way.", "which faces east."],
      ["from 5.6 to 5.11 and a good spread of moderates.", "from 5.6 to 5.11 and many moderate routes."],
    ],
  },
  460: {
    bc_prince_george: [["Sport leads, with a good amount of trad,", "Sport routes outnumber trad,"]],
    ca_big_sur: [["Big Sur is the rugged, mountainous stretch of California's Central Coast.", "Big Sur is a stretch of California's Central Coast."]],
    ca_central_maximum_joy_area: [["rock with plenty of pockets.", "rock with many pockets."]],
    ca_high_eagle: [
      ["so fall and spring are the recommended times.", "and fall and spring are the main seasons."],
      ["The biggest sectors are", "The sectors with the most climbs are"],
    ],
    ca_isles_in_the_sky: [["is shaded in the late afternoon, which suits hot days.", "is shaded in the late afternoon."]],
    ca_mill_creek_area: [["The granite is good for early-season cragging.", "The rock is granite, and the area is climbed early in the season."]],
  },
  461: {
    ca_roads_end: [
      ["large granite blocks, and highball problems are part of the draw.", "large granite blocks, and some problems are highballs."],
      [" More boulders turn up in campgrounds and elsewhere in the canyon.", ""],
    ],
    ca_rock_garden_valley: [["and it is known for a cluster of", "and it has a cluster of"]],
    ca_turtle_rock_circuit: [["and the circuit is a great place for easy to moderate bouldering, with most problems at V4 or below.", "and most problems are easy to moderate, at V4 or below."]],
  },
  463: {
    mo_wm_cliff_drive: [
      ["beside a scenic old road", "beside an old road"],
      ["and a solid set of 5.11 and 5.12 lines. The stone is smooth, which rewards precise footwork and strong grips.", "and many 5.11 and 5.12 lines. The stone is smooth."],
    ],
  },
  465: {
    ok_lost_dome_region: [["sits in the Wichita Mountains Wildlife Refuge in southwest Oklahoma", "sits in the Wichita Mountains of southwest Oklahoma"]],
    qc_l_aiguille: [["with the largest group at 5.10 and a solid number of 5.11 and 5.12 routes, so it leans toward mid to hard leads.", "with the largest group at 5.10 and many 5.11 and 5.12 routes."]],
    ri_snake_den: [
      ["in Johnston, Rhode Island, within Snake Den State Park.", "in Johnston, Rhode Island."],
      ["has the next largest group.", "has the next most climbs."],
    ],
  },
  466: {
    ut_galaxy_area: [
      ["so it gets afternoon sun, and summer mornings suit it better. Tatooine and Endor Wall come next in size,", "so it gets afternoon sun. Tatooine and Endor Wall hold the next most climbs,"],
      [" It is a newer area with more rock available for development.", ""],
    ],
  },
  467: {
    ut_narrows: [
      ["with a few easier lines, so it suits strong leaders.", "with a few easier lines."],
      ["The crags sit along the road, and shade is easy to find on every face. ", "The crags sit along the road. "],
    ],
    va_horizon_area: [
      ["in Grayson Highlands State Park in southwest Virginia", "in the Grayson Highlands of southwest Virginia"],
      ["Highball problems are part of the mix.", "Some problems are highballs."],
    ],
    wa_roadside_rock: [["between an east face and a west face, so a day can be planned around sun or shade.", "between an east face and a west face."]],
    wa_straightaway_boulders: [["are the next largest.", "hold the next most climbs."]],
    wy_casper_mountain: [["The mountain runs cooler than the town below, and Skunk Hollow is described as a good fit for summer and fall climbing.", "The mountain runs cooler than the town below."]],
    wy_sandstone_the: [["fill out the rest.", "are the other sub-areas."]],
  },
};
const skips = {
  463: { ma_crow_hill: "Second page (a Waymarking listing) supports only the cliff heights; only one real page about the area." },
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
