// Rappel and descent lines that were wrong, or left out the part that keeps you safe, found while drafting d600-d752.
// Each was re-read against the route's full text. "was" must still be the live value, or the row is left alone.
// Most came from the earlier rappel-section-gap job. Usage (DB slot held): node audits/pitch-gap/fix-rappel-safety-lines.mjs [--apply]
import { runDataJob } from "../../scripts/lib/data-job.mjs";
import { requireServiceKey, selectAllIn } from "../../scripts/lib/supabase-env.mjs";
const TWO = "A single rope does not reach the stations on this descent, and no single-rope stations are recorded.";
const R = "rappels", D = "descent_text";
const FIX = [
  ["pa_metamorphosis", R, "Rappel from a big evergreen about 15 feet back from the top edge, probably already slung.",
    "Two rappels with a 60 m rope: from a big evergreen about 15 feet back from the top edge, then from the bolted belay. Bring webbing, as you cannot count on any being on the tree."],
  ["qc_15_droite_prisonnier_d_azkaban", R, "A rappel on a 60 meter rope is possible by going right.",
    "To rappel the 33 m second pitch on a 60 m rope, move over to the right."],
  ["ut_sparkling_touch", R, "Two rappels down the route.", TWO],
  ["co_east_gully", R, "Reverse the route, rappelling from stations below the summit; downclimbing the easy parts lets one rope suffice.",
    "Four rappels with a single 60 m rope get you back to the start of the climb."],
  ["ca_l_the_chapel_wall_36_chambers", R, "One rappel on a single rope, or go on foot by the 4 mile trail.",
    "Walk uphill and join the 4 mile trail, or rappel the whole route with a single 70 m rope. The third pitch is 40 m, more than half that rope, so it may not go in one rappel."],
  ["ut_the_standard_thumb", R, "Three rappels of roughly 100, 65 and 85 ft down the east then south sides, with gully and slab walking between.",
    "Four rappels with a 70 m rope from bolted stations, with slabs and gullies to scramble down in between. The second is a full 35 m, so knot the rope ends."],
  ["co_espresso", R, "Rappel the Black Wall, then walk north to a wide shelf reached by a fourth-class chimney.",
    "The rappels are on the way in: go down the usual Black Wall rappel route, then scramble north along the base of the wall to the start."],
  ["wa_web_mountain_crags_mossy_ridge", D, "Plan a route-specific multi-pitch descent; verify anchors and rope length before starting.",
    "Hike from the top of the ridge up to the Ira Spring connector trail, follow it east to the trailhead, then walk down the road to the second drainage, where a trail drops to the car."],
  ["ab_above_the_hole_in_the_wall_cave_gravitational_wave", R, "Rappel with a 70 m rope, or traverse left and hike off toward the Mt Cory scramble.",
    "Rappel with a 70 m rope, or traverse left and hike off toward the Mt Cory scramble. Two pitches are 35 m, all of half that rope, so knot the ends."],
  ["ny_sugarloaf_inca_roads", R, "Rappel on a single 70m rope.",
    "Rappel the route on a single 70 m rope. The third pitch is about 43 m, more than half that rope, so it may not go in one rappel; knot the ends."],
  ["az_seeing_is_believing", R, "Rappel from the two-bolt anchor by a tree on the northwest face, just below the top.", TWO],
  ["az_the_hurricane", R, "From the top, rappel from the fixed anchor to the neighbouring route's anchor, or walk left to that route's three-bolt rappel anchor.", TWO],
  ["ca_double_down", R, "Two rappels on a single rope, then an easy scramble down third-class ground.",
    "Two rappels on a single 70 m rope, then an easy scramble down third-class ground. A single 60 m rope is not long enough."],
  ["ca_au_five_and_dime_cliff_squeeze_me", R, "A single long rope reaches the ground from the top anchors, which are bolted with stainless rings.",
    "A single 70 m rope reaches the ground from the top anchors, which are bolted with stainless rings. Knot the rope ends."],
  ["nv_upper_case_carpetbagger", R, "Rappel with a single rope.",
    "Walk off to the north along sparse cairns, exposed in places, to the terrace system, then take one of the descents from there."],
  ["on_3_ice_palace_professional_business_men", R, "You can rappel from two bolts at the lip instead of climbing the last 10 m.", TWO],
  ["wv_ecstasy_junior", R, "Two rappels from trees down the route, on a 60 m rope.",
    "None. Walk off through a slot and north to Luncheon Ledge, which is the safer way down."],
  ["wy_6_broken_hearts_drainage_the_stent", R, "Rappel from an ice anchor to the foot of pitch 1.", TWO],
  ["wy_four_bear_towers_cinnabear", R, "A rappel of 30 m from the top of the route.",
    "Two rappels: 20 m from the summit of Gummy Bear Tower, where the route ends, then 30 m from the summit of Cinnabear Tower."],
  ["wy_medicine_bow_peak_area_diamond_central_diamond_express", D, "walk south across easy ground to the Medicine Bow Peak trail",
    "walk about 500 feet west across easy ground to the Medicine Bow Peak trail"],
  ["bc_goat_lake_area_patio_seating", D, "then make short rappels directly back to the pass;", "then rappel directly back to the pass, which a single rope will not reach;"],
];
// Placeholder descent notes on routes whose reviewed rappels line is a walk-off: the note now says that walk-off,
// taken from the LIVE rappels line, which must still begin "None.".
const PLACEHOLDER = "Plan a route-specific multi-pitch descent; verify anchors and rope length before starting.";
const WALK_OFF = [
  "wa_big_snow_mountain_sasquatch_s_breath",
  "wa_black_horse_rock_la_croupe_du_poney",
  "wa_headlight_s_dribble_blue_marmot",
  "wa_the_fin_2_northwest_ridge",
  "wa_canary",
  "wa_e_civil_wall_public_transit_extension",
  "wa_full_or_nearly_wall_routes_river_of_deceit",
  "wa_givler_s_crack",
  "wa_little_beacon_rock_hadley_grove",
  "wa_pleasure_cruise",
  "wa_rainy_creek_wall_pfizer",
  "wa_the_steamboat_captain_s_dream",
  "wa_in_depth",
  "wa_tim_s_pond_wall",
  "wa_nw_buttress",
  "wa_sw_buttress",
  "wa_unknown_24",
  "wa_steppin_out",
  "wa_waiting_for_the_phil",
  "wa_east_gibralter_southwest_arete",
  "wa_valhalla_space_goat",
  "wa_saints",
  "wa_west_face_7_beth_priestley_memorial_route",
  "wa_fuggs_falls_2_fuggs_falls",
];
const rows = await selectAllIn("routes", "id,name,area_id,rappels,descent_text", "id", [...new Set([...FIX.map((f) => f[0]), ...WALK_OFF])], { key: requireServiceKey() });
const plan = [];
for (const [id, col, was, now] of FIX) {
  const r = rows.find((x) => x.id === id), live = r?.[col] || "";
  const partial = col === D && live !== was && live.split(was).length === 2;
  if (live !== was && !partial) { console.log(`LEFT ALONE ${id} ${col}: live value is ${JSON.stringify(live).slice(0, 160)}`); continue; }
  plan.push({ id, expect: { name: r.name, area_id: r.area_id, [col]: r[col] }, set: { [col]: partial ? live.replace(was, now) : now } });
}
for (const id of WALK_OFF) {
  const r = rows.find((x) => x.id === id);
  if (r?.[D] !== PLACEHOLDER || !/^None\. \S/.test(r[R] || "")) { console.log(`LEFT ALONE ${id}: placeholder or walk-off line not as expected`); continue; }
  plan.push({ id, expect: { name: r.name, area_id: r.area_id, [D]: r[D], [R]: r[R] }, set: { [D]: r[R].slice(6) } });
}
console.log(`${plan.length} of ${FIX.length + WALK_OFF.length} lines match the live value`);
await runDataJob({ job: "fix-rappel-safety-lines", plan });
