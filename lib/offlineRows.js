// lib/offlineRows.js — the small, instant half of the offline store: how long ago a pack was saved, the area columns a
// route row carries, and which rows a finder filter lets through. No storage is touched here. lib/offlineStore.js holds
// the rest and loads on its own; import both through lib/offline.js.
import { KM_PER_MI } from "./unitFactors.js";
import { searchMatches } from "./search";
import { routeGradeFits, routeIsOf } from "./grade";

// ── the trip pack: ONE ROUTE, on the device, on purpose ─────────────────────
// A state download is the right tool for "I am going to Washington"; it is the wrong tool for
// "I am climbing this one route on Saturday", which is what the pack button on a route page
// asks. Before this the pack was a list of ids in React state: nothing was written, the list
// did not survive a reload, and the copy beside it had to say so in five places.
//
// The row is stored RAW, exactly as PostgREST returns it, with the same `areas` embed
// useRoutesByIds asks for — so `dbRouteToCamel` applies unchanged at read time and a packed
// route is the same object the network path would have produced. That embed shape is exported
// and imported by lib/db.js rather than written twice: a pack carrying fewer area fields than
// the network select would render "undefined" where the peak name goes, which is a defect this
// repo has already shipped once from exactly that kind of drift.
export const ROUTE_AREA_EMBED = "*, areas(path,name,area_type,region,lat,lng,coords_approx,elevation_ft,prominence_ft,avy_zone,blurb,approach,approach_min,rock,rock_basis,aspect,parking_lat,parking_lng,parking_name,parking_note,season_months,parent:parent_id(id,name,area_type,season_months,approach,approach_min,parking_lat,parking_lng,parking_name,parking_note,parent:parent_id(id,name,area_type,season_months,approach,approach_min,parking_lat,parking_lng,parking_name,parking_note,parent:parent_id(id,name,area_type,season_months,approach,approach_min,parking_lat,parking_lng,parking_name,parking_note,parent:parent_id(id,name,area_type,season_months,approach,approach_min,parking_lat,parking_lng,parking_name,parking_note)))))";
// How old a saved copy is, in words — ONE wording for every "saved with your trip pack N ago" line.
export function savedAgo(t) { if (!t) return "a while ago"; const m = Math.max(0, Math.round((Date.now() - t) / 60000)); if (m < 2) return "just now"; if (m < 60) return m + " min ago"; const h = Math.round(m / 60); if (h < 48) return h + " hr ago"; return Math.round(h / 24) + " days ago"; }
// ── searching a downloaded state, with no signal ─────────────────────────────
// The BROWSE chain has worked offline since the state download shipped: states, an area's
// children, an area's own routes. SEARCH did not. "View all N", the in-area route finder and
// the area filter box all go through RPCs, so with no signal you could drill down and never
// look anything up — on the one screen whose entire purpose is a catalog you took with you.
//
// These mirror routes_in_subtree / routes_in_subtree_count / areas_in_subtree (migrations
// 0015, 0018, 0019, 0074, 0147). They ARE a second implementation of those functions, and that
// is stated rather than hidden: an offline reader cannot call a stored procedure, so the choice
// is between mirroring one and having no search at all. What they must not do is DISAGREE — a
// filter that admits different rows offline is a catalog that changes when the signal drops —
// so the SQL's own null semantics are reproduced exactly, including the two that are easy to
// get wrong:
//
//   * a NULL grade_num or length_m FAILS a min/max filter. `null >= 5` is NULL in SQL, not
//     true; in JS `Number(null) >= 5` is `0 >= 5`, which is false for a minimum and TRUE for a
//     maximum. Written naively, every ungraded route would flood a "5.9 and under" search.
//   * `pitches` 0 means "unknown" for a roped route and "no pitches" for a boulder problem.
//     0074 exists for exactly that: coalesce(nullif(pitches,0), bouldering ? 0 : 1).
//
// NO SCHEMA CHANGE, which is the reason this could be done at all: `areas` rows are stored with
// their ltree `path`, so a subtree is a prefix test over rows already on the device, and routes
// carry `area_id`. Existing downloads gain search without being re-downloaded.
export const numOrNull = (v) => { if (v === null || v === undefined || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
// `q is null or q = ''` in the SQL — an empty filter is no filter, not a filter for "".
export function normFilters(o) {
  const f = o || {};
  return {
    q: String(f.q || "").trim().toLowerCase(),
    disc: f.disc || "",
    gradeSys: f.gradeSys || "",
    minGrade: numOrNull(f.minGrade), maxGrade: numOrNull(f.maxGrade),
    // 0550: one range per scale ({ yds: [7, 9.9], snow: [null, 1] }); when present it replaces the one-range fields.
    gradeRanges: f.gradeRanges && typeof f.gradeRanges === "object" && Object.keys(f.gradeRanges).length ? f.gradeRanges : null,
    minStars: numOrNull(f.minStars), minPitches: numOrNull(f.minPitches), maxPitches: numOrNull(f.maxPitches),
    minLengthM: numOrNull(f.minLengthM), maxLengthM: numOrNull(f.maxLengthM),
    minGainFt: numOrNull(f.minGainFt), maxGainFt: numOrNull(f.maxGainFt),
    minTripKm: numOrNull(f.minTripKm), maxTripKm: numOrNull(f.maxTripKm),
    minElevFt: numOrNull(f.minElevFt), maxElevFt: numOrNull(f.maxElevFt), minPromFt: numOrNull(f.minPromFt),
    nearLat: numOrNull(f.nearLat), nearLng: numOrNull(f.nearLng), withinKm: numOrNull(f.withinKm),
    sortBy: f.sortBy || "name",
    page: Number(f.page) || 0,
    pageSize: Number(f.pageSize) || 40,
  };
}
/* The scale a row's grade_num is on — `r.grade_system = grade_sys` in routes_in_subtree (0196).
   A state downloaded BEFORE 0196 stores the old labels (ice/mixed/aid rows graded "5.9" said 'wi',
   'm' or 'aid'), so the migration's own relabel rule is applied here too: without it an old
   download would drop every 5.x aid route from a 5.x range that the same search online returns. */
export const RELABELLED = { ice: 1, mixed: 1, aid: 1 };
export const RX_YDS_LEAD = /^5\.\d/, RX_CLASS_LEAD = /^((class\s*\d)|((easy |low )?\d(st|nd|rd|th)( class)?))/i;
export function rowGradeSystem(r) {
  if (RELABELLED[r.discipline] && typeof r.grade === "string") {
    if (RX_YDS_LEAD.test(r.grade)) return "yds";
    if (RX_CLASS_LEAD.test(r.grade)) return "class";
  }
  return r.grade_system || null;
}
// 0369's helpers, line for line: km_between (kmBetween, lib/geo.js), route_gain_ft, route_trip_km. A null is a failed
// filter, as in the SQL, so a climb with no recorded gain is out of every gain range.
export const itinDays = (r) => { const d = r && r.itinerary && r.itinerary.days; return Array.isArray(d) ? d : null; };
export function routeGainFt(r) {
  const g = numOrNull(r.gain_ft);
  if (g != null && g > 0) return g;
  const days = itinDays(r);
  if (!days) return null;
  const sum = days.reduce((a, d) => a + (typeof (d && d.gainFt) === "number" ? d.gainFt : 0), 0);
  return sum || null;
}
export function routeTripKm(r) {
  const days = itinDays(r);
  if (days && days.length && days.filter((d) => typeof (d && d.miles) === "number").length * 2 >= days.length) {
    const mi = days.reduce((a, d) => a + (typeof (d && d.miles) === "number" ? d.miles : 0), 0);
    if (mi) return mi * KM_PER_MI;
  }
  const km = numOrNull(r.dist_km);
  if (km == null || !(km > 0)) return null;
  return r.outing_shape === "loop" || r.outing_shape === "point" ? km : km * 2;
}
// The finder's filters over rows already in hand: the area page's own climb list (owner note,
// 2026-11-25: its Filters had to offer what the Route finder offers) runs the test the offline
// finder runs, so one filter means one thing on both screens. `opts` is finderArgs' shape.
export function finderRowFilter(opts) { const f = normFilters(opts); return (r) => routeMatches(r, f); }
export function routeMatches(r, f) {
  // Same rule as routes_in_subtree (0190): every typed word, in any spelling, in any order.
  // Derived from the NAME, never the packed `name_search`: a pack keeps the spelling rule it was
  // saved under, so a pack from before 0201 would not know "dir" is "direct".
  if (f.q && !searchMatches(f.q, r.name)) return false;
  // A comma-separated list since 0334 ("sport,trad"); one discipline is a one-item list.
  // 0689: under ANY of its types, so a trad climb that is also top-roped is found by Top rope.
  if (f.disc && !routeIsOf(r, f.disc.split(","))) return false;
  // WI / M / A-C ranges read that scale's own column (0206), since a route can carry several grades
  // at once; a row downloaded before 0206 has no such column, so it falls back to its primary grade
  // when that grade is on the requested scale. Any other scale is 0196's rule.
  // Snow (0246) reads snow_grade_num, as the SQL's fourth branch does; it was missing here, so an
  // offline Snow range dropped every route. Each column is read by name (check:list-row-columns).
  if (f.gradeRanges) { if (!routeGradeFits(r, f.gradeRanges)) return false; } else if (!legacyGradeFits(r, f)) return false;
  // 0334: a climb RATED below the minimum is out; one nobody has rated (null or 0) stays in.
  if (f.minStars != null) { const s = numOrNull(r.stars) ?? 0; if (s !== 0 && s < f.minStars) return false; }
  if (f.minPitches != null) {
    const raw = numOrNull(r.pitches);
    const p = raw ? raw : (r.discipline === "bouldering" ? 0 : 1);
    if (p < f.minPitches) return false;
  }
  if (f.maxPitches != null) {
    const raw = numOrNull(r.pitches);
    const p = raw ? raw : (r.discipline === "bouldering" ? 0 : 1);
    if (p > f.maxPitches) return false;
  }
  const lm = numOrNull(r.length_m);
  if (f.minLengthM != null && (lm == null || lm < f.minLengthM)) return false;
  if (f.maxLengthM != null && (lm == null || lm > f.maxLengthM)) return false;
  if (f.minGainFt != null || f.maxGainFt != null) {
    const g = routeGainFt(r);
    if (g == null || (f.minGainFt != null && g < f.minGainFt) || (f.maxGainFt != null && g > f.maxGainFt)) return false;
  }
  if (f.minTripKm != null || f.maxTripKm != null) {
    const t = routeTripKm(r);
    if (t == null || (f.minTripKm != null && t < f.minTripKm) || (f.maxTripKm != null && t > f.maxTripKm)) return false;
  }
  return true;
}
// The one-range form (grade_sys + min_grade + max_grade) a caller other than the finder still sends.
export function legacyGradeFits(r, f) {
  const perScale = f.gradeSys === "wi" ? r.ice_grade_num : f.gradeSys === "m" ? r.mixed_grade_num : f.gradeSys === "aid" ? r.aid_grade_num : f.gradeSys === "snow" ? r.snow_grade_num : undefined;
  let gn;
  if (f.gradeSys === "wi" || f.gradeSys === "m" || f.gradeSys === "aid" || f.gradeSys === "snow") {
    gn = numOrNull(perScale);
    if (gn == null && rowGradeSystem(r) === f.gradeSys) gn = numOrNull(r.grade_num);
    if (gn == null) return false;
  } else {
    if (f.gradeSys && rowGradeSystem(r) !== f.gradeSys) return false;
    gn = numOrNull(r.grade_num);
  }
  if (f.minGrade != null && (gn == null || gn < f.minGrade)) return false;
  if (f.maxGrade != null && (gn == null || gn > f.maxGrade)) return false;
  return true;
}
