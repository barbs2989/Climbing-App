// Named tick-lists, and the single answer to "is this route on one?".
//
// The Challenges screen asks inList("fifty"), inList("bulgers") and so on. The routes table
// answers with `lists`, and the two were never speaking the same language: the Fifty Classics
// routes are tagged "fifty_classics" while the challenge asks for "fifty", and the Bulger
// peaks carry whole sentences in eleven different wordings. Every one of those challenges
// rendered 0 of N with the data sitting in the column — nothing failed, the answer was just
// always zero.
//
// This module is the ONE resolver over that column. lib/routeTags.js owns presentation — how
// a list looks as a chip — and asks routeInList() for membership, so a chip a climber sees and
// a challenge that counts it come from the same call and cannot drift apart. Do not add a
// second prose-to-slug table anywhere; that drift IS the bug this exists to fix.
//
// Every key here must have a matching entry in routeTags' LIST_TAGS, and check:route-tags
// asserts both directions.

import { reachesSummit } from "./listSummit.js";

export const LIST_ALIASES = {
  fifty: {
    slugs: ["fifty", "fifty_classics", "50_classics", "fifty-classics"],
    re: /\b(?:fifty|50)\s+classic|steck\s*(?:&|and)?\s*roper|roper\s*(?:&|and)\s*steck/i,
  },
  // Ordered ahead of any generic "100 highest" reading: "Washington Top 100 (Bulger List)"
  // is the Bulger list under another name, and the catalog spells it eleven ways.
  bulgers: {
    slugs: ["bulgers", "bulger", "bulger_list"],
    re: /\bbulger|washington(?:'s)?\s+(?:top\s+)?100\s+(?:highest|peaks)|100\s+highest\s+peaks\s+in\s+washington|washington\s+top\s+100/i,
  },
  np_hp: { slugs: ["np_hp"], re: /\bnational\s+park\s+high\s*point/i },
  cascade: { slugs: ["cascade", "cascade_volcanoes", "volcano"], re: /\bcascade\s+volcano|\bvolcano\b/i },
  ultra: { slugs: ["ultra", "ultras"], re: /\bultra[- ]?prominen/i },
  seven: { slugs: ["seven", "seven_summits"], re: /\bseven\s+summits\b/i },
  co14: { slugs: ["co14", "colorado_14ers"], re: /\bcolorado\b[^.]{0,30}\b14(?:,?000)?\s*(?:ers|ft|feet)?\b/i },
  ca14: { slugs: ["ca14", "california_14ers"], re: /\bcalifornia\b[^.]{0,30}\b14(?:,?000)?\s*(?:ers|ft|feet)?\b/i },
  desert: { slugs: ["desert", "desert_towers"], re: /\bdesert\s+tower/i },
  triple: { slugs: ["triple", "triple_crown"], re: /\btriple\s+crown\b/i },
  // Peak lists defined by their ROSTERS below; the slugs only catch a route that names the list.
  co_cent: { slugs: ["co_cent", "co_centennials", "centennials"], re: /\bcolorado\s+centennials?\b/i },
  sps: { slugs: ["sps", "sierra_peaks_section"], re: /\bsierra\s+peaks\s+section\b/i },
  id12: { slugs: ["id12", "idaho_12ers", "idaho_12ers_list"], re: /\bidaho\s+12(?:,?000)?\s*(?:ers|ft|feet)\b/i },
  ne4k: { slugs: ["ne4k", "ne_4000", "new_england_4000"], re: /\bnew\s+england\s+4,?000/i },
  adk46: { slugs: ["adk46", "adk_46", "adirondack_46"], re: /\badirondack\s+(?:46|forty[- ]?six)|\b46ers?\b/i },
  // Four Washington peak lists the catalog records in prose and nothing could resolve, so the
  // membership sat in `routes.lists` and reached NO chip: routeTags iterates the keys here, and
  // a raw value matching none of them is never considered. The module's stated safety net -
  // "a list with no entry in LIST_TAGS still renders" - covers a KEY added to this file, not an
  // unrecognised VALUE, so it guarded the opposite direction.
  //
  // These add a CHIP and nothing else. The Challenges cards are a hand-written array in
  // ClimbMatchCore, not derived from these keys, so none of these becomes a tick-list card -
  // which matters, because twelve cards were removed once already for advertising totals the
  // catalog could never fill.
  //
  // The names are the LIST's, never the publisher's. Each stored value names the site it was
  // read from ("Peakbagger", "SummitPost", "per Country Highpoints"); a chip repeating that
  // would put a source on screen, which this app does not do anywhere. The label is built from
  // what the value says the list IS.
  wa_top100_elev: { slugs: ["wa_top100_elev"], re: /top\s*100\s+washington\s+peaks?\s+by\s+elevation/i },
  wa_prominence: { slugs: ["wa_prominence"], re: /clean[-\s]prominence|steepest[-\s]peaks/i },
  wa_top200: { slugs: ["wa_top200"], re: /washington\s+top\s+200|top\s+200\s+peaks/i },
  wa_difficult10: { slugs: ["wa_difficult10"], re: /difficult\s*10\b|hardest\s+peaks/i },
  // A state's top climbs, all disciplines (written by scripts/pipeline/flag-classics.mjs, at most 100 a state). Only
  // the slug: no catalog row spells this list in prose, so the pattern matches nothing.
  state_classics: { slugs: ["state_classics"], re: /(?!)/ },
};

// Does this route belong to the named list? Accepts a slug the catalog already stores, or the
// prose it stores instead — "Washington Bulgers (100 Highest Peaks) — tied for #51" is a list
// membership, not a sentence, and the rank inside it is pulled out for display by routeTags.
export function routeInList(route, key) {
  const spec = LIST_ALIASES[key];
  // A PEAK list is defined by its roster, not by `routes.lists`, so a route sitting ON one of
  // its summits belongs to it even though the row carries no tag. Checking this here rather
  // than only in Challenges is the whole point of the one-resolver rule at the top of
  // lib/routeTags.js: that module asks THIS function what to draw as a chip, so without this
  // branch a climber could open a route on Mount Rainier, see no Bulgers chip, and be told by
  // the Challenges screen that the same peak is one of the hundred. The chip and the count
  // would disagree — exactly the drift the split was created to prevent.
  //
  // Peak lists still render their card from `peakObjectives`, which is keyed on the roster, so
  // this cannot double-count: the card never reaches `inList` for those keys.
  const peaks = listPeaks(key);
  // Only a route that REACHES the summit belongs to a peak list: a boulder problem at the foot of
  // Castleton Tower sits on its area but is not a Desert Towers climb (lib/listSummit.js).
  if (peaks && route && route.mountainId != null && reachesSummit(route)) {
    const mid = String(route.mountainId);
    if (peaks.some(p => p.id === mid || (p.also && p.also.indexOf(mid) >= 0))) return true;
  }
  const raw = route && route.lists;
  if (!raw) return false;
  const entries = (Array.isArray(raw) ? raw : [raw]).filter(Boolean).map(String);
  if (!entries.length) return false;
  if (!spec) return entries.some(e => e.trim().toLowerCase() === String(key).toLowerCase());
  const slugs = spec.slugs.map(x => x.toLowerCase());
  return entries.some(e => {
    const t = e.trim().toLowerCase();
    if (slugs.indexOf(t) >= 0) return true;
    return spec.re ? spec.re.test(e) : false;
  });
}

// THE ROSTERS LOAD ON THEIR OWN (cleanup item 16): lib/rosters.js is 75 kB no first screen draws. App asks for it once
// the first screen is up (useRosters in ClimbMatchCore.jsx) and redraws when it lands, and the service worker keeps it
// on the phone like every other file, so a list still opens with no signal. UNTIL IT LANDS NOTHING IS KNOWN about a
// peak list: a screen that counts one must ask rostersState() first and say "loading" or "couldn't load", never 0.
let rosters = null, loading = null, failed = false;
const waiting = new Set();
const tell = () => { for (const f of [...waiting]) f(); };
export function loadRosters() {
  if (rosters) return Promise.resolve(rosters);
  if (!loading) loading = import("./rosters.js").then(
    (m) => { rosters = m; failed = false; tell(); return m; },
    (e) => { loading = null; failed = true; tell(); throw e; });
  return loading;
}
/** @returns {"ready"|"loading"|"failed"} */
export const rostersState = () => (rosters ? "ready" : failed ? "failed" : "loading");
export function onRosters(f) { waiting.add(f); return () => { waiting.delete(f); }; }
export const fiftyClassics = () => (rosters ? rosters.FIFTY_CLASSICS : []);

// The roster for a named list, or null if it is not a peak list (or has not loaded yet).
export function listPeaks(key) { return (rosters && rosters.PEAK_ROSTERS[key]) || null; }
// The summits a list names that are closed to the public: drawn on the list's page, never counted.
export function listClosedPeaks(key) { return (rosters && rosters.CLOSED_PEAKS && rosters.CLOSED_PEAKS[key]) || []; }

// The FACE areas that hold a list peak's climbs, or null when the area is not such a peak (or the rosters have not
// loaded). Seventeen list peaks (Mount Hood, Half Dome, Mount Bierstadt...) are filed with every climb on a side or a
// "Standard Route" area under them, so the page a list row opens held no climb to tap; the area page asks this and
// lists them (owner note, 2026-12-25: "the full list of routes for all of them").
export function listPeakFaces(areaId) {
  if (!rosters || areaId == null) return null;
  const id = String(areaId), out = [];
  for (const roster of Object.values(rosters.PEAK_ROSTERS)) {
    const p = roster.find(x => x.id === id);
    if (p && p.also) for (const a of p.also) if (out.indexOf(a) < 0) out.push(a);
  }
  return out.length ? out : null;
}

// LIST NUMBERS (owner note, 2026-11-26: "should we give a number for how they are usually ranked?").
// `n` on a roster entry is the number the LIST ITSELF gives the peak, researched per list, never our
// own elevation order:
//   * Colorado 14ers and Centennials: rank by elevation among RANKED summits (300 ft prominence),
//     1-53 and 1-100. Mount Bross is #22 and is absent here (closed summit), so the numbers keep
//     the gap at 22 rather than renumbering everyone below it. 14ers.com (LiDAR, 2023+) ranks a few
//     differently from the long-standing published order used here, and calls Challenger Point
//     unranked; this roster follows the published order its peaks were chosen from.
//   * Adirondack 46: rank 1-46 by the club list's elevations, as the 46ers number it.
//   * Sierra Peaks Section: the list's own "region.peak" code (1.2 Owens Peak ... 24.6 English
//     Mountain), which runs by geography, not height; 1.1 Pilot Knob (S) is suspended and absent.
//   * Bulgers: the published list's rank 1-100, by its own frozen 1980s elevations, ties as listed.
// California 14ers, Cascade volcanoes and Desert Towers have NO conventional numbering (sources
// count 11 to 15 California fourteeners; the other two are our own curation), so they carry none
// and show none. Peakbagger, 14ers.com and the Sierra Club all print exactly this kind of number.
//
// A route's number on a list: the `n` of the roster peak it sits on, or "" when the list has none.
export function listNumber(route, key) {
  const peaks = listPeaks(key);
  if (!peaks || !route || route.mountainId == null) return "";
  const mid = String(route.mountainId);
  const p = peaks.find(x => x.id === mid || (x.also && x.also.indexOf(mid) >= 0));
  return p && p.n ? String(p.n) : "";
}
// Sort key for a list number: "12" -> 12, "15.2" -> 15.002, so SPS codes order region by region.
export function listNumberKey(n) {
  const m = String(n || "").match(/^(\d+)(?:\.(\d+))?$/);
  return m ? Number(m[1]) + (m[2] ? Number(m[2]) / 1000 : 0) : Infinity;
}

// Has this climber summited the peak? True when a logged route sits on it AND reaches its summit
// (reachesSummit: not a boulder, top-rope wall, flank crag or start variation; lib/listSummit.js
// holds the reviewed list, research-data/list-summit-audit/audit.json every verdict). `mountainId` is the
// field both shapes use — seed routes carry it directly and dbRouteToCamel maps `area_id` onto
// it — so this works for a seed demo and a real catalog alike.
export function peakClimbed(peak, logged) {
  if (!peak || !logged || !logged.length) return false;
  const id = String(peak.id || peak);
  const also = peak.also || [];
  return logged.some(r => { const m = r && String(r.mountainId || ""); return !!m && (m === id || also.indexOf(m) >= 0) && reachesSummit(r); });
}
