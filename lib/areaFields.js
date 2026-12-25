import { FT_PER_M } from "./unitFactors.js";
import { tx } from "./tapWords.js";
// The eight area fields a climber may suggest an edit to, in ONE place.
//
// The database holds the same list as a check constraint (0304, contributions_area_field_ck) and
// its applier (apply_agreed_area_field) writes exactly these columns; the editor
// (lib/AreaSuggestFix.jsx) offers them and the area page (lib/DbAreaBrowser.jsx) renders them.
// check:area-edit-fields fails if any of those four stop agreeing with this table — the
// shape check:search-norm uses for the JS/SQL spelling rules.
//
// Each entry: key (the areas column and the contributions.field), label, type, limits, and
// `cur(area)` — the current value as the editor's row shows it (never [object Object]).
//
// No ACCESS field, by the owner's call (2026-10-04, reaffirmed 2026-10-15): access stays on the
// route page. No `season` text either — season_months is the one area season field, and it is
// never read out of the routes' own season strings.

export const ASPECTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "varies"];
export const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthsLabel(months) {
  if (!Array.isArray(months) || !months.length) return "";
  const on = [...new Set(months.map(Number).filter(m => m >= 1 && m <= 12))].sort((a, b) => a - b);
  if (!on.length) return "";
  if (on.length === 12) return "Year-round";
  // Runs of consecutive months read as a range ("Apr–Jun, Sep–Oct"); a run that wraps the year
  // end ("Nov–Mar") is kept as one range rather than split at December.
  const set = new Set(on);
  const runs = [];
  let start = null;
  for (let m = 1; m <= 12; m++) {
    if (set.has(m) && start == null) start = m;
    if (start != null && (!set.has(m + 1) || m === 12)) { runs.push([start, m]); start = null; }
  }
  if (runs.length > 1 && runs[0][0] === 1 && runs[runs.length - 1][1] === 12) { const last = runs.pop(); runs[0] = [last[0], runs[0][1]]; }
  return runs.map(([a, b]) => a === b ? MONTH_ABBR[a - 1] : MONTH_ABBR[a - 1] + "–" + MONTH_ABBR[b - 1]).join(", ");
}

// Strings only: a stray object or array must read as empty, never as "[object Object]".
const text = s => (s == null || typeof s === "object" || String(s).trim() === "") ? "" : String(s).trim();

// The crag's PARKING PIN (0378): areas.parking_lat / parking_lng / parking_name, suggested as ONE
// value {lat, lng, name?}. The applier keeps the name on file when none is sent, and the columns'
// own check (in range, not 0,0) is the one pinProblem() repeats, so the sheet refuses what the
// database would. "Trailhead" is the import's placeholder name, not a name, so it is not printed.
const num = v => (v == null || v === "" || typeof v === "object" || !isFinite(Number(v))) ? null : Number(v);
export function pinLabel(lat, lng, name) {
  const la = num(lat), ln = num(lng);
  if (la == null || ln == null) return "";
  const nm = text(name);
  return la.toFixed(5) + ", " + ln.toFixed(5) + (nm && nm !== "Trailhead" ? " · " + nm : "");
}
export const pinValueLabel = v => (v && typeof v === "object" && !Array.isArray(v)) ? pinLabel(v.lat, v.lng, v.name) : "";
export const PIN_NAME_MAX = 60;
export function pinProblem(lat, lng, name) {
  const la = num(lat), ln = num(lng);
  if (la == null || ln == null) return tx("Enter both latitude and longitude, or tap the map.");
  if (la < -90 || la > 90 || ln < -180 || ln > 180 || la === 0 || ln === 0) return "That isn’t a place on the map — latitude is −90 to 90, longitude −180 to 180.";
  if (text(name).length > PIN_NAME_MAX) return "The name is at most " + PIN_NAME_MAX + " characters.";
  return null;
}

