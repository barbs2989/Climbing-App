const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
const P = (n) => path.join(dir, "batch-r" + n + ".json");
const load = (n) => JSON.parse(fs.readFileSync(P(n), "utf8"));
const save = (n, b) => fs.writeFileSync(P(n), JSON.stringify(b, null, 1) + "\n");

// 1. al_hurricane_creek_bouldering_problems is in r429's input but was written into r428.
{
  const a = load(428), b = load(429), id = "al_hurricane_creek_bouldering_problems";
  if (a[id]) { b[id] = a[id]; delete a[id]; if (b._skipped) delete b._skipped[id]; save(428, a); save(429, b); }
}

const fixes = {
  406: { ut_bunker_creek: [["some blocks are poor choss, while others are well worth the visit.", "some blocks are poor choss, while others are solid."]] },
  409: { co_peanuts_walls: [[", and the terrain suits moderate, trad-minded parties", ""]] },
  410: { mt_whiskey_proper: [["The boulders sit on the south side of the ridge line, so the area gets good sun.", "The boulders lie on the ridge's sunny southern flank."]] },
  412: { tx_bike_trail_area: [["and the rock is highly featured, with crimps, pockets, knobs and edges.", "and the stone offers crimps, pockets, knobs and edges in abundance."]] },
  420: {
    ca_stonehenge_boulders_2: [["made up of sizeable blocks scattered across the desert floor between Cap Rock and Ryan Campground.", "where big blocks dot the open desert between Cap Rock and Ryan Campground."]],
    co_wild_rock_area: [["where the harder lines on the east face get morning sun and afternoon shade,", "where the harder lines on the east face are sunny in the morning and shaded after midday,"]],
  },
  421: {
    ct_case_mountain: [[", and there is plenty of room for new problems", ""]],
    il_cedar_bluff: [[" The cliff line is well suited to practicing multi-pitch climbing.", ""]],
  },
  422: { ut_kanab_area: [["The right side gets morning sun and afternoon shade, and the left side is the reverse, and the crag can be climbed year-round.", "Its right side is sunny early and shaded later, the left side works the other way round, and climbing is possible in every season."]] },
  423: {
    wa_eight_mile_area: [["is a set of crags on both sides of the road along Icicle Creek,", "is a set of crags flanking the Icicle Creek road,"]],
    wa_main_wall: [["with steep sport routes, slabs, and bolted and traditional multi-pitch climbs.", "offering steep sport lines, slabs and longer multi-pitch routes protected by bolts or gear."]],
  },
  425: { ca_north_shore_drive: [["spring and fall are very often ideal there, while hot summer days are better skipped.", "spring and fall suit it best, and summer is hot."]] },
  426: { co_riggs_hill_east: [["Vintage Block is an overhung boulder with high-quality problems, on the west side of the eastern boulders.", "Vintage Block, an overhung boulder with high-quality problems, sits at the western edge of the eastern group."]] },
  427: { nm_vista_verde_crag: [["above the meeting of the Rio Grande and the Rio Pueblo.", "above the point where the Rio Pueblo joins the Rio Grande."]] },
  428: {
    or_flagstone: [["is a small crag in the Cascade foothills near the McKenzie River in Lane County, Oregon,", "is a small crag in Lane County, Oregon, in the lower Cascades close to the McKenzie River,"]],
    tn_castle_rock: [["with sections up to 120 feet tall, and routes typically measure 80 to 120 feet.", "reaching 120 feet at its tallest, and most routes are 80 to 120 feet long."]],
    nl_south_coast_burin_peninsula: [["offers remote big-wall climbing for those ready for an adventure.", "offers remote big-wall climbing."]],
    sd_irie_heights: [[" The cluster tends to be overlooked.", ""]],
  },
  429: {
    al_hurricane_creek_bouldering_problems: [
      ["At The Rocks that are Higher than I Bouldering Area the rock is sandstone and conglomerate, and the problems suit beginners.", "At the main bouldering area the rock is sandstone and conglomerate, and the problems suit beginners."],
      [" The creek corridor around the park is largely unexplored, with room for more cliffs up and down the stream.", ""],
    ],
    wv_cotton_top: [["among the crags farthest down the river, several miles below Bubba City and below Hawk's Nest Dam.", "one of the most downstream crags in the gorge, some miles past Bubba City and Hawk's Nest Dam."]],
    wy_teton_canyon: [
      ["Teton Canyon is on the west side of the Teton Range at about 7,000 feet.", "Teton Canyon cuts into the Teton Range from the Wyoming-Idaho side, at about 7,000 feet."],
      ["Granite is the main rock near the end of the road and up the North Fork,", "Granite dominates at the road's end and along the North Fork,"],
    ],
  },
};
const skips = {
  406: { ut_desert_mountain: "second source is a travel blog that alone supplies the season" },
  411: {
    nv_arrow_canyon: "rock comes only from a travel blog",
    nb_hampton_marsh: "second source is a news article about new routes",
  },
  415: { mt_rattler_gulch: "second source is a local visitor guide" },
};
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) for (const [o, r] of reps) {
    if (!b[id] || !b[id].blurb.includes(o)) throw new Error(n + " " + id + " missing: " + o);
    b[id].blurb = b[id].blurb.replace(o, r);
  }
  for (const [id, why] of Object.entries(skips[n] || {})) {
    if (!b[id]) throw new Error(n + " no entry " + id);
    delete b[id]; b._skipped = b._skipped || {}; b._skipped[id] = why;
  }
  save(n, b);
}
console.log("ok");
