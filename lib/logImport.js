// IMPORT A LOGBOOK — the pure half (theCrag audit, owner-approved 2026-12-02). A climber moving here
// from Mountain Project, theCrag or 8a.nu brings their ticks as that site's CSV export; this file
// reads the file, guesses which column is which, and turns one row into the fields of a climb log.
// No React and no database, so `npm run check:log-import` can replay every rule below on sample
// files without a browser. The database half (finding the catalog route a row names, writing the
// logs) is findImportCandidates / importClimbLogs in lib/db-logs.js; the sheet is
// src/components/LogImportSheet.tsx.
//
// MATCHING IS BY NAME AND PLACE, NOT BY ID. Our routes store no Mountain Project id, so a tick
// "Outer Space" at "Washington > Leavenworth > Icicle Creek > Snow Creek Wall" is found by its
// name and then confirmed by how much of that place path agrees with the route's own area chain.
// A name with two candidates and nothing to tell them apart is never guessed: the climber picks.

import { searchCanon, searchClean } from "./search.js";

// ── CSV ──────────────────────────────────────────────────────────────────────────────────────
// RFC 4180: quoted fields may hold commas, doubled quotes and line breaks. A leading BOM (Excel,
// and our own export) is dropped. Blank lines are skipped. Returns rows of strings.
export function parseCsv(text) {
  const s = String(text || "").replace(/^﻿/, "");
  const rows = []; let row = []; let cell = ""; let q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === "\"") { if (s[i + 1] === "\"") { cell += "\""; i++; } else q = false; }
      else cell += ch;
    } else if (ch === "\"") q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

// ── WHICH COLUMN IS WHICH ───────────────────────────────────────────────────────────────────
// Header spellings per field, most specific first. Mountain Project's tick export is the one we
// can match exactly (Date, Route, Rating, Notes, URL, Pitches, Location, Avg Stars, Your Stars,
// Style, Lead Style, Route Type, Your Rating, Length, Rating Code); theCrag's and 8a's are
// recognised by the usual names, and the sheet lets the climber correct any guess.
const FIELD_HEADERS = {
  route: ["route", "route name", "climb", "climb name", "name", "ascent name"],
  date: ["date", "ascent date", "date climbed", "climbed"],
  place: ["location", "crag path", "where", "area", "crag", "area path"],
  place2: ["sector", "wall", "sub area", "subarea"],
  style: ["style", "ascent type", "tick type", "type of ascent", "ascent style"],
  leadStyle: ["lead style"],
  notes: ["notes", "comment", "comments", "description"],
  stars: ["your stars", "my stars", "quality"],
  pitches: ["pitches"],
};
const headKey = (h) => searchClean(h); // "Ascent_Date", "ascent date" and "Ascent Date" are one key
/**
 * @param {string[]} header
 * @returns {Record<string, number>} each field's column index, -1 when none matched
 */
export function guessColumns(header) {
  const keys = (header || []).map(headKey);
  /** @type {Record<string, number>} */
  const out = {};
  for (const [field, names] of Object.entries(FIELD_HEADERS)) {
    let at = -1;
    for (const n of names) { at = keys.indexOf(n); if (at >= 0) break; }
    out[field] = at;
  }
  return out;
}
// Which site wrote the file, from its header alone. Only "mp" changes how a value is read (stars).
export function exportKind(header) {
  const k = new Set((header || []).map(headKey));
  if (k.has("lead style") && k.has("your stars") && k.has("location")) return "mp";
  if (k.has("crag path") || k.has("ascent type")) return "thecrag";
  if (k.has("sector") && k.has("crag")) return "8a";
  return "other";
}

