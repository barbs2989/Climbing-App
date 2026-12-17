// Tier 20-49 wave 26: r735-r749 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  738: {
    ca_j_hawk_dome: [
      ["is a small sector of a few well-protected sport routes,", "is a small sector of a few sport routes,"],
      ["and summer and fall are generally the best seasons because the elevation keeps summers cool.", "and summer and fall are the main seasons, as the elevation keeps summers cool."],
    ],
    ca_lost_horse_wall: [
      ["and several of the classic lines on the main face go in three or four pitches.", "and several lines on the main face go in three or four pitches."],
      ["and spring, fall and winter are the seasons it suits.", "and spring, fall and winter are its main seasons."],
    ],
    ca_peyote_cracks_formation: [
      ["The west face is the main draw, with three crack lines", "The west face has three crack lines"],
      ["The east face is a different proposition: it overhangs for its whole length, and its routes are mostly 5.12 and 5.13, with many climbers still choosing to top-rope them.", "The east face overhangs for its whole length, and its routes are mostly 5.12 and 5.13, and many are top-roped."],
    ],
  },
  740: {
    ca_warm_up_ridge: [
      ["from the easiest up to about V2, which suits warm-ups or relaxed climbing.", "from the easiest up to about V2."],
      ["and the altitude makes it a spring-to-late-fall venue.", "and the altitude means it is climbed from spring to late fall."],
    ],
    co_ponderosa_trail_south: [["The rock is mostly good quality and hard on the hands,", "The rock is hard on the hands,"]],
  },
  744: {
    nv_cube_area: [["so it takes sun and wind and draws climbers in winter, though the mix of boulders lets you find shade or sun for much of the day.", "so it takes sun and wind and is climbed in winter, and the mix of boulders gives shade or sun for much of the day."]],
    mt_district_two_the_meadow: [
      ["The boulders lie in a large talus field and make a summer place to climb.", "The boulders lie in a large talus field and are climbed in summer."],
      ["with V3 the most common grade and a good selection of classics.", "with V3 the most common grade."],
    ],
  },
  745: {
    nh_jackson_crag: [["Shade arrives across most sectors by early afternoon, and the blocky base makes a stick clip handy.", "Shade arrives across most sectors by early afternoon."]],
    nm_mitchell_trail_area: [["you can chase shade or sun through much of the day, afternoons are best for shade,", "there is shade or sun for much of the day, afternoons are the shadiest,"]],
  },
  746: {
    nl_logy_bay_middle_cove_outer_cove: [["steep bouldering on red sandstone with interesting features,", "steep bouldering on red sandstone,"]],
    nl_manuels: [
      ["mostly in the 5.7 to 5.9 range, which suits newer sport climbers.", "mostly in the 5.7 to 5.9 range."],
      ["with easy to moderate bolted lines and is a good place to start leading.", "with easy to moderate bolted lines."],
    ],
    nc_north_end_boulderfield: [["and it has several distinct areas with many classic lines.", "and it has several distinct areas."]],
  },
  747: { or_pete_s_pile: [["on cracks that take protection well, and a standard rack handles most routes.", "on cracks."]] },
};
const skips = { 749: { ut_bald_mountain: "Second source is a news story; only one real page." } };
for (const n of new Set([...Object.keys(fixes), ...Object.keys(skips)])) {
  const b = load(n);
  for (const [id, reps] of Object.entries(fixes[n] || {})) {
    if (!b[id]) throw new Error(`${n}: no ${id}`);
    for (const [o, w] of reps) { if (!b[id].blurb.includes(o)) throw new Error(`${n} ${id}: missing "${o.slice(0, 50)}"`); b[id].blurb = b[id].blurb.replace(o, w); }
  }
  for (const [id, why] of Object.entries(skips[n] || {})) { delete b[id]; (b._skipped = b._skipped || {})[id] = why; }
  save(n, b);
}
console.log("ok");
