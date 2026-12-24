// Tier 5-9 wave 6: r1255-r1257, r1262-r1263 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1255: {
    vt_hillside_boulders: [[", so test things before pulling hard", ""]],
    vt_snow_valley: [[" It is reached on foot along the Long Trail and Appalachian Trail, and most of the blocks sit on the downhill side of a ridge.", " Most of the blocks sit on the downhill side of a ridge."], [" Allow roughly 20 to 30 minutes of uphill walking to get to The Helm.", ""]],
    va_accotink_creek_bouldering: [[", reached by a short walk along a creekside trail and then uphill", ""], ["sit at the easiest end of the scale, VB and V0.", "sit at the easiest end of the scale, V0 and below."], [", so place pads with care", ""], [", and the trail can be overgrown in the leafy months", ""]],
  },
  1256: {
    va_duck_run_boulders: [[" Walks in are short, between about two and ten minutes uphill depending on the boulder.", ""]],
  },
  1257: {
    wa_bulge_boulders: [["Expect high-quality rock, big moves and short walks in from the road, with much less traffic than the Forestland area sees.", "Expect high-quality rock and big moves."]],
    wa_c_powerline_wall: [[" The approach is short but uses an easy scrambling ramp down from the cliff top.", ""], [" Watch for ticks in the brush.", ""]],
  },
  1262: {
    wy_duck_creek_canyon: [["crosses the Laramie Peak Wildlife Habitat Management Area from west to east, roughly 11 miles of rugged terrain in Wyoming's Laramie Range with a creek that runs all year.", "runs west to east for roughly 11 miles through rugged terrain in Wyoming's Laramie Range, with a creek that flows all year."], [" Climbers can hike down to it from the Toni Gulch trailhead in less than 2 miles, or come in from the Toaster Wall at the end of Elmer's Road.", ""]],
    wy_seminoe_mountains: [[" Water covers most of the canyon floor, so approaches come from the west or east side, with the west preferred.", ""]],
  },
  1263: {
    yt_crag_ex: [["off the Klondike Highway, about 31 km out of Whitehorse in the Dawson direction.", "off the Klondike Highway north of Whitehorse."], [", which suits an after-work or weekend session", ""], [", so test holds before trusting them", ""], ["It is an outcrop that can be seen from the highway, it is the first wall reached on the way in, and its main", "It is an outcrop visible from the highway, and its main"], [" Moving between anchors over the top of House Wall to rappel is something only experienced climbers should attempt.", ""]],
    ak_5390_massif: [[" It is remote country, and a party is likely to have it to themselves.", " It is remote country."], [" Approaches start from Sawmill Creek Road and are serious undertakings. One goes by bike and on foot along a chain of ridges, about 14 miles with around 9,000 feet of gain in a full day. The other combines about 6 miles of biking, a 2 mile paddle across Green Lake and 4 miles of hiking with 5,000 feet of gain.", " Getting there is a long and serious undertaking."]],
  },
};
const skips = {
  1255: { va_avo: "reviewer: the name is an all-caps initialism (shouting check)" },
  1256: { va_lost_world: "reviewer: under 60 words once the 45-minute approach sentence is cut" },
  1257: {
    va_pool_point: "reviewer: Breaks Interstate Park requires a climbing permit and waiver",
    va_prospectors_trail: "reviewer: Breaks Interstate Park requires a climbing permit and waiver",
  },
  1262: { wy_natural_bridge: "reviewer: the approach road crosses private land and leaving it needs permission" },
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
