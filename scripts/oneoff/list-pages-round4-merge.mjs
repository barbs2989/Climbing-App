// Round 4 of the tick-list page fill (2026-12-25): merges the researched batch files under
// research-data/list-pages-2026-12-25/ into one apply file, with the lead's review edits.
//   node scripts/oneoff/list-pages-round4-merge.mjs <prefix> <out.json> [earlier-apply.json]     e.g. batch-fifty apply-fifty.json
// The review edits are below, each with its reason; a dropped field stays empty on the page.
import fs from "node:fs";
const DIR = "research-data/list-pages-2026-12-25";
const [, , prefix, out] = process.argv;
// field drops: [route id, field, why]
const DROP = [
  ["ak_mount_saint_elias_abruzzi_ridge", "approach", "describes the 1897 overland journey, not a way a party goes in now"],
  ["ak_mount_saint_elias_abruzzi_ridge", "descent_text", "the 1897 party's account, not a described descent"],
  ["ak_west_ridge_7", "gain_ft", "figure is for the Northwest Basin variation, single source"],
  ["yt_mount_logan_hummingbird_ridge", "gain_ft", "from the 1965 party's base camp, single source"],
  ["ca_southeast_face_4", "gain_ft", "from the direct-start variation and a different trailhead"],
  ["ca_south_face_14", "season", "no page fixed the months for this dome"],
  ["ca_north_palisade_clyde_couloir", "season", "the peak's whole window, low confidence for a couloir"],
  ["ca_atop_the_northwest_ridge", "season", "when most people go, not a stated season"],
  ["nh_mt_lafayette_greenleaf_trail", "season", "stated for a loop, not this trail"],
  ["nh_mount_monroe_ammonoosuc_ravine_trail", "season", "April is still winter on the Presidentials; one page"],
  ["id_leatherman_peak_north_face_and_northeast_ridge", "dist_km", "8 miles not said to be one way or round trip"],
  ["nh_the_deceiving_off_width", "gain_ft", "the row is a short rock climb under the summit; the figure is the hike's"],
  ["nh_the_deceiving_off_width", "dist_km", "the row is a short rock climb under the summit; the figure is the hike's"],
  ["me_hamlin_peak_hamlin_ridge_trail", "season", "the park's trails above treeline open later than May"],
  ["nh_007", "gain_ft", "the row is a rock climb; the figure is the hike's"],
  ["nh_007", "dist_km", "the row is a rock climb; the figure is the hike's"],
  ["nh_007", "approach", "the rappel-in is one reading of one page"],
  ["nh_007", "descent_text", "rests on the same reading"],
  ["nh_mount_flume_flume_slide_trail", "season", "a thin page covering under a year"],
  ["me_mount_redington_logging_road_route", "dist_km", "approximate segments from one old log"],
  ["ut_egg_drop_soup", "descent_text", "inferred from a neighbouring route's note"],
  ["ca_traverse_from_mt_sill", "season", "peak-level months from a generic forecast site"],
  ["ca_st_jeans_couloir", "season", "peak-level months from a generic forecast site"],
  ["ca_southwest_buttress_2", "season", "peak-level months from a generic forecast site"],
  ["co_culebra_peak_northwest_ridge", "season", "the months a private ranch has allowed hikes, not a season"],
  ["co_sunshine_peak_via_redcloud_peak", "gain_ft", "two pages give 4,800 and 4,240 ft"],
  ["ny_grace_peak_dix_range_herd_path", "dist_km", "disputed by another page"],
  ["ny_grace_peak_dix_range_herd_path", "gain_ft", "summed legs on a disputed line"],
  ["ny_cascade_mountain_slide", "descent_text", "from one party's blog"],
  ["co_red_mountain_north_ridge_from_culebra_peak","season","the months a private ranch has allowed hikes, not a season"],
  ["co_pacific_peak_east_slopes","season","read from a page for another side of the peak"],
  ["co_dyer_mountain_southeast_slopes","season","peak-level months from another route's page, low confidence"],
  ["co_jupiter_mountain_southwest_slopes","season","inferred from a train timetable"],
  ["co_north_face_variation","dist_km","the distance is the standard line's, not this variation's"],
  ["co_north_face_submitted_as_normal_route","gain_ft","two legs added from one page"],
  ["co_casco_peak_north_ridge","season","a window running into November on a 13,000 ft peak, one page"],
  ["co_cronin_peak_north_ridge","season","a window running into November on a 13,000 ft peak, one page"],
  ["co_jones_mountain_northeast_ridge","season","a window running into November on a 13,000 ft peak, one page"],
  ["wy_east_ridge_9", "gain_ft", "a sum of two legs from one trip, and the distance beside it runs short of another page"],
  ["wy_east_ridge_9", "dist_km", "half a round trip that another page contradicts"],
  ["co_south_face", "gain_ft", "three reports give three figures"],
  ["ut_kor_ingalls_route", "gain_ft", "approach and route height added together from two pages"],
  ["ca_east_buttress_6", "gain_ft", "one outing's figure, low confidence"],
  ["ca_east_buttress_6", "dist_km", "half a loop that includes the walk-off"],
  ["ca_regular_northwest_face_of_half_dome", "gain_ft", "gain and loss given as one total"],
  ["ca_regular_northwest_face_of_half_dome", "dist_km", "derived by subtraction from one report"],
];
// rewrites: a sentence told as the first-ascent party's story becomes plain direction, facts unchanged
const SET = {
  yt_mount_logan_hummingbird_ridge: {
    approach: "Reach the mountain by ski plane or helicopter into the Kluane icefields; going overland takes one to two weeks, and each aircraft landing needs a permit. The ridge is about 6 miles long, falling from the plateau at the top of the mountain down to the Seward Glacier, and base camp sits in the glacier valley under the south face.",
    descent_text: "Parties do not climb back down the ridge. The way off is over the summit plateau and down the King Trench side of the mountain, so plan that exit, and the food and fuel it needs, before committing: retreat from high on the ridge is very hard.",
  },
  ak_middle_triple_peak_east_buttress: {
    overview: "A big granite buttress of roughly 3,300 to 3,600 feet on the east side of Middle Triple Peak in the Kichatna Spires. It rises from an icefall on the Sunshine Glacier and gives about 28 pitches of free and aid climbing, ending on a rime-covered final rib. Rockfall has destroyed the original first pitch.",
    descent_text: "Rappel the line of ascent, collecting any bivouac gear left on the way up. From the base, return across the glacier and back over the pass to the Tatina Glacier landing for the pickup. Expect iced ropes and anchors after storms.",
  },
};
const SUB = {
  bc_mount_robson_wishbone_arete: { approach: [["The first ascent line then crosses", "The route then crosses"]] },
  // enrich:apply refused these for repeating eight words of a source page
  ab_mount_alberta_japanese_route: { approach: [["Park at a pullout on the east side of the Icefields Parkway", "Leave the car at a roadside pullout east of the Icefields Parkway"]] },
  id_donaldson_peak_jones_creek_route: { approach: [["to the saddle between Donaldson and Point 10,705", "to the saddle that separates Donaldson from Point 10,705"]] },
  nh_south_twin_mountain_gale_river_trail_and_twinway: { approach: [["The trail follows the North Branch of the Gale River, crossing on a bridge", "The trail keeps to the Gale River's North Branch, which it crosses on a bridge"]] },
  nh_carter_dome_nineteen_mile_brook_trail_and_carter_dome_trail: { approach: [["about 1 mile north of the Mount Washington Auto Road and", "roughly a mile past the Mount Washington Auto Road heading north, and"]] },
  nh_mount_hancock_cedar_brook_trail_and_hancock_loop_trail: { approach: [["Start from the Hancock trail parking lot on the Kancamagus Highway (NH 112)", "Start from the parking lot for the Hancock trails, on NH 112 (the Kancamagus Highway)"]] },
  nh_mount_osceola_summit_mount_osceola_trail: { approach: [["continue about 3.3 miles to the trailhead on the right", "continue about 3.3 miles; the trailhead is on the right side"]] },
  me_sugarloaf_mountain_appalachian_trail_to_sugarloaf: { hazards: [["Ford of the South Branch of the Carrabassett can be dangerous in high water", "The Carrabassett's South Branch has to be forded, and that is dangerous when the water is high"]] },
  nh_wildcat_d_wildcat_ridge_trail: { approach: [["Start on Route 16 at the Glen Ellis Falls parking area in Pinkham Notch", "Start in Pinkham Notch, from the Glen Ellis Falls parking area beside Route 16"]] },
  nh_galehead_mountain_gale_river_trail_and_frost_trail: { overview: [["beside the North Branch of the Gale River, the last part", "beside the Gale River's North Branch, the last part"]] },
  ut_malidea: { approach: [["turn onto the signed Beef Basin Road, cross the river and the cattle guard", "turn onto Beef Basin Road, which is signed, then cross the river and a cattle guard"]] },
};
const merged = {}, log = [];
// A route on two lists is researched twice; the first batch (by file name) wins a field.
const taken = new Set(process.argv.slice(4).flatMap(a => Object.entries(JSON.parse(fs.readFileSync(`${DIR}/${a}`, "utf8")))).flatMap(([id, e]) => Object.keys(e.set).map(k => id + "." + k)));
for (const f of fs.readdirSync(DIR).filter(f => f.startsWith(prefix + "-") && f.endsWith(".json")).sort()) {
  for (const [id, e] of Object.entries(JSON.parse(fs.readFileSync(`${DIR}/${f}`, "utf8")))) {
    const set = { ...(e.set || {}) };
    let ledger = (e.ledger || []).slice();
    for (const [rid, field, why] of DROP) if (rid === id && field in set) { delete set[field]; ledger = ledger.filter(l => l.field !== field); log.push(`drop ${id}.${field}: ${why}`); }
    for (const k of Object.keys(set)) if (taken.has(id + "." + k)) { delete set[k]; ledger = ledger.filter(l => l.field !== k); log.push(`drop ${id}.${k}: already filled from an earlier apply file`); }
    for (const [k, v] of Object.entries(SET[id] || {})) if (k in set) { set[k] = v; log.push(`rewrite ${id}.${k}`); }
    for (const [k, pairs] of Object.entries(SUB[id] || {})) for (const [a, b] of pairs) { const before = JSON.stringify(set[k]); if (typeof set[k] === "string") set[k] = set[k].replace(a, b); else if (Array.isArray(set[k])) set[k] = set[k].map(x => typeof x === "string" ? x.replace(a, b) : x); if (k in set && JSON.stringify(set[k]) === before) throw new Error(`${id}.${k}: reword did not match`); }
    // a figure nobody could tie to the route's own ledger is not written
    for (const k of ["gain_ft", "dist_km"]) if (k in set && !ledger.some(l => l.field === k)) { delete set[k]; log.push(`drop ${id}.${k}: no ledger entry`); }
    if (!Object.keys(set).length) continue;
    merged[id] = { area: e.area, set, ledger, review: e.review };
  }
}
fs.writeFileSync(`${DIR}/${out}`, JSON.stringify(merged, null, 1));
console.log(log.join("\n"));
console.log(`${Object.keys(merged).length} routes, ${Object.values(merged).reduce((a, e) => a + Object.keys(e.set).length, 0)} fields -> ${DIR}/${out}`);
