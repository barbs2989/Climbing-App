// THE DATA TEAM'S FIELD LIST: every route and area field the team researches and reviews, and how each is handled.
//
// Owner, 2026-12-26: "i would like the agents to research and review all fields", for every state, province and
// discipline. What each field HOLDS is docs/codebase/section-rules.md (the rules of record; `holds` below is the
// one line an agent is briefed with). Whether it may LOCK is scripts/lib/research-ledger.mjs: a field in NEVER_LOCK
// can never be declared lockable here (selftest).
//
//   on       route | area            where the column lives (a crag's walk-in, parking and season are the AREA's)
//   shape    grade | int | num | text | desc | prose | window | months | list | object | rows
//            `desc` is a short descriptive line: the researcher returns terse facts and the Writer phrases it.
//   lock     fact      two independent publishers agree (or one, for `single` fields, when the others were tried)
//            official  one land-manager / agency page, expires in 12 months
//            road      one official page, expires within 92 days (EXPIRY_MAX_DAYS)
//            never     evidence is recorded, the field stays open (owner, 2026-11-18)
//   write    enrich      a `set` column of enrich:apply
//            enrich-key  a top-level key of an enrich:apply entry (it has its own checks there)
//            job         a routes column through runDataJob
//            area        an areas column through runDataJob
//            owner       a classification (grade family, aspect): reported with its evidence, never written by the team
//            open-data   a position: placed by the open-data pass (route-waypoints-and-tracks), not by web research
//   focus    crag | mountain | official   which researcher takes it
//   disc     all | crag | rock | boulder | sport | mountain | roped | multi   which climbs it is relevant to
//   safety   a wrong value can hurt someone: always read by the Reviewer unless two independent publishers agree
//   single   may lock at the one-source tier (owner: MP alone locks grade / length / pitches / bolts / anchor / rack)
//   tol      how two sources agree: same | pct10 | ft20 | window | names (the same people, however spelled)

import { NEVER_LOCK } from "../lib/research-ledger.mjs";
import { fieldScope, scopeCtx } from "../../lib/fieldScope.js";
import { oneRopeErrors, nonRackSentences } from "../lib/rope-and-rack-rules.mjs";

const F = (key, on, section, shape, lock, write, focus, disc, holds, o = {}) => ({ key, on, section, shape, lock, write, focus, disc, holds, ...o });

