// Tier 10-19 wave 61: r1197-r1208 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1197: {
    mt_north_willow_creek: [["The blocks are scattered, and getting from one to the next usually means a bit of a walk.", "The blocks are scattered."]],
    mt_sos_area: [[", a short talus hop above the others,", ","]],
    mt_sweathouse_creek_crags: [[", roughly a two mile walk up from the trailhead with a short talus crossing at the end", ""], [", and a 60 meter rope is enough", ""]],
    mt_the_watchtowers: [[" A steep walk up from the campground below leads to the Southern Tower, and the Northern Tower is a few minutes beyond it.", ""], [" that suit newer leaders", ""]],
    mt_vineyard_the: [[", reached by crossing a stretch of rock,", ","]],
  },
  1198: {
    nv_lava_butte: [[" and suit people learning to place gear", ""]],
    nv_pellets_bouldering_the: [["is the big block you meet first coming up the access road", "is the big block nearest the access road"]],
    nv_red_tail_ridge: [[" and is the first part of the wall you reach", ""], [", gained by scrambling up a corner at the left side of The Dog Park, with a ring for rappelling back down", ""], ["have short approaches and sharp", "have sharp"]],
  },
  1199: {
    nh_9_mt_avalon: [[" The approach follows the Mt. Willard Trail from near the Highland Center, then bushwhacks down into a valley and up the far side, taking anywhere from 20 minutes to an hour. Snowshoes help when the way is not packed.", ""], [", and most of its routes can be rappelled on one rope", ""]],
    nh_dragon_s_pass: [[" Arrow Boulder is found past a stone wall, where the gully pinches in and then levels off.", ""], ["above the switchbacks on the higher side", "on the higher side"]],
    nh_lincoln_trail_boulders: [["The first blocks lie within about a quarter mile of the trailhead, and they are fairly open", "The blocks are fairly open"], [", only a short step off the trail", ""]],
    nh_lower_davis: [["that you meet on the Goodrich Rock Trail in Waterville Valley, coming up from the Greeley Ponds Trail", "along the Goodrich Rock Trail in Waterville Valley"], [" and is the first sizeable block on the walk up", ""]],
  },
  1206: {
    qc_lac_en_coeur: [["in the Outaouais region of Quebec. Drivers leave Highway 50 at Thurso and head north, passing through the village of St-Sixte on the way.", "in the Outaouais region of Quebec, north of Thurso."]],
    qc_rivi_re_sainte_marguerite_2: [[" Getting in can mean skiing across the river when it is safe, or taking a snowmobile trail east and then heading out onto the river. Stakes in the snow often show the safest way. Water levels change, and water running over the ice can leave slush hidden under the snow.", ""]],
  },
  1207: {
    sd_sunday_gulch: [["The hiking trail of the same name leads down into it, crossing the creek repeatedly and passing big boulders and granite walls.", "The hiking trail of the same name runs through it, past big boulders and granite walls."], [", appears on your right as you descend, and its climbing is mainly trad", ", is mainly trad"]],
    tn_keller_bend_bluff: [[", and climbers get to it by boat", ""]],
  },
  1208: { ut_2_dark_side_of_the_moon: [[" An improved road comes within roughly a quarter mile of it, and the last stretch over soft shale needs four-wheel drive.", ""]] },
};
const skips = {
  1198: { nb_cedar_point_trifecta_wall: "Cliffs are on private land where climbing is only tolerated.", nh_3_kinsman_cliffs: "Text is mostly approach; sources give no reliable count." },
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