export const AREA_EDIT_FIELDS = [
  { k: "blurb", label: "About this area", type: "long", min: 20, max: 1500, hint: "What it is, what the climbing is like, and who it suits. Two short paragraphs is plenty.", cur: a => text(a.blurb) },
  { k: "approach", label: "Walk in", type: "long", min: 1, max: 600, hint: "From the parking to the base: the trail, landmarks, and anything easy to miss.", cur: a => text(a.approach) },
  { k: "approach_min", label: "Walk-in time", type: "int", min: 1, max: 600, unit: "min", hint: "Minutes from the car at a normal pace.", cur: a => a.approach_min == null ? "" : String(a.approach_min) + " min", fmt: v => (num(v) == null ? "" : String(Math.round(num(v))) + " min") },
  { k: "parking_note", label: "Drive & park", type: "long", min: 5, max: 400, hint: "How to drive there and where climbers actually park. Written as directions, not a link.", cur: a => text(a.parking_note) },
  { k: "parking_pin", label: "Parking pin", type: "pin", hint: "Where climbers leave the car: tap the map, or type the coordinates. A name is optional.", cur: a => pinLabel(a.parking_lat, a.parking_lng, a.parking_name), fmt: pinValueLabel },
  { k: "rock", label: "Rock", type: "text", min: 1, max: 40, hint: "Granite, sandstone, limestone, basalt…", cur: a => text(a.rock) },
  { k: "aspect", label: "Faces", type: "aspect", opts: ASPECTS, hint: "Which way the main walls face. Pick “varies” for a formation with faces every way.", cur: a => text(a.aspect) },
  { k: "season_months", label: "Season", type: "months", hint: "The months people climb here.", cur: a => monthsLabel(a.season_months), fmt: v => monthsLabel(v) },
  // ELEVATION (0536; owner note 2026-11-25: every area fact shows even when it is empty, so a climber can add it).
  // Stored in FEET (areas.elevation_ft); the sheet asks in the climber's own unit and converts before it sends.
  // -300 to 29,100 ft (below sea level to just over Everest), the bound _field_value_problem holds as well.
  { k: "elevation_ft", label: "Elevation", type: "elev", min: -300, max: 29100, hint: "The height of the crag's base, or of a peak's summit.", cur: a => elevFtLabel(a.elevation_ft), fmt: v => elevFtLabel(v) },
];

// The stored elevation as the sheet's "Now:" line and the owner's queue print it: whole feet, never [object Object].
export function elevFtLabel(v) {
  const n = num(v);
  return n == null ? "" : Math.round(n).toLocaleString("en-US") + " ft";
}


// A HELD area value as the Review desk prints it: the field's own fmt() (Season "Apr–May", never the
// stored month numbers "4, 5"; a pin as its coordinates; elevation and walk-in time with their unit).
// "" when the field has no fmt or the value does not read, so the caller falls back to its own printer.
export function areaValueLabel(field, v) {
  const f = AREA_EDIT_FIELDS.find(x => x.k === field);
  if (!f || typeof f.fmt !== "function" || v == null || v === "") return "";
  const t = f.fmt(v);
  return typeof t === "string" ? t : "";
}

// The caller's own rows that are still waiting for the owner (0319). Other climbers' pending
// suggestions are not shown on the page — they are the owner's to weigh, as on the route page.
export function myPendingAreaEdits(rows, myId) {
  if (!myId) return [];
  return (rows || []).filter(r => r && r.kind === "field" && r.status === "pending" && r.contributor === myId);
}

