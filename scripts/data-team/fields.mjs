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

const F = (key, on, section, shape, lock, write, focus, disc, holds, o = {}) => ({ key, on, section, shape, lock, write, focus, disc, holds, ...o });

export const FIELDS = [
  // ── header and facts ──────────────────────────────────────────────────────────────────────────────────────────
  F("grade", "route", "header", "grade", "fact", "owner", "crag", "all", "The grade and nothing else (5.10b, V4, WI3, Class 3). No parenthesis, no sentence.", { single: true, tol: "same" }),
  F("rock_grade", "route", "header", "grade", "fact", "owner", "mountain", "mountain", "The rock grade of a mountain route (5.6). Not a scramble's class.", { tol: "same" }),
  F("ice_grade", "route", "header", "grade", "fact", "owner", "mountain", "mountain", "The ice grade (WI3, AI2).", { tol: "same" }),
  F("alpine_grade", "route", "header", "grade", "fact", "owner", "mountain", "mountain", "The overall alpine grade (PD, AD+, Grade III).", { tol: "same" }),
  F("aid_grade", "route", "header", "grade", "fact", "owner", "crag", "all", "The aid grade (A2, C1), kept apart from the free grade.", { tol: "same" }),
  F("commitment", "route", "header", "grade", "fact", "owner", "mountain", "multi", "The commitment grade (Grade IV).", { tol: "same" }),
  F("aspect", "route", "header", "text", "fact", "owner", "crag", "all", "Compass letters the line faces (N, SW, N/NW).", { tol: "same", max: 8 }),
  F("pitches", "route", "header", "int", "fact", "job", "crag", "roped", "Whole number of pitches for the start most parties use, 1 or more.", { single: true, tol: "same", min: 1, max: 60 }),
  F("length_m", "route", "header", "num", "fact", "job", "crag", "all", "Length of the climbing in METRES, a number.", { single: true, tol: "pct10", min: 2, max: 3000 }),
  F("bolts", "route", "header", "int", "fact", "job", "crag", "sport", "Count of protection bolts, not counting the anchor.", { single: true, tol: "same", min: 1, max: 60 }),
  F("prot_rating", "route", "header", "text", "fact", "job", "crag", "rock", "The protection rating (G, PG, PG-13, R, X).", { tol: "same", max: 6 }),
  F("fa", "route", "header", "text", "fact", "enrich", "crag", "all", "First ascent of THIS ROUTE: names only. A peak's first ascent is not the route's.", { tol: "names", max: 160 }),
  F("ffa", "route", "header", "text", "fact", "job", "crag", "rock", "First FREE ascent: names only.", { tol: "names", max: 160 }),
  F("fwa", "route", "header", "text", "fact", "job", "mountain", "mountain", "First WINTER ascent: names only.", { tol: "names", max: 160 }),
  F("season", "route", "header", "window", "fact", "enrich", "mountain", "mountain", "A month window that fits the header (Jul-Sep). No sentence.", { tol: "window", max: 12 }),
  F("location", "route", "header", "desc", "never", "job", "crag", "all", "Where the line starts on its wall, in words a climber at the base can use. Not the area path, not directions.", { max: 200 }),
  F("crux", "route", "header", "desc", "never", "job", "crag", "all", "Where the crux is (bulge above the third bolt). Not a grade.", { max: 160 }),
  F("rock", "route", "header", "text", "fact", "job", "crag", "all", "The rock type, one or two words (granite, sandstone).", { tol: "same", max: 40 }),
  F("anchor", "route", "header", "text", "fact", "job", "crag", "rock", "The anchor at the top, 80 characters or fewer (2 bolts with chains). No advice to inspect it.", { single: true, tol: "same", max: 80, safety: true }),
  F("sun", "route", "header", "desc", "never", "job", "crag", "crag", "When this line gets sun and shade, as a fact (morning sun, shade after 1 pm).", { max: 120 }),
  F("wet", "route", "header", "desc", "never", "job", "crag", "crag", "How it behaves after rain, as a fact (seeps for two days after rain).", { max: 120 }),
  F("rock_quality", "route", "header", "desc", "never", "job", "crag", "crag", "The rock on this line as a fact, when two sources say it.", { max: 120 }),
  F("landing", "route", "header", "desc", "never", "job", "crag", "boulder", "The landing as it is (flat dirt; sloping, rocks to the left).", { max: 120, safety: true }),
  F("pads", "route", "header", "int", "fact", "job", "crag", "boulder", "How many pads the problem is usually climbed with.", { tol: "same", min: 1, max: 12 }),
  F("start_type", "route", "header", "text", "fact", "job", "crag", "boulder", "Sit or stand start, and the starting holds if stated.", { tol: "same", max: 80 }),
  F("max_angle", "route", "header", "int", "fact", "job", "mountain", "mountain", "Steepest slope in degrees.", { tol: "same", min: 0, max: 95 }),
  F("high_point_ft", "route", "header", "int", "fact", "job", "mountain", "mountain", "The high point in FEET: the published official figure.", { tol: "ft20", min: 0, max: 20400 }),
  F("gain_ft", "route", "header", "int", "fact", "enrich", "mountain", "mountain", "PUBLISHED total climb in FEET, car to top. Never computed by us.", { tol: "pct10", min: 0, max: 16000 }),
  F("approach_loss_ft", "route", "header", "int", "fact", "enrich", "mountain", "mountain", "PUBLISHED downhill on the way in, FEET.", { tol: "pct10", min: 0, max: 8000 }),
  F("return_gain_ft", "route", "header", "int", "fact", "enrich", "mountain", "mountain", "PUBLISHED uphill on the way back, FEET.", { tol: "pct10", min: 0, max: 8000 }),
  F("dist_km", "route", "header", "num", "fact", "enrich", "mountain", "mountain", "ONE-WAY distance car to top in KILOMETRES. A round-trip figure is halved by the researcher, who says so.", { tol: "pct10", min: 0.1, max: 120 }),
  // ── overview, beta, breakdown ─────────────────────────────────────────────────────────────────────────────────
  F("overview", "route", "overview", "prose", "never", "enrich", "crag", "all", "What the route is and why it is climbed: character, line, setting. Two to five sentences. No statistics, directions, rack, permits, descent or pitch list."),
  F("beta", "route", "beta", "prose", "never", "enrich", "crag", "all", "How the climbing goes: moves, crux, rests, route-finding ON the climb. Not a pitch-by-pitch list."),
  F("pitch_detail", "route", "beta", "rows", "never", "enrich-key", "crag", "multi", "One row per pitch: {pitch, grade, lengthM, notes, anchor, belay, bolts, crux, style}."),
  // ── getting there, approach ───────────────────────────────────────────────────────────────────────────────────
  F("road", "route", "getting-there", "object", "road", "enrich", "official", "mountain", "The access road: {name, status, seasonalGate, driveNote}. A closure carries the date it ends.", { keys: ["name", "status", "seasonalGate", "driveNote"] }),
  F("approach_logistics", "route", "getting-there", "object", "fact", "open-data", "mountain", "mountain", "Trailhead name, directions to it, the pass to park. Holds a position."),
  F("waypoints", "route", "getting-there", "rows", "fact", "open-data", "mountain", "all", "Pins: trailhead, junctions, water, camps, base, summit."),
  F("approach", "route", "approach", "prose", "never", "enrich", "mountain", "mountain", "Trailhead to the base or high camp, in travel order, with junctions and landmarks. Not the drive, not the climbing.", { safety: true }),
  F("approach_variants", "route", "approach", "rows", "never", "enrich-key", "mountain", "mountain", "Each alternate way in as its own entry, one marked primary."),
  // ── descent, rappels ──────────────────────────────────────────────────────────────────────────────────────────
  F("descent_text", "route", "descent", "prose", "never", "enrich", "crag", "multi", "How to get down from the top to the base or the trail.", { safety: true }),
  F("rappel_detail", "route", "descent", "rows", "never", "enrich-key", "crag", "multi", "One row per rappel: length, anchor, station, hazards. Describes ONE rope only.", { safety: true }),
  F("rappels", "route", "descent", "prose", "fact", "enrich", "crag", "multi", "The rappels in a sentence. ONE rope only. Never parsed for a count.", { safety: true }),
  F("rappel_count_note", "route", "descent", "desc", "fact", "enrich", "crag", "multi", "A short note on how many rappels and why it varies.", { max: 200, safety: true }),
  // ── gear, rack, rope ──────────────────────────────────────────────────────────────────────────────────────────
  F("detailed_rack", "route", "gear", "prose", "never", "job", "crag", "roped", "Only the gear THIS route asks for, unusual in kind or quantity. No generic kit.", { blankWith: ["rack_items", "rack", "gear", "pro_needs"] }),
  F("rope_length_m", "route", "gear", "int", "fact", "job", "crag", "roped", "Rope length a source states for this route, METRES. Never derived from route length.", { tol: "same", min: 20, max: 100, safety: true }),
  F("rope_type", "route", "gear", "text", "fact", "job", "crag", "roped", "Single, doubles or twins, as a source states.", { tol: "same", max: 40 }),
  F("rope_note", "route", "gear", "desc", "never", "job", "crag", "roped", "Ropework only: whether pitches link, simul-climbing, when a rope is used on a glacier.", { max: 240, safety: true }),
  F("what_to_bring", "route", "gear", "list", "never", "job", "mountain", "mountain", "Route-specific items only (permit to carry, wag bag, glacier glasses). The app adds the standard kit."),
  // ── camping ───────────────────────────────────────────────────────────────────────────────────────────────────
  F("bivy", "route", "camping", "rows", "never", "enrich-key", "mountain", "mountain", "One entry per place a party sleeps: {name, role, type, elev, capacity, water, permit, notes, why}."),
  // ── access, permits ───────────────────────────────────────────────────────────────────────────────────────────
  F("access", "route", "access", "object", "official", "job", "official", "all", "{landManager (agency and unit), permitZone (the permit area's NAME or null), seasonal (the recurring closure pattern)}.", { keys: ["landManager", "permitZone", "seasonal"] }),
  F("permit", "route", "access", "desc", "official", "job", "official", "all", "What a visiting climber must hold or pay to climb here: a permit, pass, reservation or fee, with its YEAR. Not the rules for placing bolts, and not an event permit.", { max: 240 }),
  // ── season, conditions ────────────────────────────────────────────────────────────────────────────────────────
  F("seasonal_guidance", "route", "season", "object", "never", "job", "mountain", "mountain", "{optimalWindow: the window in words, one line}.", { keys: ["optimalWindow"] }),
  F("best_season", "route", "season", "prose", "never", "job", "mountain", "mountain", "One or two sentences on WHY the best window is what it is. Nothing a forecast answers."),
  // ── hazards ───────────────────────────────────────────────────────────────────────────────────────────────────
  F("obj_haz", "route", "hazards", "list", "never", "job", "mountain", "mountain", "Objective hazards of THIS route, each with where it is (rockfall in the gully below the notch).", { safety: true }),
  F("hazards", "route", "hazards", "list", "never", "enrich", "crag", "all", "Hazards of THIS route and where. No one-word generics.", { safety: true }),
  F("watch_out", "route", "hazards", "list", "never", "enrich", "crag", "all", "Mistakes parties actually make on this route, each one specific."),
  F("seasonal_hazards", "route", "hazards", "prose", "never", "job", "mountain", "mountain", "How the hazards change through the season.", { safety: true }),
  // ── emergency ─────────────────────────────────────────────────────────────────────────────────────────────────
  F("emergency", "route", "emergency", "object", "official", "job", "official", "mountain", "{sheriffDispatch, rangerStation, county, nearestHospital}: each number read off an official page.", { keys: ["sheriffDispatch", "rangerStation", "county", "nearestHospital"], safety: true }),
  F("comms", "route", "emergency", "prose", "never", "job", "mountain", "mountain", "Where a phone works on the route and where it does not."),
  // ── trip plan, partners, crowds ───────────────────────────────────────────────────────────────────────────────
  F("timing", "route", "plan", "desc", "never", "job", "mountain", "mountain", "PUBLISHED times for the route or its legs. Not one party's day.", { max: 240 }),
  F("pro_tips", "route", "plan", "list", "never", "enrich", "crag", "all", "Tips specific to this route that a source gives."),
  F("crowds", "route", "plan", "desc", "never", "job", "crag", "all", "How busy it gets, and when.", { max: 200 }),
  // ── area pages (once per crag or peak; every climb there shows it) ────────────────────────────────────────────
  F("blurb", "area", "area", "prose", "never", "area", "crag", "all", "What the place is, two to four sentences."),
  F("rock", "area", "area", "text", "fact", "area", "crag", "all", "The area's rock type, one or two words.", { tol: "same", max: 40 }),
  F("season_months", "area", "area", "months", "fact", "area", "crag", "all", "The months the area is climbed, as numbers 1 to 12.", { tol: "window" }),
  F("elevation_ft", "area", "area", "int", "fact", "area", "crag", "all", "Elevation of the crag or summit in FEET.", { tol: "ft20", min: -300, max: 20400 }),
  F("parking_name", "area", "area", "text", "fact", "area", "crag", "all", "The name of the parking area or trailhead.", { tol: "same", max: 120 }),
  F("parking_note", "area", "area", "desc", "never", "area", "crag", "all", "What to know about parking: size, fee or pass, when it fills. No coordinates.", { max: 300 }),
  F("approach", "area", "area", "prose", "never", "area", "crag", "all", "The walk from the parking to the crag, in travel order."),
  F("approach_min", "area", "area", "int", "fact", "area", "crag", "all", "The walk-in in MINUTES, as a source states it.", { tol: "pct10", min: 0, max: 600 }),
  F("avy_zone", "area", "area", "text", "official", "area", "official", "mountain", "The avalanche forecast zone's NAME only.", { max: 80 }),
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
/** Is this field drawn for this climb at all? (A boulder has no rappels; a scramble is never roped and has no rack.) */
export function relevant(f, t) {
  const d = String(t.discipline || "").toLowerCase(), p = Number(t.pitches || 0);
  const mountain = MOUNTAIN.includes(d), unroped = d === "scrambling" || d === "mountaineering" || d === "bouldering";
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
  switch (f.shape) {
    case "int": case "num":
      if (typeof v !== "number" || !Number.isFinite(v)) e.push(`${at}: needs a number, got ${JSON.stringify(v)}`);
      else { if (f.shape === "int" && !Number.isInteger(v)) e.push(`${at}: needs a whole number`); if (f.min != null && v < f.min) e.push(`${at}: ${v} is below ${f.min}`); if (f.max != null && v > f.max) e.push(`${at}: ${v} is above ${f.max}`); }
      break;
    case "grade": str(v, 24); if (typeof v === "string" && /[()]|\.\s|\s{2}/.test(v)) e.push(`${at}: a grade holds the grade and nothing else`); break;
    case "window": str(v, f.max || 12); break;
    case "text": case "desc": str(v, f.max); break;
    case "prose": str(v, 2400); break;
    case "months": if (!Array.isArray(v) || !v.length || v.some((m) => !Number.isInteger(m) || m < 1 || m > 12)) e.push(`${at}: needs month numbers 1 to 12`); break;
    case "list": if (!Array.isArray(v) || !v.length || v.some((s) => typeof s !== "string" || !s.trim())) e.push(`${at}: needs a list of sentences`); break;
    case "rows": if (!Array.isArray(v) || !v.length || v.some((r) => !r || typeof r !== "object" || Array.isArray(r))) e.push(`${at}: needs a list of rows`);
      // The apply script refuses a pitch row with no number or no notes; say so here, before the batch reaches it.
      else if (f.key === "pitch_detail") v.forEach((r, i) => { if (r.pitch == null && r.n == null) e.push(`${at}: row ${i + 1} has no pitch number`); if (!String(r.notes || r.note || "").trim()) e.push(`${at}: row ${i + 1} has no notes`); });
      break;
    case "object":
      if (!v || typeof v !== "object" || Array.isArray(v)) e.push(`${at}: needs an object`);
      else for (const k of Object.keys(v)) if (f.keys && !f.keys.includes(k)) e.push(`${at}: ${k} is not one of ${f.keys.join(", ")}`);
      break;
    default: e.push(`${at}: unknown shape ${f.shape}`);
  }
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