// ── DATES ────────────────────────────────────────────────────────────────────────────────────
// ISO (YYYY-MM-DD, MP and our own export) is read as it stands. A slashed or dotted date is
// day-first or month-first by the WHOLE COLUMN: any first part over 12 means day-first, any
// second part over 12 month-first. When the column cannot say, `dayFirst` decides, and the sheet
// asks. Returns "YYYY-MM-DD" or null; never a date the calendar does not have.
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n) => String(n).padStart(2, "0");
function ymd(y, m, d) {
  if (y < 100) y += y < 70 ? 2000 : 1900;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return y + "-" + pad(m) + "-" + pad(d);
}
export function dateOrder(values) {
  let dayFirst = false, monthFirst = false, slashed = false;
  for (const v of values || []) {
    const m = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(String(v || ""));
    if (!m) continue;
    slashed = true;
    if (+m[1] > 12) dayFirst = true;
    if (+m[2] > 12) monthFirst = true;
  }
  // "none": no date in the column is written that way (every Mountain Project export is ISO), so
  // there is nothing to ask. Before, an all-ISO column said "unknown" and the sheet asked anyway.
  if (!slashed) return "none";
  return dayFirst && !monthFirst ? "dmy" : monthFirst && !dayFirst ? "mdy" : "unknown";
}
export function readDate(v, dayFirst) {
  const s = String(v || "").trim();
  // Year first, dashed, slashed or dotted (2025-07-14, 2025/07/14): never ambiguous. A time after
  // the date ("2025-07-14 10:30", "07/14/2025 10:30", ISO's "T10:30") is dropped, not a reason to skip.
  let m = /^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})(?![\d/.-])/.exec(s);
  if (m) return ymd(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:[ T,]+\d{1,2}:\d{2}.*)?$/.exec(s);
  if (m) return dayFirst ? ymd(+m[3], +m[2], +m[1]) : ymd(+m[3], +m[1], +m[2]);
  // "14 Jul 2025", "14-Jul-2025", "14 July, 2025". The separators are a LIST ([ ,-]); written
  // "[ -,]" it was a range from space to comma, which holds no hyphen, so 14-Jul-2025 was refused.
  m = /^(\d{1,2})[ -]([A-Za-z]{3})[A-Za-z]*[ ,-]*(\d{4})$/.exec(s);
  if (m && MONTHS[m[2].toLowerCase()]) return ymd(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  m = /^([A-Za-z]{3})[A-Za-z]* (\d{1,2}),? (\d{4})$/.exec(s);
  if (m && MONTHS[m[1].toLowerCase()]) return ymd(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
  return null;
}

// ── STYLE → OUR TICK WORDS ──────────────────────────────────────────────────────────────────
// What each site's style words mean, in our TICKTYPES vocabulary. `allowed` is the route's own
// list (tickTypesFor), so a word the discipline cannot use is stepped down to the nearest one it
// can (a Redpoint on an alpine route is a Lead there) or left blank — never a word the log form
// would not offer for that climb. Pinkpoint is a word of ours since 2026-12-09; where the form does not offer it,
// it steps down as a Redpoint does.
const STYLE_WORDS = [
  [/^(onsight|on sight|os)$/, "Onsight"], [/^(flash|fl)$/, "Flash"],
  [/^(redpoint|red point|rp)$/, "Redpoint"], [/^(pinkpoint|pink point|pp)$/, "Pinkpoint"],
  [/^(fell hung|fell|hung|hang dog|hangdog|dog|dogged)$/, "Hung"],
  [/^(follow|second|seconded|clean)$/, "Follow"],
  [/^(tr|top rope|toprope|top rope onsight|top rope flash|top rope clean)$/, "Top-rope"],
  // A bare "tick" says the climb was done, not how: it stays blank rather than claim a style.
  [/^(send|sent|go)$/, "Send"], [/^(repeat)$/, "Repeat"],
  [/^(attempt|retreat|working|project|tried)$/, "Attempt"],
  // A rope solo is a lead with a rope on, which our Solo says it is not; a top-rope solo is a top-rope.
  [/^(solo|soloed|free solo|deep water solo|dws)$/, "Solo"],
  [/^(alternate leads?|alt leads?|alternate leading|swapped leads?|swinging leads?|swung leads?)$/, "Swapped leads"],
  [/^(tr solo|top rope solo|toprope solo)$/, "Top-rope"],
  [/^(lead|led|lead solo|rope solo|roped solo|aid solo)$/, "Lead"], [/^(summit|summited)$/, "Summit"],
];
function styleWord(s) {
  const k = searchClean(s);
  if (!k) return null;
  for (const [re, w] of STYLE_WORDS) if (re.test(k)) return w;
  return null;
}
export function tickFor(style, leadStyle, allowed) {
  const ok = new Set(allowed || []);
  // MP writes Style=Lead and the detail in Lead Style; a detail word wins over the bare "Lead".
  const words = [styleWord(leadStyle), styleWord(style)].filter(Boolean);
  for (const w of words) {
    if (ok.has(w)) return w;
    // Stepping down, in order of what the climb still says.
    const steps = w === "Pinkpoint" ? ["Redpoint", "Lead", "Send", "Summit"]
      : w === "Onsight" || w === "Flash" || w === "Redpoint" ? ["Lead", "Send", "Summit"]
      : w === "Swapped leads" ? ["Lead", "Send", "Summit"]
      : w === "Solo" ? ["Send", "Summit"]
      : w === "Send" ? ["Summit", "Redpoint", "Lead"]
      : w === "Attempt" ? ["Project", "Turned around", "Hung"]
      : w === "Hung" ? ["Attempt", "Project"]
      : w === "Lead" ? ["Redpoint", "Send", "Summit"] : [];
    for (const s2 of steps) if (ok.has(s2)) return s2;
  }
  return null;
}
// THE WORD AN IMPORTED CLIMB IS WRITTEN WITH — never blank. A log with no tick word and no stars is
// read everywhere as a CONDITIONS REPORT (isScoutRow, lib/tripReportRow.js), so a row imported with
// a bare "tick" and no rating left My ascents, and the same file added it again. Where the file
// says how, tickFor's word stands; where it only says the climb was done, this is the plain
// "done" word the route's own list offers: Summit on a peak, Send on a boulder, Lead on a rope.
export function tickOrDefault(style, leadStyle, allowed) {
  const w = tickFor(style, leadStyle, allowed);
  if (w) return w;
  const list = allowed || [];
  for (const d of ["Summit", "Send", "Lead", "Top-rope"]) if (list.includes(d)) return d;
  return list[0] || null;
}

// Mountain Project's "Your Stars": -1 none, 0 a bomb, 1-4 stars — five levels, ours are 1-5, so
// n -> n+1. Other sites' scales are not known well enough to convert, so their stars stay blank.
export function starsFor(kind, v) {
  if (kind !== "mp") return null;
  // The cell must BE a digit 0-4. Number("") is 0, so a blank cell (a file edited in a spreadsheet)
  // was read as MP's "bomb" and written as a 1-star rating the climber never gave.
  const t = String(v == null ? "" : v).trim();
  return /^[0-4]$/.test(t) ? Number(t) + 1 : null;
}
export function pitchesFor(v) {
  const n = parseInt(String(v || ""), 10);
  return n >= 1 && n <= 99 ? n : null;
}

// ── PLACE ────────────────────────────────────────────────────────────────────────────────────
// A place path as its parts, broadest first: MP "A > B > C", theCrag "A - B - C" or "A / B",
// plus an optional second column (8a's sector). Each part is canonical (searchCanon), the form
// the area chain is compared in.
export function placeParts(place, place2) {
  const raw = [place, place2].filter(Boolean).join(" > ");
  return raw.split(/\s*(?:>|›|»|\/|\s-\s|\|)\s*/).map((p) => searchCanon(p)).filter(Boolean);
}
// How well a candidate route agrees with a row: its own name must match outright (canonical), and
// every place part found in the route's area chain or state counts once. `chain` is the route's
// area names, broadest first; `state` its state's name.
export function nameMatches(rowName, routeName) {
  return !!rowName && searchCanon(rowName) === searchCanon(routeName);
}
export function placeScore(parts, chain, state) {
  const have = new Set([...(chain || []), state].filter(Boolean).map((n) => searchCanon(n)));
  let n = 0;
  for (const p of parts || []) if (have.has(p) || have.has(p.replace(/^the /, ""))) n++;
  return n;
}
// The verdict for one row's candidates (each {id, name, chain, state}): "matched" with one route,
// "choose" with the tied best, or "none". A lone exact name with no place to check is a match only
// when the file gave no place at all. With a place given, an AREA below the state must agree:
// the state alone is not enough (live replay, 2026-12-02: El Capitan's "The Nose" at "California >
// Yosemite > El Capitan" was matched to a Nose in Sequoia, because "California" was all they shared).
export function judge(rowName, parts, cands) {
  const exact = (cands || []).filter((c) => nameMatches(rowName, c.name));
  if (!exact.length) return { status: "none", options: [] };
  const scored = exact.map((c) => ({ c, area: placeScore(parts, c.chain, ""), st: placeScore(parts, [], c.state) }))
    .sort((a, b) => b.area - a.area || b.st - a.st);
  if (!parts || !parts.length) return exact.length === 1 ? { status: "matched", route: exact[0], options: [exact[0]] } : { status: "choose", options: scored.map((x) => x.c).slice(0, 8) };
  const best = scored[0].area;
  if (best === 0) return { status: "choose", options: scored.map((x) => x.c).slice(0, 8) };
  const top = scored.filter((x) => x.area === best);
  const bestSt = top[0].st;
  const top2 = top.filter((x) => x.st === bestSt).map((x) => x.c);
  if (top2.length === 1) return { status: "matched", route: top2[0], options: [top2[0]] };
  return { status: "choose", options: top2.slice(0, 8) };
}