// WHAT A SHEET WOULD SEND, from what was typed (`vals`, keyed by field) against the area on file.
// One function for both sheets that edit an area: the area page's own (lib/AreaSuggestFix.jsx) and
// the route page's edit sheet, which lists its crag's or peak's facts as a group of its own. It was
// written inline in the first, so a second sheet would have had to copy the limits.
// `imperial` says which unit the elevation was typed in; it is stored in whole feet either way.
// Returns { edits: [{field, value, wasEmpty}], problems: {field: sentence} }. Unchanged and blank
// rows are skipped.
export function areaEditsFrom(vals, area, imperial) {
  const a = area || {};
  const edits = [];
  const problems = {};
  for (const f of AREA_EDIT_FIELDS) {
    const v = (vals || {})[f.k];
    if (v == null) continue;
    const cur = f.cur(a);
    if (f.type === "pin") {
      if (String(v.lat).trim() === "" && String(v.lng).trim() === "") continue;
      const p = pinProblem(v.lat, v.lng, v.name);
      if (p) { problems[f.k] = p; continue; }
      const val = { lat: Math.round(Number(v.lat) * 1e6) / 1e6, lng: Math.round(Number(v.lng) * 1e6) / 1e6 };
      const nm = String(v.name || "").trim();
      if (nm) val.name = nm;
      if (pinLabel(val.lat, val.lng, nm || a.parking_name) === cur) continue;
      edits.push({ field: f.k, value: val, wasEmpty: !cur });
    } else if (f.type === "months") {
      const m = Array.isArray(v) ? [...new Set(v.map(Number))].sort((x, y) => x - y) : [];
      if (!m.length) continue;
      if (monthsLabel(m) === cur) continue;
      edits.push({ field: f.k, value: m, wasEmpty: !cur });
    } else if (f.type === "int") {
      const s = String(v).trim();
      if (!s) continue;
      const n = Number(s);
      if (!Number.isInteger(n) || n < f.min || n > f.max) { problems[f.k] = "A whole number of minutes, " + f.min + " to " + f.max + "."; continue; }
      if (cur === n + " min") continue;
      edits.push({ field: f.k, value: n, wasEmpty: !cur });
    } else if (f.type === "elev") {
      // Typed in the climber's unit (Settings > Units), stored in whole feet.
      const s = String(v).replace(/,/g, "").trim();
      if (!s) continue;
      const n = Number(s);
      const ft = Number.isFinite(n) ? Math.round(imperial ? n : n * FT_PER_M) : NaN;
      if (!Number.isFinite(ft) || ft < f.min || ft > f.max) { problems[f.k] = imperial ? "A height in feet, " + f.min.toLocaleString("en-US") + " to " + f.max.toLocaleString("en-US") + "." : "A height in metres, " + Math.round(f.min / FT_PER_M) + " to " + Math.round(f.max / FT_PER_M).toLocaleString("en-US") + "."; continue; }
      if (elevFtLabel(ft) === cur) continue;
      edits.push({ field: f.k, value: ft, wasEmpty: !cur });
    } else {
      const s = String(v).trim();
      if (!s) continue;
      if (s === cur) continue;
      if (f.type === "aspect" && !ASPECTS.includes(s)) { problems[f.k] = "Pick one of the directions."; continue; }
      if (f.min && s.length < f.min) { problems[f.k] = "At least " + f.min + " characters."; continue; }
      if (f.max && s.length > f.max) { problems[f.k] = "At most " + f.max + " characters (" + s.length + " now)."; continue; }
      edits.push({ field: f.k, value: s, wasEmpty: !cur });
    }
  }
  return { edits, problems };
}

// What a row's summary line says for a value the climber has typed but not sent.
export function areaDraftLabel(f, v, imperial) {
  if (v == null) return "";
  if (f.type === "pin") return String(v.lat || "").trim() && String(v.lng || "").trim() ? pinLabel(v.lat, v.lng, v.name) : "";
  if (f.type === "months") return monthsLabel(v);
  const s = String(v).trim();
  if (!s) return "";
  if (f.type === "int") return s + " min";
  if (f.type === "elev") return s + (imperial ? " ft" : " m");
  return s;
}

// The area as both sheets take it (the areas columns' own names), from a route's `_dbArea` (lib/db-route-row.js).
export function areaOfRoute(route) {
  const a = route && route._dbArea;
  if (!a || !a.id) return null;
  return { id: a.id, name: a.name, area_type: a.areaType, lat: a.lat, lng: a.lng, blurb: a.blurb, approach: a.approach, approach_min: a.approachMin, parking_note: a.parkingNote, parking_lat: a.parkingLat, parking_lng: a.parkingLng, parking_name: a.parkingName, rock: a.rock, aspect: a.aspect, season_months: a.seasonMonths, elevation_ft: a.elevation };
}
