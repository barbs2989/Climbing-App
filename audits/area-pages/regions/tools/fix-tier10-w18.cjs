// Tier 10-19 wave 18: r1020-r1025 (files as they stood after the overlap) review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1020: { nh_webster_slabs: [[" The slabs to its left are reached through steeper, rougher woods where it is easy to pick the wrong drainage. Getting to Main Slab means fording the Saco and hiking up for roughly 45 minutes to an hour. If the river is running too deep to cross comfortably, the slab is likely too wet to climb as well.", ""]] },
  1021: {
    nj_sector_2: [[" Watch for thorns, and be aware that bears are around.", ""]],
    nm_red_river_area: [[" Its routes finish at bolted anchors that also serve for top-roping, with a way around the back to rig ropes. Some lines there need a 60-meter rope or a second one.", ""]],
  },
  1022: { nl_portugal_cove_st_philips: [["The approach is quick and the face can be seen from the road, so it works well when you only have a few hours.", "The approach is quick and the face can be seen from the road."]] },
  1023: {
    ok_west_horizon_pass: [[" Rescue from this pass would be difficult.", ""]],
    qc_johnny_boulders: [["Crash pads are needed, since many of the landings at the Johnny Boulders sector are considered very dangerous.", "Many of the landings at the Johnny Boulders sector are poor."]],
  },
  1024: {
    ri_slick_50_and_whale_area: [["This is a compact cluster of four boulders in Lincoln Woods State Park, a few miles north of Providence. Follow the main trail beyond Ship's Prow, and the area is on your right where the path bends left toward the water.", "Slick 50 and Whale Area is a compact cluster of four boulders in Lincoln Woods State Park, a few miles north of Providence, a little beyond Ship's Prow."]],
    sd_oval_office_boulders_the: [[" There is enough here to fill a morning or an afternoon.", ""]],
    tn_backbone_rock: [["Top ropes can be set from trees after hiking to the crest. People on top can knock rocks down, so helmets are recommended.", "Rockfall from people on the crest is a hazard."]],
    tn_upper_passes: [["is more adventurous, with poorer rock, and helmets are advised there.", "is more adventurous, with poorer rock."]],
  },
  1025: { ut_geezer_wall: [["Loose rock is still around, so helmets are advised, and some bolt hangers are camouflaged.", "Loose rock is still around."]] },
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