export const FIELDS = [
  // ── header and facts ──────────────────────────────────────────────────────────────────────────────────────────
  F("grade", "route", "header", "grade", "fact", "owner", "crag", "all", "The grade and nothing else (5.10b, V4, WI3, Class 3). No parenthesis, no sentence.", { single: true, tol: "same" }),
  F("rock_grade", "route", "header", "grade", "fact", "owner", "mountain", "mountain", "The rock grade of a mountain route (5.6). Not a scramble's class.", { tol: "same" }),
  F("ice_grade", "route", "header", "grade", "fact", "owner", "mountain", "mountain", "The ice grade: WI for waterfall ice, AI for alpine ice (WI3, AI2). An M grade for mixed ground rides beside it (WI4 M5). No slope in brackets: the angle is max_angle.", { tol: "same" }),
  F("alpine_grade", "route", "header", "grade", "fact", "owner", "mountain", "mountain", "The FRENCH alpine grade only: F, PD, AD, D, TD or ED, with + or -. A roman numeral (Grade III) is the commitment grade, not this.", { tol: "same" }),
  F("aid_grade", "route", "header", "grade", "fact", "owner", "crag", "all", "The aid grade (A2, C1), kept apart from the free grade.", { tol: "same" }),
  F("commitment", "route", "header", "grade", "fact", "owner", "mountain", "multi", "The commitment grade as a bare roman numeral (IV, III+, IV-V). No word Grade.", { tol: "same" }),
  F("aspect", "route", "header", "text", "fact", "owner", "crag", "all", "Compass letters the line faces (N, SW, N/NW).", { tol: "same", max: 8 }),
  F("face", "route", "header", "text", "never", "job", "mountain", "mountain", "The face or feature of the peak the route climbs (North Face, Southwest Ridge). A canyon's side is where the climb is, not what it faces: that is location.", { tol: "same", max: 80 }),
  F("glacier_travel", "route", "header", "text", "fact", "owner", "mountain", "mountain", "Does the usual line cross a glacier: yes or no. Decides whether a walk-up is roped. Re-checked, never filled by the team.", { tol: "same", max: 3 }),
  F("snow_in_season", "route", "header", "text", "fact", "owner", "mountain", "mountain", "Is the usual line on snow in its season: yes or no. Re-checked, never filled by the team.", { tol: "same", max: 3 }),
  F("pitches", "route", "header", "int", "fact", "job", "crag", "roped", "Whole number of pitches for the start most parties use, 1 or more.", { single: true, tol: "same", min: 1, max: 60 }),
  F("length_m", "route", "header", "int", "fact", "job", "crag", "all", "Length of the climbing in METRES, a whole number.", { single: true, tol: "pct10", min: 2, max: 3000 }),
  F("bolts", "route", "header", "int", "fact", "job", "crag", "sport", "Count of protection bolts, not counting the anchor.", { single: true, tol: "same", min: 1, max: 60 }),
  F("prot_rating", "route", "header", "text", "fact", "job", "crag", "rock", "The protection rating (G, PG, PG-13, R, X).", { tol: "same", max: 6 }),
  F("fa", "route", "header", "text", "fact", "enrich", "crag", "all", "First ascent of THIS ROUTE: names only. A peak's first ascent is not the route's.", { tol: "names", max: 160 }),
  F("ffa", "route", "header", "text", "fact", "job", "crag", "rock", "First FREE ascent: names only.", { tol: "names", max: 160 }),
  F("fwa", "route", "header", "text", "fact", "job", "mountain", "mountain", "First WINTER ascent: names only.", { tol: "names", max: 160 }),
  F("season", "route", "header", "window", "fact", "enrich", "mountain", "mountain", "A month window that fits the header (Jul-Sep, Jun-early Aug). No sentence, no brackets, no full stop.", { tol: "window", max: 24 }),
  F("location", "route", "header", "desc", "never", "job", "crag", "all", "Where the line starts on its wall, in words a climber at the base can use, 160 characters or fewer. Not the area path, not directions.", { max: 160 }),
  F("crux", "route", "header", "desc", "never", "job", "crag", "all", "Where the crux is (bulge above the third bolt). Not a grade.", { max: 160 }),
  F("rock", "route", "header", "text", "fact", "job", "crag", "all", "The rock type, one or two words (granite, sandstone).", { tol: "same", max: 40 }),
  F("anchor", "route", "header", "text", "fact", "job", "crag", "rock", "The anchor at the top, 80 characters or fewer (2 bolts with chains). No advice to inspect it.", { single: true, tol: "same", max: 80, safety: true }),
  F("fixed_gear", "route", "header", "text", "fact", "job", "crag", "rock", "Fixed gear on the line other than protection bolts and the anchor (two fixed pins at the crux), 160 characters or fewer.", { tol: "same", max: 160, safety: true }),
  F("sun", "route", "header", "desc", "never", "job", "crag", "crag", "When this line gets sun and shade, as a fact (morning sun, shade after 1 pm).", { max: 120 }),
  F("wet", "route", "header", "desc", "never", "job", "crag", "crag", "How it behaves after rain, as a fact (seeps for two days after rain).", { max: 120 }),
  F("rock_quality", "route", "header", "desc", "never", "job", "crag", "crag", "The rock on this line as a fact, when two sources say it.", { max: 120 }),
  F("landing", "route", "header", "desc", "never", "job", "crag", "boulder", "The landing as it is (flat dirt; sloping, rocks to the left).", { max: 120, safety: true }),
  F("pads", "route", "header", "int", "fact", "job", "crag", "boulder", "How many pads the problem is usually climbed with.", { tol: "same", min: 1, max: 12 }),
  F("start_type", "route", "header", "text", "fact", "job", "crag", "boulder", "ONE word: Sit or Stand, and only when a page says so. It shows as a short Start figure and the edit form offers those two. The starting HOLDS are not this field: they belong in beta.", { tol: "same", max: 5, oneOf: ["Sit", "Stand"] }),
  F("max_angle", "route", "header", "int", "fact", "job", "mountain", "mountain", "Steepest slope in degrees.", { tol: "same", min: 0, max: 95 }),
  F("high_point_ft", "route", "header", "int", "fact", "job", "mountain", "mountain", "The high point in FEET: the published official figure.", { tol: "ft20", min: 0, max: 20400 }),
  F("gain_ft", "route", "header", "int", "fact", "enrich", "mountain", "mountain", "PUBLISHED total climb in FEET, car to top. Never computed by us.", { tol: "pct10", min: 0, max: 16000 }),
  F("approach_loss_ft", "route", "header", "int", "fact", "enrich", "mountain", "mountain", "PUBLISHED downhill on the way in, FEET.", { tol: "pct10", min: 0, max: 8000 }),
  F("return_gain_ft", "route", "header", "int", "fact", "enrich", "mountain", "mountain", "PUBLISHED uphill on the way back, FEET.", { tol: "pct10", min: 0, max: 8000 }),
  F("dist_km", "route", "header", "num", "fact", "enrich", "mountain", "mountain", "ONE-WAY distance car to top in KILOMETRES. A round-trip figure is halved by the researcher, who says so.", { tol: "pct10", min: 0.1, max: 120 }),
  // ── overview, beta, breakdown ─────────────────────────────────────────────────────────────────────────────────
  F("overview", "route", "overview", "prose", "never", "enrich", "crag", "all", "What the route is and why it is climbed: character, line, setting. Two to five sentences. No directions, rack, permits, descent or pitch list; a whole-route figure, if one is given, must equal the route's own figure."),
  F("beta", "route", "beta", "prose", "never", "enrich", "crag", "all", "How the climbing goes: moves, crux, rests, route-finding ON the climb. Not a pitch-by-pitch list. The approach, the descent, the rack and where to camp each have their own field; on a single pitch, how you lower off stays here."),
  F("pitch_detail", "route", "beta", "rows", "never", "enrich-key", "crag", "multi", "One row per pitch, or per SECTION on a scramble or snow route: {pitch (its number), grade (30 characters or fewer; the class on a scramble), lengthM (a number), notes (required), anchor (the anchor's type), belay (where the station is), bolts (a whole number), crux, style}. A section row adds kind: 'section'."),
  // ── getting there, approach ───────────────────────────────────────────────────────────────────────────────────
  F("road", "route", "getting-there", "object", "road", "enrich", "official", "mountain", "The access road: {name, status, seasonalGate, driveNote}. A closure carries the date it ends.", { keys: ["name", "status", "seasonalGate", "driveNote"] }),
  F("approach_logistics", "route", "getting-there", "object", "fact", "open-data", "mountain", "mountain", "Trailhead name, directions to it, the pass to park. Holds a position."),
  F("waypoints", "route", "getting-there", "rows", "fact", "open-data", "mountain", "all", "Pins: trailhead, junctions, water, camps, base, summit."),
  F("approach", "route", "approach", "prose", "never", "enrich", "mountain", "mountain", "Trailhead to the base or high camp, in travel order, with junctions and landmarks. Not the drive, not the climbing.", { safety: true }),
  F("approach_variants", "route", "approach", "rows", "never", "enrich-key", "mountain", "mountain", "Each way in as its own entry: {name, season (why you would pick this way), hours, gainFt, notes, baseFinding, hazards[], primary}. Exactly one entry is primary."),
  // ── descent, rappels ──────────────────────────────────────────────────────────────────────────────────────────
  F("descent_text", "route", "descent", "prose", "never", "enrich", "crag", "multi", "How to get down from the top to the base or the trail.", { safety: true }),
  F("rappel_detail", "route", "descent", "rows", "never", "enrich-key", "crag", "multi", "One row per rappel: {n (its number), lengthM (a number), anchor, station, hazards[], pull, notes}. Describes ONE rope only.", { safety: true }),
  F("rappels", "route", "descent", "prose", "fact", "enrich", "crag", "multi", "The rappels in a sentence. ONE rope only, one answer for the route. Never parsed for a count.", { safety: true }),
  F("rappel_count_note", "route", "descent", "desc", "fact", "enrich", "crag", "multi", "A short note on how many rappels and why it varies. ONE rope only.", { max: 200, safety: true }),
  // ── gear, rack, rope ──────────────────────────────────────────────────────────────────────────────────────────
  F("detailed_rack", "route", "gear", "prose", "never", "job", "crag", "roped", "Only the gear THIS route asks for, unusual in kind or quantity. No generic kit.", { blankWith: ["rack_items", "rack", "gear", "pro_needs"] }),
  F("rope_length_m", "route", "gear", "int", "fact", "job", "crag", "roped", "Rope length a source states for this route, METRES. Never derived from route length.", { tol: "same", min: 20, max: 100, safety: true }),
  F("rope_type", "route", "gear", "text", "fact", "job", "crag", "roped", "Single, doubles or twins, as a source states.", { tol: "same", max: 40 }),
  F("rope_note", "route", "gear", "desc", "never", "job", "crag", "roped", "Ropework only: the rope length that works, whether pitches link, simul-climbing, when a rope is used on a glacier. ONE rope answer for the route.", { max: 240, safety: true }),
  F("what_to_bring", "route", "gear", "list", "never", "job", "mountain", "mountain", "Route-specific items only (permit to carry, wag bag, glacier glasses). The app adds the standard kit."),
  // ── camping ───────────────────────────────────────────────────────────────────────────────────────────────────
  F("bivy", "route", "camping", "rows", "never", "enrich-key", "mountain", "mountain", "One entry per place a party sleeps: {name, role, type, elev, capacity, water, permit, notes, why}. capacity, water and permit are short values, not paragraphs."),
  // ── access, permits ───────────────────────────────────────────────────────────────────────────────────────────
  F("access", "route", "access", "object", "official", "job", "official", "all", "{land_manager (agency and unit), permitZone (the permit area's NAME or null), closures (the recurring closure pattern)}.", { keys: ["land_manager", "permitZone", "closures"] }),
  F("permit", "route", "access", "desc", "official", "job", "official", "all", "What a visiting climber must hold or pay to climb here: a permit, pass, reservation or fee, and a fee carries its YEAR. Not the rules for placing bolts, not an event permit, and no hazards.", { max: 240 }),
  // ── season, conditions ────────────────────────────────────────────────────────────────────────────────────────
  F("seasonal_guidance", "route", "season", "object", "never", "job", "mountain", "mountain", "{optimalWindow: the window in words, one line}.", { keys: ["optimalWindow"] }),
  F("best_season", "route", "season", "prose", "never", "job", "mountain", "mountain", "One or two sentences on WHY the best window is what it is. Nothing a forecast answers."),
  // ── hazards ───────────────────────────────────────────────────────────────────────────────────────────────────
  F("obj_haz", "route", "hazards", "list", "never", "job", "mountain", "mountain", "Objective hazards of THIS route, each with where it is (rockfall in the gully below the notch).", { safety: true }),
  F("hazards", "route", "hazards", "list", "never", "enrich", "crag", "all", "Hazards of THIS route and where. No one-word generics.", { safety: true }),
  F("watch_out", "route", "hazards", "list", "never", "enrich", "crag", "all", "Mistakes parties actually make on this route, each one specific."),
  F("seasonal_hazards", "route", "hazards", "object", "never", "owner", "mountain", "mountain", "How the hazards change through the season: {exposure, crevasses, weather, avalanche}. Nested; not filled by the team.", { keys: ["exposure", "crevasses", "weather", "avalanche"], safety: true }),
  // ── emergency ─────────────────────────────────────────────────────────────────────────────────────────────────
  F("emergency", "route", "emergency", "object", "official", "job", "official", "mountain", "{sheriffDispatch, rangerStation, county, nearestHospital, notes (such as where cell service ends)}: each number read off an official page.", { keys: ["sheriffDispatch", "rangerStation", "county", "nearestHospital", "notes"], safety: true }),
  F("comms", "route", "emergency", "prose", "never", "job", "mountain", "mountain", "Where a phone works on the route and where it does not."),
  // ── trip plan, partners, crowds ───────────────────────────────────────────────────────────────────────────────
  // The app stores these three as OBJECTS its screens read key by key (lib/objKeys.js). Four cells were written as
  // plain sentences on 2026-12-26 and set back to blank the same day. timing is a figure with ONE source (the
  // planner), and seasonal_hazards is nested (weather, avalanche by month): neither is the team's to fill.
  F("timing", "route", "plan", "object", "never", "owner", "mountain", "mountain", "PUBLISHED times: {totalHrs, approachTimeHrs, summitTimeHrs, descentTimeHrs, recommendedStart}. Not filled by the team.", { keys: ["totalHrs", "approachTimeHrs", "summitTimeHrs", "descentTimeHrs", "recommendedStart"] }),
  F("pro_tips", "route", "plan", "list", "never", "enrich", "crag", "all", "Tips specific to this route that a source gives."),
  F("crowds", "route", "plan", "object", "never", "job", "crag", "all", "{estimatePerSeason (parties in a season, in a few words), peakTraffic (the busiest times), solitudeRating (a number 1 to 5: 5 alone, 1 queues)}.", { keys: ["estimatePerSeason", "peakTraffic", "solitudeRating"] }),
  // ── area pages (once per crag or peak; every climb there shows it) ────────────────────────────────────────────
  F("blurb", "area", "area", "prose", "never", "area", "crag", "all", "What the place is, two to four sentences."),
  F("rock", "area", "area", "text", "fact", "area", "crag", "all", "The area's rock type, one or two words.", { tol: "same", max: 40 }),
  F("season_months", "area", "area", "months", "fact", "area", "crag", "all", "The months the area is climbed, as numbers 1 to 12.", { tol: "window" }),
  F("elevation_ft", "area", "area", "int", "fact", "area", "crag", "all", "Elevation of the crag or summit in FEET.", { tol: "ft20", min: -300, max: 20400 }),
  F("parking_name", "area", "area", "text", "fact", "area", "crag", "all", "The name of the parking area or trailhead.", { tol: "same", max: 120 }),
  F("parking_note", "area", "area", "desc", "never", "area", "crag", "all", "What to know about parking: size, fee or pass, when it fills. No coordinates.", { max: 300 }),
  F("approach", "area", "area", "prose", "never", "area", "crag", "all", "The walk from the parking to the crag, in travel order, 600 characters or fewer.", { max: 600 }),
  F("approach_min", "area", "area", "int", "fact", "area", "crag", "all", "The walk-in in MINUTES, as a source states it.", { tol: "pct10", min: 0, max: 600 }),
  F("avy_zone", "area", "area", "text", "official", "area", "official", "mountain", "The avalanche forecast zone's NAME only.", { max: 50 }),
  F("parent_peak", "area", "area", "text", "fact", "area", "mountain", "mountain", "The peak this feature belongs to, by name.", { tol: "same", max: 120 }),
];

