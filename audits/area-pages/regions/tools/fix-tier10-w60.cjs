// Tier 10-19 wave 60: r1194-r1196 review cuts. Run from audits/area-pages/regions.
const fs = require("fs");
const load = n => JSON.parse(fs.readFileSync(`batch-r${n}.json`, "utf8"));
const save = (n, b) => fs.writeFileSync(`batch-r${n}.json`, JSON.stringify(b, null, 1) + "\n");
const fixes = {
  1194: {
    md_way_down_rocks: [[" A fire road leads toward the area, then a woodland trail drops downhill past other rock bands. The walk takes about half an hour on the way in and somewhat longer on the way out, since the return is uphill.", ""]],
    ma_monoliths_bouldering: [["A loop trail connects the two best-known rocks, Little and Big Agassiz.", "The two best-known rocks are Little and Big Agassiz."]],
    ma_orange_trail_boulders: [["reached by following the Wine Brook Trail to where it meets the orange trail. The walk is a long one, around an hour from the Babson Museum.", "where the Wine Brook Trail meets the orange trail."]],
  },
  1195: {
    mi_harlow_lake_road_top_of_the_world: [[", reached from County Road 550 by turning onto Harlow Lake Road beyond Sugarloaf Mountain", ", beyond Sugarloaf Mountain"], [", and it stands only a short way off the road", ""]],
    mn_north_shore_rock: [[" Reaching it usually means wading cold water, sometimes waist deep, over slippery stones.", ""]],
  },
  1196: {
    mt_castle_mountains: [[", approached on foot for about a mile along a small stream that runs very low in summer", ""]],
    mt_entrance_gully: [["that you reach, at the top of the opening hill after roughly five minutes of switchbacks", ", at the top of the opening hill"], [", a large boulder met on the left,", ", a large boulder,"]],
  },
};
const skips = {
  1195: { mn_free_standing_creek_boulders: "Too thin once approach text was cut." },
  1196: { mn_receding_ramparts_area: "Region page is a placeholder; sources are sub-area and park pages.", mo_cedar_creek: "Too thin once approach text was cut." },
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
