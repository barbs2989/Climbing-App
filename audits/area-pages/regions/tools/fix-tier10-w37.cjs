// Tier 10-19 wave 37: r1098-r1112 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1098: {
    bc_howser_towers: [["with long approaches, glacier travel,", "with glacier travel,"], ["and a risk of afternoon thunderstorms", "and the risk of afternoon thunderstorms"], [" Which approach a party takes depends on the face it wants, coming in by the Upper Vowell Glacier, the North Shoulder Col or East Creek.", ""]],
    ca_31_milestone_tract: [["Surrounding trees give shade, which helps on days when Sugarloaf is too warm. The walk in is short and uphill, taking around five minutes.", "Surrounding trees give shade."]],
    ca_50_5_7_s_dome: [["that give relief on warm days", "that give shade"]],
  },
  1099: { ca_chunky_boulder_and_trance_stone: [[", only about 50 yards on foot to the west of the road", ", just west of the road"]] },
  1100: {
    ca_donner_peak: [[" The approach is strenuous.", ""], ["A hiking trail also leads to the summit, and there is some class 3 and fifth-class rock close to the top.", "Near the summit there is some class 3 and fifth-class rock."]],
    ca_end_of_the_road_the: [[", flat landings and very easy approaches", " and flat landings"], [" that helps with finding your way around", ""]],
    ca_gathering_wall: [[", and there is ample opportunity to construct gear anchors too, with the tops reached by walking up behind the left end", ""], [" and is the better half for learning the basics of placing gear and slinging natural anchors, using the cracks and boulders set back behind the bolts", ""]],
  },
  1104: {
    ca_random_area: [[", which makes it a winter choice, and the walk in takes only a few minutes", ""], [" Moving around that canyon involves plenty of hiking.", ""]],
    ca_southern_canyon_crags: [[", and the walk in is on the longer side", ""]],
  },
  1105: {
    ca_the_ancient_dwarves: [[" Reaching the rock takes roughly five minutes of easy off-trail walking from the road.", ""]],
    ca_tribute_boulders_the: [[", passed on the way in from town,", ","], ["Poison oak grows here, so take care when you step off the trail.", "Poison oak grows here."]],
  },
  1106: {
    ca_twin_coves: [[", so watch the surf for sleeper waves, and look out for poison oak", ", and poison oak grows here"]],
    co_257: [[" Walks to the rock range from about a minute to half an hour.", ""]],
    co_beyond_authority: [[" You reach it through the park by foot or bike.", ""]],
  },
  1110: {
    id_anteater_rock: [[" Reaching it takes a hike around behind Parking Lot Rock, where a side trail runs along the base.", ""]],
    id_lion_s_head_2: [[" Getting to the west summit's walls involves a steep, flagged climbers' path up to a talus field, and the route is easy to lose, so note landmarks on the way in. Coming down from the West Peak takes two rappels.", ""]],
  },
  1111: {
    id_moscow_mountain: [[" and in need of brushing", ""], ["The easy character of the cliff suits beginners, which makes it a handy place for people living on the Palouse to learn to place protection.", "The cliff's climbing is easy."], [" Once you leave Tamarack Road, the road up the mountain is badly washed out.", ""]],
    ia_devil_s_backbone: [[" You can start a route from the foot of the west side, or work from the top of the ridge for climbs on either flank.", ""]],
  },
};
const skips = {
  1098: { bc_west_side_crags: "Second source is a tourism page." },
  1099: { ca_carruther_s_cove: "Both sources are sub-area pages; no page about the region itself." },
  1100: { ca_deep_spur_area: "Both sources are sub-area pages; no page about the region itself.", ca_diagnosis_cliffs: "Sources are two sub-area pages and the parent canyon; no page about the region itself." },
  1105: { ca_tsunami_circuit: "Second source is a short sub-area page; too thin." },
  1112: { me_peru_tumbledown_dick: "Second source is a hiking page about the mountain, not the climbing." },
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