// Facts few publishers state for ONE climb. A researcher takes one when a page it already has open states it, and
// never searches for it: the sport fill (2026-12-17) confirmed 10.6% of what it asked for, most of the waste here.
const RARE = new Set(["sun", "wet", "rock_quality", "crowds", "pro_tips", "watch_out", "rope_type", "rope_note", "pads", "landing"]);
for (const f of FIELDS) if (f.on === "route" && RARE.has(f.key)) f.rare = true;

const BY_KEY = new Map(FIELDS.map((f) => [f.on + ":" + f.key, f]));
/** The registry entry for a field of a route ("route") or an area ("area"). A dotted key (access.landManager) resolves to its object. */
export const fieldOf = (on, key) => BY_KEY.get(on + ":" + String(key).split(".")[0]) || null;

const CRAG = ["trad", "sport", "toprope", "aid", "bouldering"], ROCK = ["trad", "sport", "toprope", "aid"];
const MOUNTAIN = ["alpine", "ice", "mixed", "mountaineering", "scrambling"];

// WHICH FIELDS A CLIMB HAS IS THE APP'S RULE, NOT THE TEAM'S (lib/fieldScope.js: the one rule the edit sheet and
// the route page share). The registry kept its own gating until 2026-12-26, and an audit found it wrong in fifteen
// places: no descent or route sections on a scramble or a walk-up, bolts on sport only, a rack on sport, emergency
// details on mountain routes only, a first free ascent on sport. A field named here is offered exactly where the
// page draws it. NARROW keeps the team's tighter gate on top, for a field a crag climb takes from its crag.
const SCOPE = {
  grade: "grade", rock_grade: "rockGrade", ice_grade: "iceGrade", alpine_grade: "alpineGrade", aid_grade: "aidGrade", commitment: "commit",
  aspect: "aspect", face: "face", pitches: "pitchCount", length_m: "length", bolts: "bolts", prot_rating: "protRating", fa: "fa", ffa: "ffa", fwa: "fwa",
  season: "season", location: "location", crux: "crux", rock: "rock", anchor: "anchor", fixed_gear: "fixedGear", sun: "sun", wet: "wet", rock_quality: "rockQuality",
  landing: "landing", pads: "pads", start_type: "startType", max_angle: "angle", high_point_ft: "highPointFt", gain_ft: "gain", approach_loss_ft: "loss",
  return_gain_ft: "loss", dist_km: "dist", overview: "overview", beta: "beta", pitch_detail: "pitchDetail", road: "road", approach_logistics: "approachLogistics",
  waypoints: "waypoints", approach: "approach", approach_variants: "approachVariants", descent_text: "descentText", rappel_detail: "rappelDetail", rappels: "rap",
  rappel_count_note: "rappelCountNote", detailed_rack: "rack", rope_length_m: "ropeLen", rope_type: "ropeType", rope_note: "ropeNote", what_to_bring: "whatToBring",
  bivy: "bivy", access: "access", permit: "permit", seasonal_guidance: "seasonalGuidance", best_season: "bestSeason", obj_haz: "objHaz", hazards: "haz",
  watch_out: "watchOut", seasonal_hazards: "seasonalHazards", emergency: "emergency", comms: "comms", timing: "timing", pro_tips: "proTips", crowds: "crowds",
  glacier_travel: "glacierTravel", snow_in_season: "snowInSeason",
};
const NARROW = new Set(["season", "approach", "seasonal_guidance", "road"]);
const FT_PER_M = 3.28084;
const filled = (v) => !blank(v);
/** The climb as the app's rule reads it, from a `routes` row (or the little a caller knows: a discipline, a pitch count). */
export function scopeOf(t) {
  const cat = String(t.discipline || "").toLowerCase().replace(/[^a-z]/g, "");
  const route = { ...t, discipline: cat, routeFt: t.length_m ? t.length_m * FT_PER_M : 0, pitchDetail: t.pitch_detail, iceGrade: t.ice_grade, alpineGrade: t.alpine_grade,
    rockGrade: t.rock_grade, glacierTravel: t.glacier_travel, snowInSeason: t.snow_in_season, descentText: t.descent_text, rappelDetail: t.rappel_detail,
    rappelCountNote: t.rappel_count_note, proTips: t.pro_tips, bestSeason: t.best_season, approachVariants: t.approach_variants, ropeNote: t.rope_note,
    ropeLengthM: t.rope_length_m, ropeType: t.rope_type, rack: t.detailed_rack, _dbArea: { id: t.area_id || "area", areaType: "crag" } };
  const ctx = scopeCtx(route, cat);
  // What the row stores, under the app's own key for it: a field kept "where one is stored" stays re-checkable.
  for (const [col, k] of Object.entries(SCOPE)) if (filled(t[col])) ctx.has[k] = true;
  return ctx;
}
/** Is this field drawn for this climb at all? (A boulder has no rappels; a scramble is never roped and has no rack.) */
export function relevant(f, t) {
  const d = String(t.discipline || "").toLowerCase().replace(/[^a-z]/g, ""), p = Number(t.pitches || 0);
  const mountain = MOUNTAIN.includes(d), unroped = d === "scrambling" || d === "mountaineering" || d === "bouldering";
  const own = () => {
    switch (f.disc) {
      case "all": return true;
      case "crag": return CRAG.includes(d);
      case "rock": return ROCK.includes(d);
      case "sport": return d === "sport";
      case "boulder": return d === "bouldering";
      case "mountain": return mountain;
      case "roped": return !unroped;
      case "multi": return !unroped && (mountain || p > 1);
      default: return false;
    }
  };
  if (f.on !== "route" || !SCOPE[f.key]) return own();
  // No RACK card on a Class 1-3 route that crosses no glacier (the standing rule; the app's sheet still offers the editor).
  if (f.key === "detailed_rack" && scopeOf(t).noRope) return false;
  return fieldScope(SCOPE[f.key], scopeOf(t)) && (!NARROW.has(f.key) || own());
}

