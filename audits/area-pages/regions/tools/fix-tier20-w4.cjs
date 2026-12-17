// Tier 20-49 wave 4: r507-r509, r516-r518 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  507: {
    wa_pasayten: [["and nearly every objective means a long hike in, from about four miles to more than twenty.", "and objectives need long hikes in, from about four miles to more than twenty."]],
    wa_sasquatch_boulders: [["Steep, overhanging problems with cave starts are part of the mix.", "Some problems are steep and overhanging, with cave starts."]],
  },
  508: {
    wy_3_right_side_diamonds_la_vaca_pronghorn_rodeo_drive: [["and a solid group of 5.12s.", "and many 5.12s."]],
    az_coffeepot_rock_area: [["is all trad climbing, with several of its best-known lines running multiple pitches.", "is all trad climbing, and several of its lines run multiple pitches."]],
  },
  509: {
    ca_area_13: [["The cliffs face every direction, so sun or shade is easy to find.", "The cliffs face every direction."]],
  },
  516: {
    tx_pecos_river_boat_ramp: [["Expect mostly vertical or slabby rock that rewards technique, with overhangs showing up on the harder lines.", "The rock is mostly vertical or slabby, with overhangs on the harder lines."]],
  },
  517: {
    wv_hawk_s_nest_proper: [[
      "The boulders stand on a broad, flat platform of exposed bedrock in an open stretch of riverbed, which makes moving from one boulder to the next easy. The landscape is more open here than in much of the gorge, and the platform faces west. Every climb is a boulder problem, with grades from V0 to V7 and most at V5 or below. Fall through spring suits it best, and the boulders dry quickly after snow. River level below the dam decides which problems can be reached. Warmup Boulder holds the most climbs.",
      "Every climb is a boulder problem, with grades from V0 to V7 and most at V5 or below, and Warmup Boulder holds the most climbs. Across the Hawk's Nest boulders, the problems stand on a wide, flat shelf of bare bedrock in the riverbed that faces west, fall through spring is the main season, and the river level below the dam decides which problems can be reached."]],
    wy_1_south_facing_north_side: [["The valley climbs in spring, fall and winter.", "The valley's ice is climbed in winter and the shoulder seasons."]],
  },
  518: {
    ca_cabrillo_peak: [["Sport, trad and top-rope climbing all have a place here.", "Sport, trad and top-rope climbing are all here."]],
  },
};
const skips = {
  508: {
    az_granite_basin_crags: "Second page (forest service) supports only one minor setting fact; only one real page.",
    az_isle_of_you: "Second page (West Stronghold) backs only the sub-area names; only one real page.",
  },
  509: {
    ca_dairy_queen_wall: "Second page (Lost Horse parent) supports only a general line; only one real page.",
    ca_footsteps_rock: "Main source is a classics list; the other page is a broad parent supporting only the rock.",
  },
  516: { ut_cart_bridge_boulders: "Second source is a tourism-board article; only one real page." },
  517: { ak_little_switzerland: "Sources are a journal trip note and one peak's page; no page about the area as a whole." },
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
