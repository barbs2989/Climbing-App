// Tier 5-9 wave 5: r1243-r1245, r1249-r1251 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1243: {
    nm_lower_domingo_baca_slabs_aka_the_ribcage: [[" Reaching Out of Darkness Slab from the car takes 30 to 40 minutes.", ""]],
    nm_mesa: [[" and no easy way off: from the south face, you climb back down the top section and then drop.", " and no easy way off."]],
    nm_pino_wall_jawbone: [[" The approach follows the crest trail south from the tram terminal.", ""]],
    nm_shangri_la: [[" The walk in from the hairpin turn takes around 12 minutes along a dirt road and then a short trail up to the rock.", ""]],
    nm_the_tridents_east_face: [[" Expect about an hour of hiking from the Crest, with some mild bushwhacking near the base.", ""]],
  },
  1244: {
    ny_eastern_nose: [[" Talus between the stream and the cliffs makes some approaches awkward.", ""]],
    ny_greenport_boulders: [[", though a swim between sessions is an easy way to cool down", ""], [" You can reach the rocks by walking the trails of Inlet Pond County Park to the beach and then following the coast.", ""]],
    ny_gull_pond: [[", where a short, flat walk of around ten minutes leads to a pond that still feels remote", ", beside a pond that still feels remote"], [" To get there, leave the main trail just before the pond, follow the north shore, cross a stream and come out in the talus below the wall.", ""]],
  },
  1245: {
    ny_west_ridge: [[", best suited to climbers leading comfortably at mid to upper 5.10", ""], [" A herd path along the ridge leads to it. Along the way you pass the Whaling Wall,", " Nearby is the Whaling Wall,"]],
    nl_labrador: [[" Visitors arrive by air, by a long drive through northern Quebec or by boat from Newfoundland.", ""], [" That crag is approached from above: a marked trail leads from the top of the bunny hill to the clifftop, and a ladder gives access to the base.", " That crag is reached from above."]],
    nc_lettered_rock_ridge: [[" Getting there involves a steep descent through rhododendron.", ""]],
  },
  1249: {
    qc_zec_tawachiche: [[" You need a boat to reach it: a short paddle leads to a climbers' landing, and a flagged trail continues from there.", ""]],
  },
  1250: {
    sd_grizzly_bear_creek: [[" Reaching it is a real hike: from the Cathedral Spires side, trails drop into the creek, and getting to the formation called the Torch takes around an hour.", ""], ["Across the trail from the Torch stands", "Near the formation called the Torch stands"], [" and is much more remote, with a long walk followed by steep bushwhacking through downed timber to get to the larger formations.", " and is much more remote."]],
  },
  1251: {
    tx_pace_bend_park_dws: [[", and much of it can be reached without a boat: climbers float to the base and pull straight out onto the rock", ""]],
    ut_back_of_beyond: [[" Getting there involves following a drainage and then a steep, loose trail up to the base.", ""], [" Bring a light rack there, and expect some loose rock.", " Expect some loose rock there."]],
    ut_bird_s_view_butte_crow_s_head_spires: [["northeastern fringe of Canyonlands National Park.", "northeastern fringe of Canyonlands."], [" A rough dirt road and a short walk lead to the mesa edge, where the rappel anchors take some searching and exposed scrambling to find. From there you descend into the area, and you must either climb back out or ascend fixed ropes.", " Parties rappel in from the mesa edge, then climb back out or go up fixed ropes."]],
  },
};
const skips = {
  1245: { nl_butter_pot_park: "reviewer: under 60 words once the provincial-park status and trail directions are cut" },
  1249: { qc_la_slye: "reviewer: the club topo says climbers must be federation members (permission rule)" },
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