/** Nothing stored? Filler sentences are the caller's to strip first (lib/fillerText.js). */
export const blank = (v) => v == null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length);

/** The Writer phrases it (a sentence, a list, a table); a plain value is published as the fact found. */
export const needsWriter = (f) => ["prose", "desc", "list", "rows"].includes(f.shape);

/** Does a value fit the field's shape? Returns a list of problems. enrich:apply and runDataJob still do their own checks. */
// A writer's pitch list is in climbing order. When NO row carries a number, the order is the number; when only
// some do, the list is left alone for the shape check to refuse (a half-numbered list may have a gap in it).
export function numberPitches(v) {
  if (!Array.isArray(v) || !v.length || v.some((r) => !r || typeof r !== "object" || Array.isArray(r) || r.pitch != null || r.n != null)) return v;
  return v.map((r, i) => ({ pitch: i + 1, ...r }));
}

export function shapeErrors(f, v) {
  const e = [], at = f.key;
  const str = (s, max) => { if (typeof s !== "string" || !s.trim()) e.push(`${at}: needs text`); else if (max && s.length > max) e.push(`${at}: ${s.length} characters, at most ${max}`); };
  if (f.oneOf && !f.oneOf.includes(v)) { e.push(`${at}: one of ${f.oneOf.join(", ")}, got ${JSON.stringify(v)}`); return e; }
  switch (f.shape) {
    case "int": case "num":
      if (typeof v !== "number" || !Number.isFinite(v)) e.push(`${at}: needs a number, got ${JSON.stringify(v)}`);
      else { if (f.shape === "int" && !Number.isInteger(v)) e.push(`${at}: needs a whole number`); if (f.min != null && v < f.min) e.push(`${at}: ${v} is below ${f.min}`); if (f.max != null && v > f.max) e.push(`${at}: ${v} is above ${f.max}`); }
      break;
    case "grade": str(v, 24); if (typeof v === "string" && /[()]|\.\s|\s{2}/.test(v)) e.push(`${at}: a grade holds the grade and nothing else`); break;
    case "window": str(v, f.max || 12); if (typeof v === "string" && /[(.;]/.test(v)) e.push(`${at}: a window is months only, no brackets or sentence`); break;
    case "text": case "desc": str(v, f.max);
      // A researcher's remark about the page is not a value ("anchors on a ledge; type not stated"), and "newly
      // replaced" says when somebody wrote it, not what is up there. Both reached a preview on 2026-12-30.
      if (typeof v === "string" && /\b(?:not (?:stated|given|specified)|unspecified)\b/i.test(v)) e.push(`${at}: a note about the page, not a value`);
      else if (f.key === "anchor" && /\b(?:newly|recently|replaced)\b/i.test(v)) e.push(`${at}: says when the anchor was changed, not what it is`);
      // The EAST wall of a canyon faces WEST, so a canyon's side under the "face" heading reads backwards.
      else if (f.key === "face" && (/\b(?:side|wall|bank)\b.*\b(?:canyon|gorge|valley|creek|river|road|highway)\b/i.test(v) || /^(?:left|right|just)\b/i.test(v))) e.push(`${at}: where the climb is, not the face it is on`);
      break;
    case "prose": str(v, f.max || 2400); break;
    case "months": if (!Array.isArray(v) || !v.length || v.some((m) => !Number.isInteger(m) || m < 1 || m > 12)) e.push(`${at}: needs month numbers 1 to 12`); break;
    case "list": if (!Array.isArray(v) || !v.length || v.some((s) => typeof s !== "string" || !s.trim())) e.push(`${at}: needs a list of sentences`); break;
    case "rows": if (!Array.isArray(v) || !v.length || v.some((r) => !r || typeof r !== "object" || Array.isArray(r))) e.push(`${at}: needs a list of rows`);
      // The apply script refuses a pitch row with no number or no notes; say so here, before the batch reaches it.
      else if (f.key === "pitch_detail") v.forEach((r, i) => {
        if (r.pitch == null && r.n == null) e.push(`${at}: row ${i + 1} has no pitch number`);
        if (!String(r.notes || r.note || "").trim()) e.push(`${at}: row ${i + 1} has no notes`);
        if (r.grade != null && String(r.grade).length > 30) e.push(`${at}: row ${i + 1} grade is longer than 30 characters`);
        if (r.lengthM != null && !(typeof r.lengthM === "number" && r.lengthM > 0 && r.lengthM < 1500)) e.push(`${at}: row ${i + 1} lengthM is not a number of metres`);
        if (r.bolts != null && !Number.isInteger(r.bolts)) e.push(`${at}: row ${i + 1} bolts is not a whole number`);
      });
      // The apply script skips a route whose ways in carry two primary marks.
      else if (f.key === "approach_variants" && v.filter((r) => r.primary).length > 1) e.push(`${at}: more than one way in is marked primary`);
      else if (f.key === "rappel_detail") v.forEach((r, i) => { if (r.length != null && r.lengthM == null) e.push(`${at}: row ${i + 1} gives length; the key is lengthM`); });
      break;
    case "object":
      if (!v || typeof v !== "object" || Array.isArray(v)) e.push(`${at}: needs an object`);
      else for (const k of Object.keys(v)) if (f.keys && !f.keys.includes(k)) e.push(`${at}: ${k} is not one of ${f.keys.join(", ")}`);
      break;
    default: e.push(`${at}: unknown shape ${f.shape}`);
  }
  // The two rules the daily drift check kept finding broken after a fill run (scripts/lib/rope-and-rack-rules.mjs):
  // the Rappels section describes one rope only, and Rack holds protection only. Refused here, before a batch is
  // written, with the audits' own tests, so what the team may store and what the audit fails are one question.
  if (f.key === "rappel_detail" || f.key === "rappels" || f.key === "rappel_count_note") for (const x of oneRopeErrors({ [f.key]: v })) e.push(`${at}: ${x}`);
  if (f.key === "detailed_rack") for (const s of nonRackSentences(v)) e.push(`${at}: "${s}" names gear that is not rack; it belongs in what_to_bring or the beta, or is left out`);
  return e;
}

/** Problems in the registry itself (selftest, check:data-team). `columns` = { route: Set, area: Set } read from SUPABASE_SCHEMA.sql. */
export function registryErrors(columns) {
  const e = [], seen = new Set();
  for (const f of FIELDS) {
    const id = f.on + ":" + f.key;
    if (seen.has(id)) e.push(`${id} is listed twice`);
    seen.add(id);
    if (columns && !columns[f.on].has(f.key)) e.push(`${id} is not a column of ${f.on === "route" ? "routes" : "areas"}`);
    if (f.on === "route" && f.lock !== "never" && NEVER_LOCK.has(f.key)) e.push(`${id} is declared lockable, but the owner's rule says it never locks`);
    if (f.safety && f.single && f.key !== "anchor") e.push(`${id}: a safety field may not lock from one source`);
    if (f.on === "area" && f.write !== "area") e.push(`${id}: an area field is written through the area path`);
    if (f.on === "route" && f.write === "area") e.push(`${id}: a route field cannot be written through the area path`);
    if (f.shape === "object" && !f.keys && f.write !== "open-data") e.push(`${id}: an object field names its keys`);
  }
  return e;
}
