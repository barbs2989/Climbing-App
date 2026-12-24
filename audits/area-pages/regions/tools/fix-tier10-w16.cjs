// Tier 10-19 wave 16: r1009, r1035, r1020-r1025 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1009: { ca_tehachapi_area: [["Tehachapi Mountain Park, about 8 miles south of the town of Tehachapi and near 6,000 feet, has", "Tehachapi Mountain Park, in the hills south of town at close to 6,000 feet, has"]] },
  1035: { ca_hvcg_south: [["HVCG South is the southern slice of the Hidden Valley Campground bouldering circuit in Joshua Tree, with problems gathered around Chimney Rock.", "The south end of the Hidden Valley Campground bouldering circuit in Joshua Tree holds this small area, with problems gathered around Chimney Rock."]] },
  1021: {
    nj_sector_2: [[" Watch for thorns, and be aware that bears are around.", ""]],
    nm_red_river_area: [[" Some lines there need a 60-meter rope or a second one.", ""]],
  },
  1023: {
    ok_west_horizon_pass: [[" Rescue from this pass would be difficult.", ""]],
    qc_johnny_boulders: [["Crash pads are needed, since many of the landings at the Johnny Boulders sector are considered very dangerous.", "Many of the landings in this sector are poor."]],
  },
  1024: {
    ri_slick_50_and_whale_area: [["This is a compact cluster of four boulders in Lincoln Woods State Park, a few miles north of Providence. Follow the main trail beyond Ship's Prow, and the area is on your right where the path bends left toward the water.", "Slick 50 and Whale Area is a compact cluster of four boulders in Lincoln Woods State Park, a few miles north of Providence."]],
    tn_backbone_rock: [["People on top can knock rocks down, so helmets are recommended.", "People on top can knock rocks down."]],
    tn_upper_passes: [["is more adventurous, with poorer rock, and helmets are advised there.", "is more adventurous, with poorer rock."]],
    ut_big_water_area: [["around Big Water in south-central Utah, on state and BLM land.", "around Big Water in south-central Utah."]],
  },
  1025: { ut_geezer_wall: [["Loose rock is still around, so helmets are advised, and some bolt hangers are camouflaged.", "Loose rock is still around, and some bolt hangers are camouflaged."]] },
};
const skips = {
  1020: { nh_whitehorse_ledge_boulders: "Both sources are sub-area pages; no page about the region itself." },
  1023: { or_4_the_avenue: "Second source is the parent Mill Creek Falls page only." },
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
