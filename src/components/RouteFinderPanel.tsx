import { FT_PER_M, KM_PER_MI } from "../../lib/unitFactors.js";
import { useState, useEffect, useMemo, Fragment } from "react";
import { getFinderMemory, setFinderMemory } from "../../lib/climbsReturn.js";
import { usePinnedBar } from "../../lib/usePinnedBar.js";
import { useSubtreeRoutes, useSubtreeRouteCount, useAreaChildren, useAreaNamesByIds, useAreaTrailsByIds, useAreaPeakElevationsByIds, useAreaSearch, areaSearchTotal } from "../../lib/db";
import { discLabel } from "../../lib/areaDiscLabel.js";
import { BTN_LG, CHIP, BTN_LINK, BTN_SECONDARY, SOLID_FILL } from "../../lib/buttonStyles.js";
import { useWideScreen, useNarrowColumn } from "../../lib/wideLayout.js";
import { downloadCsv } from "../../lib/csv.js";
import { rowGrade } from "../../lib/areaBrowserShared.js";
import { SL } from "../../lib/areaBrowserParts.jsx";
import { ScreenHero } from "../../lib/ScreenHero";
import { POP_CHIP_X, POP_CLOSE } from "../../lib/popupChrome.js";
import LoadingRows from "./LoadingRows.tsx";
import EmptyState from "./EmptyState.tsx";
import { clickable } from "../../lib/clickable";
import { ATYPE, DISCIPLINES } from "../../lib/areaBrowserShared.js";
import RouteRow from "./RouteRow.tsx";
import FinderTableHead from "./FinderTableHead.tsx";
import AddHereFooter from "./AddHereFooter.tsx";
import SearchModeHint, { AREAS_PLACEHOLDER, ROUTES_PLACEHOLDER, ROUTES_PLACEHOLDER_SHORT, RoutesInsteadHint } from "./SearchModeHint.tsx";
import { createPortal } from "react-dom";
import { localYmd } from "../../ClimbMatchCore.jsx";
import type { C as Palette } from "../../ClimbMatchCore.jsx";
import type { RouteRowRoute, RouteRowProps } from "./RouteRow.tsx";
import type { AddHereFooterArea, AddHereFooterProps } from "./AddHereFooter.tsx";

type RouteFinderPanelPair = [null, number] | [number, null] | [number, number];
type RouteFinderPanelLen = [string, number | null, number | null, number | null, number | null];
type RouteFinderPanelRange = [string, ...RouteFinderPanelPair[]];
type RouteFinderPanelMin = [string, ...number[]];
type RouteFinderPanelGrade = [string, number, number];
/** One grade range per scale, by label: { yds: ["5.7", "5.9"], snow: ["", "Easy Snow"] }. "" is an open end. */
export type RouteFinderPanelGradeRanges = Record<string, [string, string]>;
/** One filter state: the sheet's draft (`df`) and the applied filters (`af`) share this shape. */
export type RouteFinderPanelFilters = { discs: string[]; sortBy: string; minStars: number; minPitches: number; maxPitches: number; len: string; gSys: string; gLo: string; gHi: string; gr?: RouteFinderPanelGradeRanges; gain: string; trip: string; elev: string; elevMax?: string; prom: string } & Record<string, unknown>;
type RouteFinderPanelRow = RouteRowRoute & { id: string | number; name: string; area_id: string };
type RouteFinderPanelAreaHit = { id: string; name: string; area_type: keyof typeof ATYPE; parent_name?: string | null; route_count: number };
export type RouteFinderPanelChip = { k: string; label: string; clear: () => void };
type RouteFinderPanelJump = { id: string; name: string };
export interface RouteFinderPanelProps {
  /** The area the finder was opened from; the panel is keyed by its id. */
  scope: AddHereFooterArea;
  onOpen: RouteRowProps["onOpen"];
  onJumpToArea: (a: RouteFinderPanelJump) => void;
  C: typeof Palette;
  /** Metric/imperial elevation formatter; arrives as a prop because this file must not import ClimbMatchCore. */
  uElevN: (ft: number | null | undefined) => number | null;
  uElevUnit: () => string;
  /** A chart bar on the area page opens the finder narrowed to this discipline. */
  presetDisc?: string | null;
  bookmarks?: Array<string | number> | null;
  onToggleBookmark?: ((areaId: string) => void) | null;
  onAddClimb?: AddHereFooterProps["onAddClimb"];
  onAddArea?: AddHereFooterProps["onAddArea"];
  /** Which finder this is: another tab and back reopens it with its words, filters and place (lib/climbsReturn.js). */
  memoryKey?: string;
  /** Words and filters to open with (the website header's typed search). */
  initial?: { id?: string; q?: string; filters?: Partial<RouteFinderPanelFilters> } | null;
}

// ── Route finder: search + Filters sheet (discipline, grade, sort, stars, pitches,
// length), paged via routes_in_subtree (0015; filters added in 0018). ──
//
// GRADE RANGE IS OFFERED ONLY ONCE A DISCIPLINE IS PICKED, AND NOT FOR EVERY DISCIPLINE.
// grade_num is only comparable within one grading system — a YDS 5.9, a V9 boulder problem and a
// WI4 are all just numbers on one line — so with "All" selected no range means anything. See
// DISC_GRADE_SCALES for which scales each discipline offers and why.
//
// ALPINE, MOUNTAINEERING AND SCRAMBLING filter BY SCALE (2026-10-01). Their grade_num used to mix
// YDS, Class, French grades and commitment numerals under labels nobody had corrected, so they
// were left out. Every WA route in them now carries ONE researched final grade — its crux, on Class,
// 5.x or WI/AI — in `grade`, with grade_system and grade_num to match (audits/route-grades/), and
// the out-of-state rows were relabelled to the scale their grade text is written on
// (scripts/oneoff/relabel-mountain-grade-systems.mjs). So a range passes grade_sys and one number
// means one grade again: Class 4 and 5.4 are both 4, and the label is what keeps them apart.
//
// The RPC compares `grade_num >= min_grade`, which is NULL — i.e. excluded — for a route with
// no readable grade. The sheet says so rather than letting the count drop unexplained. ──
// [key, labelLoFt, labelHiFt, queryLoM, queryHiM]. THE LABEL NUMBERS ARE FEET AND THE QUERY BOUNDS
// ARE METRES, and that is not a muddle — it is what makes the label true in both units. The stored
// column is metric and the bounds are half-open (61/183/457), which are exactly 200/600/1500 ft
// through `uElevN`, so the imperial rendering is byte-for-byte what it has always been and the
// metric one states the real cut points rather than a re-rounded approximation of them.
//
// These labels were imperial WHATEVER THE SETTING until now, on the LIVE filter every DB-catalog
// climber uses. #1670 fixed the same defect in `RouteFinder`'s twin and consolidated it onto core's
// `ROUTE_LENGTHS`/`routeLengthLabel` — but that twin is SEED-ONLY and reaches nobody, so the fix
// landed on dead code while this stayed wrong. CLAUDE.md recorded the gap; this closes it.
//
// DELIBERATELY NOT consolidated onto `routeLengthLabel`: its bounds are INCLUSIVE FEET (201-599,
// 600-1499) while these are HALF-OPEN METRES, so a 600 ft (182.88 m) route is in this bucket and
// that helper would label it "201–599 ft". Sharing the vocabulary would trade a units defect for an
// off-by-one one. Reconciling the two bound sets is a separate change.
const LEN_BUCKETS: RouteFinderPanelLen[] = [["any", null, null, null, null], ["u200", null, 200, null, 61], ["200", 200, 600, 61, 183], ["600", 600, 1500, 183, 457], ["1500", 1500, null, 457, null]];
// `uElevN`/`uElevUnit` arrive as PROPS, like `C` and `ActionIcon`, because this file must not
// import ClimbMatchCore — core lazy-imports this module, and a static import would make that cycle
// static. That is this file's own recorded rule, not a new one.
const lenLabel = (o: RouteFinderPanelLen, uElevN: RouteFinderPanelProps["uElevN"], uElevUnit: RouteFinderPanelProps["uElevUnit"]) => {
  if (o[0] === "any") return "Any";
  const u = uElevUnit();
  if (o[1] == null) return "< " + uElevN(o[2]) + " " + u;
  if (o[2] == null) return uElevN(o[1]) + "+ " + u;
  return uElevN(o[1]) + "–" + uElevN(o[2]) + " " + u;
};
// GAIN, ROUND TRIP, PEAK ELEVATION and PROMINENCE (owner, 2026-10-24: "filter peaks and routes by
// prominence, elevation gain, miles, etc"). AllTrails offers length and elevation gain as ranges;
// Peakbagger lists peaks by elevation and prominence. NO DISTANCE AWAY (owner note, 2026-11-25: "we
// shouldn't have distance away be a part of any filters for finding climbs"): 0369 added it, and it is
// gone from the sheet, the chips and the sort; the place to look is the Location (an area), as Mountain
// Project's Route Finder has it, and "near me" is the Climbs map's job. The RPC keeps its near_* arguments, unpassed. Each bucket is written
// in ROUND numbers of BOTH unit systems — [key, imperial [lo, hi], metric [lo, hi]] — rather than
// one set converted, which would offer a metric climber "305–914 m". The key is shared, so a saved
// search keeps its meaning when the unit setting changes. What each reads is 0369's header.
const GAIN_BUCKETS: RouteFinderPanelRange[] = [["any"], ["g1", [null, 1000], [null, 300]], ["g2", [1000, 3000], [300, 900]], ["g3", [3000, 5000], [900, 1500]], ["g4", [5000, null], [1500, null]]];
const TRIP_BUCKETS: RouteFinderPanelRange[] = [["any"], ["t1", [null, 5], [null, 8]], ["t2", [5, 10], [8, 16]], ["t3", [10, 15], [16, 25]], ["t4", [15, null], [25, null]]];
const PEAK_ELEV_MINS: RouteFinderPanelMin[] = [["any"], ["e1", 5000, 1500], ["e2", 8000, 2500], ["e3", 10000, 3000], ["e4", 12000, 3500], ["e5", 14000, 4000]];
const PROM_MINS: RouteFinderPanelMin[] = [["any"], ["p1", 1000, 300], ["p2", 2000, 600], ["p3", 3000, 1000], ["p4", 5000, 1500]];
const peakStop = (k: string | undefined) => { const o = findB(PEAK_ELEV_MINS, k); return o && o[0] !== "any" ? o[1] : 0; };
const isMetric = (uElevUnit: () => string) => uElevUnit() === "m";
const fmtN = (n: number) => n.toLocaleString("en-US");
const rangeLabel = (o: RouteFinderPanelRange | null, metric: boolean, unit: string) => {
  if (!o || o[0] === "any") return "Any";
  const [lo, hi] = metric ? o[2] : o[1];
  return lo == null ? "< " + fmtN(hi) + " " + unit : hi == null ? fmtN(lo) + "+ " + unit : fmtN(lo) + "–" + fmtN(hi) + " " + unit;
};
const maxLabel = (o: RouteFinderPanelMin | null, metric: boolean, unit: string) => !o || o[0] === "any" ? "Any" : "Up to " + fmtN(metric ? o[2] : o[1]) + " " + unit;
const peakElevLabel = (lo: RouteFinderPanelMin | null, hi: RouteFinderPanelMin | null, metric: boolean, unit: string) => { const l = lo && lo[0] !== "any" ? fmtN(metric ? lo[2] : lo[1]) : null, h = hi && hi[0] !== "any" ? fmtN(metric ? hi[2] : hi[1]) : null; return l && h ? l + "–" + h + " " + unit : l ? l + "+ " + unit : h ? "up to " + h + " " + unit : ""; };
const minLabel = (o: RouteFinderPanelMin | null, metric: boolean, unit: string) => !o || o[0] === "any" ? "Any" : fmtN(metric ? o[2] : o[1]) + "+ " + unit;
const findB = <T extends [string, ...unknown[]]>(list: T[], k: string | undefined) => list.find(o => o[0] === k) || null;
/* The grade options a range can be set from, per grading system, on the SAME number line as
   gradeNumFrom (lib/grade.js). Each entry is [label, lo, hi]: `lo` is the bound used when the
   grade is the MINIMUM, `hi` when it is the MAXIMUM, so a pick means "this grade" at either end.
   YDS letters sit inside their number (5.10a = 10.25, b 10.5, c 10.75, d 10.9 — lib/grade.js, 0464).
   A 5.10- / 5.10 / 5.10+ sits on a / b / c (10.25 / 10.5 / 10.75, 0466), so "5.10c and up" finds a 5.10+.
   5.10a as the MINIMUM still uses the whole number, so nothing in the 5.10 band can fall below it.
   5.10d used to be 11, the number of a bare 5.11, so "up to 5.10d" took in every 5.11 and the grade
   chart filed every 5.10d under 5.11 (2026-11-18). */
export const GRADE_SCALES: Record<string, RouteFinderPanelGrade[]> = (() => {
  const yds: RouteFinderPanelGrade[] = [];
  for (let i = 0; i <= 9; i++) yds.push(["5." + i, i, i]);
  const LETTER = [0.25, 0.5, 0.75, 0.9];
  for (let b = 10; b <= 15; b++) for (let k = 0; k < 4; k++) yds.push(["5." + b + "abcd"[k], k === 0 ? b : b + LETTER[k], b + LETTER[k]]);
  const ints = (pre: string, a: number, z: number) => { const o: RouteFinderPanelGrade[] = []; for (let i = a; i <= z; i++) o.push([pre + i, i, i]); return o; };
  // A/C: aid and clean-aid grades share one number (A2 and C2 are both 2), so one option covers both.
  const aid: RouteFinderPanelGrade[] = []; for (let i = 0; i <= 5; i++) aid.push(["A" + i + "/C" + i, i, i]);
  return { yds, v: [["VB", -1, -1], ...ints("V", 0, 17)], class: ints("Class ", 1, 5), wi: ints("WI", 1, 7), m: ints("M", 1, 14), aid, snow: [["Easy Snow", 1, 1], ["Mod. Snow", 2, 2], ["Steep Snow", 3, 3]],
    // The NCCS commitment grade (0550 commitment_num): how long and serious the day is, I to VI.
    nccs: [["Grade I", 1, 1], ["Grade II", 2, 2], ["Grade III", 3, 3], ["Grade IV", 4, 4], ["Grade V", 5, 5], ["Grade VI", 6, 6]] };
})();
const SCALE_NAMES: Record<string, string> = { yds: "5.x rock", v: "V", class: "Class", wi: "WI / AI ice", m: "M mixed", aid: "A/C aid", snow: "Snow", nccs: "Commitment (Grade I–VI)" };
// AN ALLOW-LIST, each entry MEASURED rather than assumed (2026-09-24, all 205,543 routes —
// scripts/oneoff/measure-grade-num-coverage-by-discipline.mjs and measure-typed-grade-columns.mjs).
//   sport / trad / toprope / bouldering: 100% graded on one scale; scrambling 90.6% on Class.
//   ice / mixed / aid: a route can carry several grades at once ("5.8 AI3", "5.9 A2"), so each
//     offers its own scale — read from the per-scale columns 0206 added, filled from Mountain
//     Project's (scripts/pipeline/import-route-grades.mjs) — plus 5.x, the free grade most of
//     these rows store as their primary grade.
// Re-run the measurements before widening this.
//   mountaineering / alpine / scrambling: one final grade per route, on the scale its crux is on —
//     Class for walk-ups, scrambles and glacier climbs, 5.x for roped rock, WI/AI for an ice crux
//     (an ice final also fills ice_grade_num, which the WI range reads). Both also offer Snow:
//     Mountain Project's Easy / Mod. / Steep Snow, read from snow_grade_num (0246), which a route
//     carries BESIDE its Class or 5.x grade — the owner wanted both (2026-10-04).
// EVERY SCALE A DISCIPLINE'S CLIMBS ARE GRADED ON, AT ONCE (owner note, 2026-11-26: "they want to climb 5.7 to 5.9 YDS
// and only want easy snow grade ... when I clicked on the mountaineering discipline, we should not be offering a rock
// rate"). Each scale is its own range, and a climb must fit all of them (0550 route_grade_fits). Measured on the
// 2026-11-26 static snapshot, and checked against Mountain Project's grade types and 14ers.com's class scale:
//   mountaineering: Class, Snow, WI/AI and the commitment grade. NO 5.x: a roped rock grade makes a climb alpine
//     (the catalog's own rule, audit:mountaineering-rule; 0 of 419 mountaineering rows carry one).
//   scrambling: Class only. A scramble is never roped, so it has no 5.x grade (4 stray rows of 565).
//   alpine: 5.x, Class, Snow, WI/AI, M, A/C and commitment: 3,846 of 4,313 on 5.x, 85 with an aid grade,
//     76 with an ice grade, 64 with snow, 22 with M, 452 with a commitment grade.
//   ice: WI/AI, M (1,136 of 5,482 also carry one), the 5.x free grade, Snow (283).  mixed: M, 5.x, Snow (63).
// SECOND PASS (owner, 2026-12-02: "do online research for all combinations"). Measured on the snapshot again, beside
// the AAJ grade chart, the American Alpine Institute's class/commitment pages and Mountain Project route headers:
//   trad: A/C aid (1,466 trad climbs carry an aid grade, 1,163 above A0: "5.10 A2") and commitment (165: "III 5.9").
//   aid: commitment ("V 5.9 C2" is how a wall is written; few rows store it yet).  ice: commitment ("III WI4").
// Left out on purpose: snow on scrambling (4 of 565 rows), WI on mixed (2 of 1,318), commitment on mixed (1) and
// scrambling (a time grade for roped climbing); R/X, a protection suffix rather than a scale (Mountain Project's
// finder has no such filter); the Alaska, French and Canadian grades, which are rarely written in North America.
export const DISC_GRADE_SCALES: Record<string, string[]> = { sport: ["yds"], trad: ["yds", "aid", "nccs"], toprope: ["yds"], bouldering: ["v"], scrambling: ["class"], mountaineering: ["class", "snow", "wi", "nccs"], alpine: ["yds", "class", "snow", "wi", "m", "aid", "nccs"], aid: ["aid", "yds", "nccs"], mixed: ["m", "yds", "snow"], ice: ["wi", "m", "yds", "snow", "nccs"] };
// Which number each scale reads on a row (the label on 5.x, Class and V rows; the per-scale columns;
// rock_grade_num for a 5.x free grade beside another headline) is 0550's route_grade_fits.
// SEVERAL DISCIPLINES can be picked at once (0334), as Mountain Project ticks Trad, Sport and Toprope
// together. A range is then offered on the scales EVERY picked discipline shares — sport + trad on
// 5.x, ice + mixed on 5.x, bouldering + sport on none — because one number means one grade only
// within one scale.
const gradeScalesFor = (discs: string[] | null | undefined) => { const ls = (discs || []).map(d => DISC_GRADE_SCALES[d] || []); return ls.length ? ls[0].filter(s => ls.every(l => l.indexOf(s) >= 0)) : []; };
const gradeSysFor = (discs: string[] | null | undefined, sys: string) => { const ss = gradeScalesFor(discs); return ss.indexOf(sys) >= 0 ? sys : (ss[0] || ""); };
/** A scale's options for these disciplines. Class 5 IS roped rock climbing, so a search of only mountaineering and
    scrambling (never roped, no 5.x) stops at Class 4; alpine keeps it. Every
    reader of a range checks its labels against THESE options, so a Class 5 handed in by a chart bar cannot sit in the
    filter while the select beside it reads Any. */
const UNROPED: Record<string, true> = { mountaineering: true, scrambling: true };
export const scaleOptions = (s: string, discs: string[]) => { const sc = GRADE_SCALES[s] || []; return s === "class" && discs.length && discs.every(d => UNROPED[d]) ? sc.filter(o => o[1] <= 4) : sc; };
/** The grade ranges a filter state holds, on the scales its disciplines offer, each bound a label of that scale. The
    one-range fields (gSys / gLo / gHi) are still read, because a chart bar, a typed search ("5.9 trad") and a saved
    search hand the finder a single range that way. */
export const gradeRangesOf = (f: RouteFinderPanelFilters): RouteFinderPanelGradeRanges => {
  const ok = gradeScalesFor(f.discs), out: RouteFinderPanelGradeRanges = {};
  const known = (s: string, l: string) => !!l && scaleOptions(s, f.discs || []).some(o => o[0] === l) ? l : "";
  const gr = f.gr || {};
  for (const s of ok) { const r = gr[s]; if (!r) continue; const lo = known(s, r[0]), hi = known(s, r[1]); if (lo || hi) out[s] = [lo, hi]; }
  if ((f.gLo || f.gHi) && ok.length) { const s = gradeSysFor(f.discs, f.gSys), lo = known(s, f.gLo), hi = known(s, f.gHi); if (!out[s] && (lo || hi)) out[s] = [lo, hi]; }
  return out;
};
/** A filter state with these ranges, written to `gr` alone so the two spellings never disagree. */
const withRanges = (f: RouteFinderPanelFilters, gr: RouteFinderPanelGradeRanges): RouteFinderPanelFilters => ({ ...f, gr, gSys: "", gLo: "", gHi: "" });
/** New disciplines keep only the ranges on scales they still offer. */
const withDiscs = (f: RouteFinderPanelFilters, discs: string[]): RouteFinderPanelFilters => {
  // A row opened but still at Any/Any stays on screen while its scale is still offered (the sheet's opened() keeps them too).
  const ok = gradeScalesFor(discs), open: RouteFinderPanelGradeRanges = {};
  for (const [s, r] of Object.entries(f.gr || {})) if (ok.includes(s) && !r[0] && !r[1]) open[s] = ["", ""];
  // ...and a filter the new disciplines do not use goes too, here rather than when the sheet is applied: a removed chip
  // or a ticked type otherwise left a value narrowing the list (or the sheet's count) with no row on screen for it.
  return dropUnfit(withRanges({ ...f, discs }, { ...open, ...gradeRangesOf({ ...f, discs }) }));
};
const hasGradeRange = (f: RouteFinderPanelFilters) => Object.keys(gradeRangesOf(f)).length > 0;
/** The RPC's grade_ranges (0550): each label resolved to its number, [min, max], null for an open end. */
const gradeRangesArg = (f: RouteFinderPanelFilters) => {
  const rs = gradeRangesOf(f), out: Record<string, [number | null, number | null]> = {};
  for (const s of Object.keys(rs)) { const sc = GRADE_SCALES[s] || [], lo = sc.find(o => o[0] === rs[s][0]), hi = sc.find(o => o[0] === rs[s][1]); out[s] = [lo ? lo[1] : null, hi ? hi[2] : null]; }
  return Object.keys(out).length ? out : null;
};
// Wall order first (owner, 2026-10-21: "grouped by area such as crag or wall so they show up in
// order"): each wall's climbs together, left to right, under the wall's name.
const FINDER_SORTS = [["lr", "By wall, left → right"], ["rl", "By wall, right → left"], ["name", "Name A→Z"], ["name_desc", "Name Z→A"], ["stars_desc", "Most starred"]];
const GROUPED_SORTS: Record<string, number> = { area: 1, lr: 1, rl: 1 };
// A boulder has no left-to-right line on a wall (owner's note, 2026-10-21: "there's no left to right or right to
// left order ... with bouldering"). With Bouldering the only type picked, the two wall orders become BY BOULDER:
// each boulder's problems together under its name, by name (the RPC's `area` order), and the count says problems.
const boulderOnly = (discs: string[] | null | undefined) => !!discs && discs.length === 1 && discs[0] === "bouldering";
// The same for MOUNTAIN routes (owner, 2026-11-14: "when i select alpine, you don't need to sort by wall left to
// right"): a peak's routes are faces and ridges, not a line along a cliff base. Whenever no ticked discipline has a
// wall order, the two wall sorts become one BY PEAK (or By boulder / By area) sort, grouped under each area's name.
const NO_WALL_ORDER: Record<string, true> = { bouldering: true, alpine: true, mountaineering: true, scrambling: true };
const noWallOrder = (discs: string[] | null | undefined) => !!discs && discs.length > 0 && discs.every(d => NO_WALL_ORDER[d]);
const groupWord = (discs: string[] | null | undefined) => boulderOnly(discs) ? "boulder" : discs && discs.length && discs.every(d => d !== "bouldering") ? "peak" : "area";
const sortsFor = (discs: string[] | null | undefined) => noWallOrder(discs) ? [["area", "By " + groupWord(discs)], ...FINDER_SORTS.slice(2)] : FINDER_SORTS;
// MORE SORTS (owner's note, 2026-11-25: "you should be able to sort how you want. Find more sorting options"). Mountain
// Project's Route Finder sorts by popularity, difficulty, name and area; theCrag adds height. Each extra sort here reads
// a figure the catalog already stores, and only shows where that figure exists, by the same test as its filter
// (fitsDiscs): no Longest on boulders, no Most pitches on a walk-up, gain only on mountain routes. A climb missing the
// figure sorts LAST either way (0538). No "Most popular": climb_logs holds a handful of real ascents per state, so it
// would order by noise. Grade sorts still need a discipline, because grades on two scales do not compare.
const EXTRA_SORTS: [string, string, string][] = [["classic", "Classics first", ""], ["len_desc", "Longest", "len"], ["len_asc", "Shortest", "len"], ["pitches_desc", "Most pitches", "minPitches"], ["gain_desc", "Most gain", "gain"], ["gain_asc", "Least gain", "gain"]];
const extraFits = (discs: string[], k: string) => { const e = EXTRA_SORTS.find(x => x[0] === k); return !e || !e[2] || fitsDiscs(discs || [], e[2]); };
// Easiest / Hardest need a discipline: Clear all keeps the order, and a kept grade sort with no discipline left the Sort button blank.
const sortFor = (discs: string[] | null | undefined, s: string): string => s === "near" || ((s === "grade_asc" || s === "grade_desc") && !(discs && discs.length)) ? sortFor(discs, "lr") : noWallOrder(discs) && (s === "lr" || s === "rl") ? "area" : !extraFits(discs || [], s) ? sortFor(discs, "lr") : s;
// Every sort the finder offers for these disciplines, in the order the sheet and the Sort menu list them.
const sortChoices = (discs: string[]): string[][] => [...sortsFor(discs), ...(discs.length ? [["grade_asc", "↓ Easiest"], ["grade_desc", "↑ Hardest"]] : []), ...EXTRA_SORTS.filter(e => extraFits(discs, e[0])).map(e => [e[0], e[1]])];
/** Climbs per page of the finder's list. */
const FINDER_PAGE = 40;
const finderNoun = (discs: string[] | null | undefined, n: number) => (boulderOnly(discs) ? " problem" : " route") + (n !== 1 ? "s" : "");
// A whole state (or more) is not listed until an area in it is picked or a name is typed: an
// unfiltered California list took 3.3 s in the database (2026-10-21), and nobody pages through
// 44,000 climbs. Mountain Project's Route Finder starts from a Location the same way.
const FINDER_NEEDS_AREA: Record<string, number> = { world: 1, country: 1, state: 1 };
const gradeRangeLabel = (lo: string | null | undefined, hi: string | null | undefined) => lo && hi ? (lo === hi ? lo : lo + "–" + hi) : lo ? lo + " and up" : hi ? "Up to " + hi : "";
// One filter state -> the RPC's arguments. Shared by the applied query and the sheet's draft
// count, so the number on "Show N routes" is the number the list then shows.
// `metric` decides which of a bucket's two bound sets is meant; the RPC always takes feet and km.
export const finderArgs = (q: string, f: RouteFinderPanelFilters, metric: boolean) => {
  const len = LEN_BUCKETS.find(l => l[0] === f.len) || LEN_BUCKETS[0];
  const g = findB(GAIN_BUCKETS, f.gain), t = findB(TRIP_BUCKETS, f.trip), e = findB(PEAK_ELEV_MINS, f.elev), eMax = findB(PEAK_ELEV_MINS, f.elevMax), p = findB(PROM_MINS, f.prom);
  const gr = g && g[1] ? (metric ? g[2].map(v => v == null ? null : Math.round(v * FT_PER_M)) : g[1]) : [null, null];
  const tr = t && t[1] ? (metric ? t[2] : t[1].map(v => v == null ? null : v * KM_PER_MI)) : [null, null];
  return { q, disc: f.discs.join(","), gradeRanges: gradeRangesArg(f), minStars: f.minStars || null, minPitches: f.minPitches || null, maxPitches: f.maxPitches || null, minLengthM: len[3], maxLengthM: len[4], sortBy: sortFor(f.discs, f.sortBy),
    minGainFt: gr[0], maxGainFt: gr[1], minTripKm: tr[0], maxTripKm: tr[1],
    minElevFt: e && e[1] ? (metric ? Math.round(e[2] * FT_PER_M) : e[1]) : null, maxElevFt: eMax && eMax[1] ? (metric ? Math.round(eMax[2] * FT_PER_M) : eMax[1]) : null, minPromFt: p && p[1] ? (metric ? Math.round(p[2] * FT_PER_M) : p[1]) : null };
};
// Filters that narrow the AREAS before any climb is read (0369) make a whole state cheap to search,
// so they lift FINDER_NEEDS_AREA. Gain and round trip are read climb by climb and do not: alone
// over California they took 3.6 s cold, past the 3 s statement timeout (2026-10-24).
// EACH FILTER ONLY WHERE IT MEANS SOMETHING (owner, 2026-11-14: "when I select top rope, trad, sport, aid, there doesn't
// need to be an elevation gain, round trip, or prominence ... same for when I select bouldering, there aren't any pitches,
// length doesn't match boulder height"). Gain, round trip, peak elevation and prominence are recorded almost only on
// mountain routes (0369's coverage count: alpine / mountaineering / scrambling); a boulder has no pitches and its height
// is not a route length (research 2026-11-14: Mountain Project, AllTrails, Peakbagger, The Mountaineers route pages;
// Baymard: hide filters that do not apply to the chosen category). A filter shows while ANY ticked discipline uses it, and with none ticked every filter shows.
const MOUNTAIN_DISCS: Record<string, true> = { alpine: true, mountaineering: true, scrambling: true };
const NO_PITCHES: Record<string, true> = { bouldering: true, toprope: true, mountaineering: true, scrambling: true };
const NO_LENGTH: Record<string, true> = { bouldering: true, mountaineering: true, scrambling: true };
const FILTER_DISCS: Record<string, (d: string) => boolean> = {
  // Pitches: none on a boulder, a walk-up or a scramble, and a top rope is one pitch by definition. Length: a boulder
  // has a height, not a route length, and on a mountain day the round trip is the distance that matters.
  minPitches: d => !NO_PITCHES[d], maxPitches: d => !NO_PITCHES[d], len: d => !NO_LENGTH[d],
  gain: d => !!MOUNTAIN_DISCS[d], trip: d => !!MOUNTAIN_DISCS[d], elev: d => !!MOUNTAIN_DISCS[d], elevMax: d => !!MOUNTAIN_DISCS[d], prom: d => !!MOUNTAIN_DISCS[d],
};
// PEAK ELEVATION asks for a mountain discipline to be ticked (owner note, 2026-12-17: "only show peak elevation ... after they select
// alpine, mountaineering and scrambling"); the others above show with none ticked, as before.
const PEAK_ONLY = (k: string) => k === "elev" || k === "elevMax";
const fitsDiscs = (discs: string[], k: string) => PEAK_ONLY(k) ? discs.some(d => !!MOUNTAIN_DISCS[d]) : !discs.length || discs.some(FILTER_DISCS[k]);
// A value left on a filter that is no longer shown would narrow the list unseen, so it is cleared.
export const dropUnfit = (f: RouteFinderPanelFilters): RouteFinderPanelFilters => {
  const out = { ...f, minPitches: fitsDiscs(f.discs, "minPitches") ? f.minPitches : 0, maxPitches: fitsDiscs(f.discs, "maxPitches") ? f.maxPitches : 0, len: fitsDiscs(f.discs, "len") ? f.len : "any" };
  for (const k of FIGURE_KEYS) if (!fitsDiscs(f.discs, k)) out[k] = "any";
  return out;
};
/** "3+ pitches", "Up to 5 pitches", "3–5 pitches", "4 pitches". 0 means no bound on that side. */
export const pitchRangeLabel = (lo: number, hi: number) => { const n = (k: number) => k + (k === 1 ? " pitch" : " pitches"); return lo && hi ? (lo === hi ? n(lo) : lo + "–" + hi + " pitches") : hi ? "Up to " + n(hi) : lo + "+ pitches"; };
/** The finder's figure filters, in ONE list: a climb with no such figure is hidden while one is set (length too, below). */
const FIGURE_KEYS = ["gain", "trip", "elev", "elevMax", "prom"] as const;
const figureSet = (f: RouteFinderPanelFilters) => (!!f.len && f.len !== "any") || FIGURE_KEYS.some(k => f[k] && f[k] !== "any");
const narrowsAreas = (f: RouteFinderPanelFilters) => !!((f.elev && f.elev !== "any") || (f.elevMax && f.elevMax !== "any") || (f.prom && f.prom !== "any"));
/** The empty filter state, shared by the Route finder and the area page's climb list. */
export const FINDER_DEF: RouteFinderPanelFilters = { discs: [], sortBy: "lr", minStars: 0, minPitches: 0, maxPitches: 0, len: "any", gSys: "", gLo: "", gHi: "", gain: "any", trip: "any", elev: "any", prom: "any" };
export const isFinderMetric = isMetric;
/** How many filters are set (the order is not one): one per chip, so a From / Up to pair is one filter. */
export const finderFilterCount = (af: RouteFinderPanelFilters) => af.discs.length + Object.keys(gradeRangesOf(af)).length + (af.minStars ? 1 : 0) + (af.minPitches || af.maxPitches ? 1 : 0) + (af.len !== "any" ? 1 : 0) + FIGURE_KEYS.filter(k => af[k] && af[k] !== "any" && !(k === "elevMax" && af.elev && af.elev !== "any")).length;
/** One removable chip per applied filter. The applied-filter chip is a second label site, so length goes through
    lenLabel like the sheet's own chips, or the two disagree about units. Removing a discipline keeps the grade range
    only while the disciplines left share its scale. Shared by the Route finder and the area page's list. */
export function finderChips(af: RouteFinderPanelFilters, setAf: (fn: (a: RouteFinderPanelFilters) => RouteFinderPanelFilters) => void, uElevN: RouteFinderPanelProps["uElevN"], uElevUnit: RouteFinderPanelProps["uElevUnit"]): RouteFinderPanelChip[] {
  const metric = isMetric(uElevUnit), eU = uElevUnit(), dU = metric ? "km" : "mi";
  const ranges = gradeRangesOf(af);
  const out: RouteFinderPanelChip[] = [];
  af.discs.forEach(d => out.push({ k: "d-" + d, label: discLabel(d), clear: () => setAf(a => { const discs = a.discs.filter(x => x !== d); return { ...withDiscs(a, discs), sortBy: !discs.length && (a.sortBy === "grade_asc" || a.sortBy === "grade_desc") ? FINDER_DEF.sortBy : a.sortBy }; }) }));
  // One chip per scale's range, so "5.7–5.9" and "Up to Easy Snow" each come off on their own.
  Object.keys(ranges).forEach(s => out.push({ k: "g-" + s, label: gradeRangeLabel(ranges[s][0], ranges[s][1]), clear: () => setAf(a => { return withRanges(a, Object.fromEntries(Object.entries(gradeRangesOf(a)).filter(e => e[0] !== s))); }) }));
  if (af.minStars) out.push({ k: "s", label: af.minStars + "★+", clear: () => setAf(a => ({ ...a, minStars: 0 })) });
  if (af.minPitches || af.maxPitches) out.push({ k: "p", label: pitchRangeLabel(af.minPitches, af.maxPitches), clear: () => setAf(a => ({ ...a, minPitches: 0, maxPitches: 0 })) });
  if (af.len !== "any") out.push({ k: "len", label: lenLabel(LEN_BUCKETS.find(l => l[0] === af.len) || LEN_BUCKETS[0], uElevN, uElevUnit), clear: () => setAf(a => ({ ...a, len: "any" })) });
  if (af.gain && af.gain !== "any") out.push({ k: "gain", label: rangeLabel(findB(GAIN_BUCKETS, af.gain), metric, eU) + " gain", clear: () => setAf(a => ({ ...a, gain: "any" })) });
  if (af.trip && af.trip !== "any") out.push({ k: "trip", label: rangeLabel(findB(TRIP_BUCKETS, af.trip), metric, dU) + " round trip", clear: () => setAf(a => ({ ...a, trip: "any" })) });
  if ((af.elev && af.elev !== "any") || (af.elevMax && af.elevMax !== "any")) out.push({ k: "elev", label: "Peak " + peakElevLabel(findB(PEAK_ELEV_MINS, af.elev), findB(PEAK_ELEV_MINS, af.elevMax), metric, eU), clear: () => setAf(a => ({ ...a, elev: "any", elevMax: "any" })) });
  if (af.prom && af.prom !== "any") out.push({ k: "prom", label: minLabel(findB(PROM_MINS, af.prom), metric, eU) + " prominence", clear: () => setAf(a => ({ ...a, prom: "any" })) });
  return out;
}
/** The applied filters as ONE line of chips that scrolls sideways (owner note, 2026-11-25: on a phone "the list of climbs
    on the screen isn't large enough as the top parts take a lot of the screen up"). Wrapped, four filters took two or three
    rows of the pinned bar; AllTrails and Airbnb keep their filter chips on one swipeable line. */
export function FinderChipLine({ chips, onClearAll, C }: { chips: RouteFinderPanelChip[]; onClearAll: () => void; C: typeof Palette }) {
  if (!chips.length) return null;
  return <div role="group" aria-label="Applied filters" className="cm-hscroll" style={{ display: "flex", gap: 8, alignItems: "center", overflowX: "auto", overscrollBehaviorX: "contain", paddingBottom: 3, marginBottom: 8 }}>
    {chips.map(c => <button key={c.k} onClick={c.clear} aria-label={"Remove filter: " + c.label} style={{ ...CHIP, flexShrink: 0, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 4, padding: "8px 12px 8px 12px", border: "1px solid " + C.brand, background: "transparent", color: C.text }}>{c.label}<span aria-hidden="true" style={POP_CHIP_X}>✕</span></button>)}
    {/* Clears the FILTERS; the order is not a filter, so it stays. */}
    <button onClick={onClearAll} style={{ ...BTN_LINK(C), flexShrink: 0, whiteSpace: "nowrap", padding: "8px 8px", color: C.textMuted, textDecoration: "underline" }}>Clear all</button>
  </div>;
}
export default function RouteFinderPanel({ scope, onOpen, onJumpToArea, C, uElevN, uElevUnit, presetDisc, bookmarks, onToggleBookmark, onAddClimb, onAddArea, initial, memoryKey }: RouteFinderPanelProps) {
  const DEF = FINDER_DEF;
  const metric = isMetric(uElevUnit);
  // A chart bar on the area page opens the finder already narrowed to its discipline.
  const DEF0 = presetDisc ? { ...DEF, discs: [presetDisc] } : DEF;
  // LOCATION: where the search runs. Starts as the area the finder was opened from; on a state it
  // must be narrowed to an area inside it first (FINDER_NEEDS_AREA). The panel is keyed by the
  // scope's id, so a new scope starts a new Location.
  const [mem] = useState<{ loc: AddHereFooterArea; q: string; mode: string; af: RouteFinderPanelFilters } | null>(() => memoryKey ? getFinderMemory(memoryKey) : null);
  const [loc, setLoc] = useState<AddHereFooterArea>(mem ? mem.loc : scope);
  // A search handed in from outside (the website header's typed search) arrives as `initial`: its
  // words and filters, on the area it was scoped to (which is this panel's scope).
  const [q, setQ] = useState(mem ? mem.q : initial ? initial.q || "" : "");
  // The query follows the box a beat behind, so typing "castle" is one search, not six.
  const [qD, setQD] = useState(mem ? mem.q : initial ? initial.q || "" : "");
  useEffect(() => { const t = setTimeout(() => setQD(q), 250); return () => clearTimeout(t); }, [q]);
  const needsAreaFor = (f: RouteFinderPanelFilters) => !!FINDER_NEEDS_AREA[loc.area_type] && !qD.trim() && !narrowsAreas(f);
  const { wrapRef: barWrap, barRef, pin: pinRaw } = usePinnedBar();
    // Routes | Areas. One text box serves both, so switching carries what you typed across.
  const [mode, setMode] = useState(mem ? mem.mode : "routes");
  const AF0 = mem ? mem.af : initial && initial.filters ? dropUnfit({ ...DEF, ...initial.filters }) : DEF0;
  const [af, setAf] = useState<RouteFinderPanelFilters>(AF0);
  const [df, setDf] = useState<RouteFinderPanelFilters>(AF0);
  useEffect(() => { if (memoryKey) setFinderMemory({ key: memoryKey, loc, q, mode, af }); }, [memoryKey, loc, q, mode, af]);
  const needsArea = needsAreaFor(af);
  const [sheet, setSheet] = useState(false);
  /* On the website, Export CSV of the loaded results. (The Compact rows toggle, 2026-11-04, went when the list became a table, 2026-12-25.) */
  const wide = useWideScreen();
  // Which table fits: the phone's, the website's where its column is narrow (1280 to ~1390px: no Type column), or its full one.
  const narrowCol = useNarrowColumn();
  const tableKind = !wide ? "phone" : narrowCol ? "mid" : "wide";
  const [all, setAll] = useState<RouteFinderPanelRow[]>([]);
  // Resolved against the APPLIED disciplines' scales, so a label saved under one discipline can
  // never be read on another's number line (a "V5" bound is not a 5.5 bound).
  const gradeOn = hasGradeRange(af);
  // Start the list over only when the QUERY changes, not when `af` is a new object holding the same
  // filters: "Show routes" with nothing changed stores a fresh object, and keyed on its identity
  // this emptied the list while the query, unchanged, never refetched to refill it — "600 routes",
  // "No routes match these filters", and a page too short to scroll (2026-11-24).
  const queryKey = JSON.stringify(finderArgs(qD, af, metric)), listKey = loc.id + "|" + queryKey;
  // The page belongs to ITS query, so a changed filter reads page 1 at once and never the old page number of the new list.
  const [pageAt, setPageAt] = useState({ key: "", n: 0 });
  const page = pageAt.key === listKey ? pageAt.n : 0;
  const queryArgs = { ...finderArgs(qD, af, metric), page, pageSize: FINDER_PAGE };
  const { data: batch, isLoading: lr0, error, refetch } = useSubtreeRoutes(needsArea ? null : loc.id, queryArgs);
  const { data: total } = useSubtreeRouteCount(needsArea ? null : loc.id, queryArgs);
  // A disabled query can still report loading; while the area picker shows, nothing is loading.
  const isLoading = !needsArea && lr0;
  const { data: locKids, isLoading: lk, error: ek }: { data?: AddHereFooterArea[] | null; isLoading: boolean; error: unknown } = useAreaChildren(loc.id, { enabled: needsArea });
  // The sheet's button says how many routes the DRAFT would show ("Show 212 routes"), as
  // Mountain Project's filter screen does — so a tap on it visibly does something, and a
  // combination that matches nothing is seen before the sheet is left. Queried only while open.
  const { data: draftTotal, isFetching: draftCounting } = useSubtreeRouteCount(sheet && !needsAreaFor(df) ? loc.id : null, finderArgs(qD, df, metric));
  // The page behind the open sheet is held still by the ONE shared lock in lib/dialogA11y.js (it
  // finds this sheet by its dialog role). The sheet used to lock <html> itself as well,
  // and the two locks froze the app for good (2026-11-23: "after I apply filters the scroll stops
  // working, even when I click back"): this effect set overflow:hidden first, the shared lock ran a
  // frame later and RECORDED that "hidden" as the page's own value, so on close this effect cleared
  // it and the shared lock then put "hidden" back. Never add a second lock here.

  // A new list starts at its first page for good. The stored page was only ignored while the key differed, so coming
  // BACK to a list after "Load more" (a search typed and cleared) read page 2 into the emptied list: climbs 41-80
  // showed and the first 40 could not be reached.
  useEffect(() => { setAll([]); setPageAt(p => (p.key === listKey ? p : { key: "", n: 0 })); }, [listKey]);
  useEffect(() => {
    if (!batch) return;
    // Written at the page's own place, so a page read a second time replaces itself instead of repeating.
    setAll(prev => [...prev.slice(0, page * FINDER_PAGE), ...batch]);
  }, [batch, page]);
  const areaIds = useMemo(() => [...new Set(all.map(r => r.area_id).filter(Boolean))], [all]);
  const { data: areaNames } = useAreaNamesByIds(areaIds);
  // THE AREA LINE above each wall (owner, 2026-11-14: "it shows the wall, but it needs to show City of Rocks or the
  // general area breakdown"): the levels between the state and the wall, e.g. City of Rocks › Circle Creek Overlook.
  const { data: areaTrails } = useAreaTrailsByIds(areaIds);
  // A PEAK heading carries its height (2026-11-18): Peak elevation is a filter here, and nothing on the list said it.
  const { data: peakElev } = useAreaPeakElevationsByIds(areaIds) as { data?: Record<string, number> };
  const trailOf = (id: string): { id: string; name: string }[] => ((areaTrails && id && areaTrails[id]) || []).filter((c: { state?: boolean }) => !c.state);
  // ...but only the levels BELOW the area being searched: inside Leavenworth a wall's line read "Central-East Cascades,
  // Wenatchee & Leavenworth › Leavenworth › Icicle Creek" over every wall, two to four lines on a phone, repeating the
  // path the climber is already in (2026-11-18). The export keeps the whole trail.
  const shownTrailOf = (id: string) => { const t = trailOf(id), i = t.findIndex(c => c.id === loc.id); return i >= 0 ? t.slice(i + 1) : t; };
  const { data: areaHits, isLoading: laFirst, isPlaceholderData: heldHits, error: ea }: { data?: RouteFinderPanelAreaHit[] | null; isLoading: boolean; isPlaceholderData?: boolean; error: unknown } = useAreaSearch(scope.id, qD.trim());
  // An empty answer held from the LAST words is not "No areas match" for these.
  const la = laFirst || (!!heldHits && !(areaHits && areaHits.length));
  // Asked on the Routes tab too (owner note 2026-11-26: say which box finds a peak). One query for both tabs, so the
  // Routes tab can name the areas the words match (SearchModeHint) and switching to Areas shows them from the cache.

  const nF = finderFilterCount(af);
  // With filters applied the bar does NOT follow you down (owner 2026-12-17: "the only instance where I don't want it to stick"):
  // the chips make it tall, and it scrolls away with the list. Search alone still pins.
  const pin = nF ? null : pinRaw;
  const afChips = finderChips(af, setAf, uElevN, uElevUnit);
  // The order is not a filter: it has its own Sort menu on the count line, so it neither counts on Filters (N) nor wears a chip.

  // FILTERS beside the search box, not a full-width row of its own (owner, 2026-11-14: "on my phone, the filters
  // button takes a lot of screen space"). Still 44px tall to tap.
  const rowBtn = (on: unknown) => ({ ...BTN_LG, flexShrink: 0, minHeight: 44, padding: "0 12px", display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, border: "1px solid " + (on ? C.blue : C.border), background: on ? C.blueBg : C.surface, color: on ? C.onSolid : C.text });

  const savePill = (on: boolean) => ({ ...CHIP, flexShrink: 0, padding: "2px 8px", minHeight: 28, fontSize: 11, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", border: "1px solid " + (on ? C.blue : C.border), background: on ? C.blueBg : C.surface, color: on ? C.onSolid : C.textSub });
  // THE COUNT IS ITS OWN READ and can time out on a big area while the list answers. The list then said "40 routes" and drew no
  // Load more, so the rest could not be reached (2026-12-25). Without a count, a full last page means there may be more.
  const pageFailed = !!error && !batch;
  const hasMore = all.length > 0 && (total != null ? all.length < total : pageFailed || all.length >= (page + 1) * FINDER_PAGE);
  const waiting = !all.length && (isLoading || !!(batch && batch.length));
  const nRes = total != null ? total : all.length;
  const countText = total == null && waiting ? "Searching…" : nRes.toLocaleString() + (total == null && hasMore ? "+" : "") + finderNoun(af.discs, nRes);
  const grouped = !!GROUPED_SORTS[sortFor(af.discs, af.sortBy)]; // the order the list IS in, not the one last picked

  return (
    <div>
      {/* QUIET on a phone, as the five top tabs are (owner, 2026-10-25: "the box took a third of a phone screen"):
          the path bar above already ends on the area, and the box pushed the first climb ~60% down a 390px screen
          (2026-11-18). The title stays an <h1> for screen readers, and the website still draws it. */}
      <ScreenHero C={C} title={"Route finder · " + loc.name} bar="Route finder" quiet mb={4} />
      {/* Routes | Areas sits ABOVE the pinned bar and scrolls away with the page (owner note, 2026-11-25: with filters
          applied "the list of climbs on the screen isn't large enough as the top parts take a lot of the screen up").
          It is a choice made before the list is read, not while scrolling it; the box, Filters | Sort and the chips stay put. */}
      <div style={{ display: "flex", gap: 4, background: C.surface, border: "1px solid " + C.border, borderRadius: 8, padding: 3, margin: "8px 0 0" }}>
        {[["routes", "Routes"], ["areas", "Areas"]].map(([k, l]) => <button key={k} onClick={() => setMode(k)} aria-pressed={mode === k} style={{ flex: 1, padding: "8px 0", border: "none", borderRadius: 8, background: mode === k ? "transparent" : "transparent", boxShadow: mode === k ? "inset 0 0 0 1px " + C.blue : "none", color: mode === k ? C.text : C.textSub, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>{l}</button>)}
      </div>
      {/* THE SEARCH BAR STAYS PUT (owner, 2026-10-21: "keep the search for areas and routes bar sticky
          to the top of the page"): the box, Filters | Sort and the applied chips pin under the
          app's top bar (usePinnedBar) while the results scroll under them. */}
      <div ref={barWrap} style={{ margin: "0 -16px", height: pin ? pin.height : undefined }}>
      <div ref={barRef} style={{ ...(pin ? { position: "fixed", top: pin.top, left: pin.left, width: pin.width, zIndex: 25, boxShadow: "0 6px 12px rgba(0,0,0,0.25)" } : {}), boxSizing: "border-box", background: C.bg, padding: "8px 16px 2px", borderBottom: "1px solid " + C.borderLight }}>
      {/* THE BOX AND FILTERS SHARE ONE ROW, and Sort rides the count line under it (owner note, 2026-12-17: "put the search bar
          right next the filter button like Mountain Project does so it doesn't fill too much of the screen ... put sort all in
          one line"): the pinned bar is two lines tall, not three. Sort is the phone's own picker, applied at once. */}
      <div style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "stretch" }}>
        <input aria-label={mode === "areas" ? "Search areas, crags, peaks" : "Search routes"} value={q} onChange={e => setQ(e.target.value)} placeholder={mode === "areas" ? AREAS_PLACEHOLDER : wide ? ROUTES_PLACEHOLDER : ROUTES_PLACEHOLDER_SHORT} style={{ display: "block", flex: 1, width: "100%", minWidth: 0, padding: "12px 13px", borderRadius: 8, border: "1px solid " + C.field, background: C.surface, color: C.text, fontSize: 14, boxSizing: "border-box", outline: "none", height: 44 }} />
        {mode === "routes" ? <button onClick={() => { setDf(af); setSheet(true); }} style={{ ...rowBtn(nF), justifyContent: "center" }}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><path d="M4 6h16M7 12h10M10 18h4" /></svg>{"Filters" + (nF ? " (" + nF + ")" : "")}</button> : null}
      </div>
      {mode === "routes" ? <>
      <FinderChipLine chips={afChips} onClearAll={() => setAf(a => ({ ...DEF, sortBy: a.sortBy }))} C={C} />
      {/* No count after a failed read: "0 routes" above "Couldn't search routes" reads as an empty area. */}
      {/* ONE SENTENCE OF WHAT IS FILTERED (batch B, item 11): the count and the active filters' own chip labels, "42 climbs ·
          Sport · 5.8–5.10 · 2+ pitches". The order is on the Sort button above it. */}
      {/* Not while an area is still to be picked: there is no list yet, and the Sort control ordered nothing (UI audit, 2026-12-25). */}
      {needsArea ? null : <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 4, padding: "0 2px" }}>
        {!needsArea && !(error && total == null && !all.length) ? <div style={{ fontSize: 12, color: C.textMuted, minWidth: 0, overflowWrap: "anywhere" }}>{countText + (wide && afChips.length ? " · " + afChips.map(c => c.label).join(" · ") : "")}</div> : <span />}
        <span style={{ position: "relative", flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 4, minHeight: 32, padding: "0 4px", fontSize: 13, fontWeight: 700, color: C.text }}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" /></svg>
          <span aria-hidden="true" style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{"Sort: " + ((sortChoices(af.discs).find(o => o[0] === sortFor(af.discs, af.sortBy)) || ["", ""])[1])}</span>
          <select aria-label="Sort routes" value={sortFor(af.discs, af.sortBy)} onChange={e => { const v = e.target.value; setAf(a => ({ ...a, sortBy: v })); }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", fontSize: 16, border: "none", margin: 0 }}>
            {sortChoices(af.discs).map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}
          </select>
        </span>
      </div>}
      </> : null}
      </div>
      </div>
      {/* Export CSV sits UNDER the pinned bar, not in it (owner, 2026-11-14: "move the export csv lower so that it doesn't
          stick when you scroll"): it scrolls away with the results. */}
      {mode === "routes" && !needsArea && wide && all.length ? <div style={{ display: "flex", gap: 8, alignItems: "center", margin: "12px 0 0" }}><button onClick={() => downloadCsv("climbmatch-route-finder-" + localYmd(), ["Climb", "Grade", "Discipline", "Pitches", "Stars", "Area", "Wall or area"], all.map(r => [r.name, rowGrade(r) === "—" ? "" : rowGrade(r), r.discipline ? discLabel(r.discipline) : "", r.pitches > 0 ? r.pitches : "", r.stars != null ? Math.round(r.stars * 10) / 10 : "", trailOf(r.area_id).map(c => c.name).join(" › "), (areaNames && areaNames[r.area_id]) || ""]))} title="The loaded results as a spreadsheet" style={{ ...BTN_SECONDARY(C), ...CHIP }}>{/* It exports what is LOADED: "(40)" under "703 routes" read as a different count. */"Export CSV (" + (total != null && total > all.length ? all.length + " of " + total.toLocaleString() + " loaded" : all.length) + ")"}</button></div> : null}
      {/* ONE LINE, AND ONLY OVER THE ROUTES (UI audit, 2026-12-25): it was a three-line card, and it stayed up on Areas, whose
          search covers the whole of the place the finder was opened from (scope), not the picked area. The path bar above already names that place. */}
      {mode === "routes" && loc.id !== scope.id ? (
        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "8px 0 0", padding: "0 2px", minHeight: 44 }}>
          <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: C.textSub, lineHeight: 1.35, overflowWrap: "anywhere" }}>{"Searching in "}<span style={{ fontWeight: 800, color: C.text }}>{loc.name}</span></div>
          <button onClick={() => setLoc(scope)} style={{ ...CHIP, flexShrink: 0, padding: "8px 12px", minHeight: 36, fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", border: "1px solid " + C.border, background: C.card, color: C.text }}>Change area</button>
        </div>
      ) : null}
      {mode === "areas" ? (
        !qD.trim() ? <div style={{ fontSize: 13, color: C.textMuted, textAlign: "center", padding: "24px 12px", lineHeight: 1.5 }}>{"Type a name to find any area, crag or peak in " + scope.name + "."}</div>
        : la ? <LoadingRows C={C} label="Loading…"/>
        : ea ? <div style={{ color: C.red, fontSize: 13 }}>Couldn't search areas — check your connection and try again.</div>
        : !areaHits || !areaHits.length ? <EmptyState C={C} icon="search" action={<RoutesInsteadHint C={C} onSearchRoutes={() => setMode("routes")} />}>No areas match.</EmptyState>
        : <>
          {areaHits.map(a => (
            <div key={a.id} {...clickable(() => onJumpToArea(a))} style={{ display: "flex", alignItems: "center", gap: 12, background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "12px 12px", marginBottom: 8, cursor: "pointer" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: C.text, lineHeight: 1.3, overflowWrap: "anywhere" }}>{a.name}</div>
                <div style={{ fontSize: 12, color: C.textMuted, overflowWrap: "anywhere" }}>{[ATYPE[a.area_type] || a.area_type, a.parent_name].filter(Boolean).join(" · ")}</div>
              </div>
              {a.route_count > 0 ? <span style={{ fontSize: 12, color: C.textMuted, flexShrink: 0 }}>{a.route_count.toLocaleString() + " climb" + (a.route_count !== 1 ? "s" : "")}</span> : null}
            </div>
          ))}
          {areaSearchTotal(areaHits) > areaHits.length ? <div style={{ fontSize: 12, color: C.textMuted, padding: "12px 4px", textAlign: "center" }}>{"Closest " + areaHits.length + " of " + areaSearchTotal(areaHits).toLocaleString() + " — keep typing to narrow."}</div> : null}
        </>
      ) : <>
      {/* PICK AN AREA FIRST on a state (FINDER_NEEDS_AREA). The filters still apply once one is
          picked; typing a climb's name searches the whole state straight away.  The heading
          is the only instruction: the owner asked for no paragraph explaining the finder here. */}
      {needsArea ? <>
        <SL C={C}>{"Pick an area in " + loc.name}</SL>
        {lk ? <LoadingRows C={C} label="Loading…"/> : null}
        {ek && !(locKids && locKids.length) ? <div style={{ color: C.red, fontSize: 13 }}>{"Couldn't load the areas in " + loc.name + " — check your connection and try again."}</div> : null}
        {(locKids || []).filter(a => a.route_count > 0).map(a => (
          <div key={a.id} {...clickable(() => setLoc(a))} style={{ display: "flex", alignItems: "center", gap: 12, background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: "12px 12px", marginBottom: 8, cursor: "pointer" }}>
            <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 700, color: C.text, overflowWrap: "anywhere" }}>{a.name}</span>
            <span style={{ fontSize: 12, color: C.blue, fontWeight: 600, flexShrink: 0 }}>{a.route_count.toLocaleString() + " climb" + (a.route_count !== 1 ? "s" : "") + " →"}</span>
          </div>
        ))}
      </> : <>
      {af.minStars ? <div style={{ fontSize: 12, color: C.textMuted, margin: "8px 2px", lineHeight: 1.45 }}>{"Unrated climbs still show."}</div> : null}
      {qD.trim() && !ea && !la && !heldHits ? <SearchModeHint C={C} q={qD} areas={areaHits} total={areaHits ? areaSearchTotal(areaHits) : 0} onSearchAreas={() => setMode("areas")} /> : null}
      {error && !all.length ? <div style={{ color: C.red, fontSize: 13 }}>Couldn't search routes — check your connection and try again.</div> : null}
      {pageFailed && !all.length ? <button onClick={() => { refetch(); }} style={{ ...BTN_SECONDARY(C), ...CHIP, marginTop: 8 }}>Try again</button> : null}
      {error && batch && all.length ? <div style={{ color: C.textMuted, fontSize: 13 }}>Couldn't refresh just now — showing the results from your last load.</div> : null}
      {/* GROUPED BY WALL on a wall sort: a heading opens the wall's page and saves it; the rows under
          it then drop the wall's name, which the heading already says. */}
      {/* THE LIST IS A TABLE (owner, 2026-12-25, picked from a mockup): one set of column headings, tappable to sort, over
          rows that lead with the grade; on a wall order the wall headings sit between the rows. */}
      {all.length ? <FinderTableHead C={C} table={tableKind} sortBy={sortFor(af.discs, af.sortBy)} choices={sortChoices(af.discs).map(o => o[0])} onSort={v => setAf(a => ({ ...a, sortBy: v }))} /> : null}
      {all.map((r, i) => {
        const wall = areaNames && areaNames[r.area_id];
        const head = grouped && (i === 0 || all[i - 1].area_id !== r.area_id);
        // THE AREA PATH PRINTS ONCE, over the first wall of each run that shares it (UI audit, 2026-12-25): it was repeated
        // over every wall, two or three lines each, so ten walls of one crag said the crag's path ten times.
        const trail = head ? shownTrailOf(r.area_id).map(c => c.name).join(" › ") : "";
        const newTrail = !!trail && (i === 0 || trail !== shownTrailOf(all[i - 1].area_id).map(c => c.name).join(" › "));
        const booked = (bookmarks || []).includes(r.area_id);
        return <Fragment key={r.id}>
          {head && newTrail ? <div style={{ margin: i ? "24px 0 0" : "12px 0 0", padding: "0 2px", fontSize: 12, fontWeight: 600, color: C.textMuted, lineHeight: 1.35, overflowWrap: "anywhere" }}>{trail}</div> : null}
          {head ? (
            <div style={{ display: "flex", alignItems: "center", gap: 12, margin: newTrail ? "0" : i ? "12px 0 0" : "8px 0 0", padding: "4px 2px", minHeight: 44, boxSizing: "border-box", borderBottom: "1px solid " + C.border }}>
              <button onClick={() => onJumpToArea({ id: r.area_id, name: wall || "" })} style={{ ...BTN_LINK(C), flex: 1, minWidth: 0, textAlign: "left", padding: "2px 0", fontSize: 14, fontWeight: 800, color: C.text, lineHeight: 1.3, overflowWrap: "anywhere" }}>{wall || "This wall"}{peakElev && peakElev[r.area_id] ? <span style={{ fontSize: 12, fontWeight: 600, color: C.textSub }}>{" · " + (uElevN(peakElev[r.area_id]) ?? 0).toLocaleString() + " " + uElevUnit()}</span> : null}{" ›"}</button>
              {onToggleBookmark ? <button onClick={() => onToggleBookmark(r.area_id)} aria-label={booked ? "Remove " + (wall || "this wall") + " from Saved" : "Save " + (wall || "this wall")} style={{ ...savePill(booked), alignSelf: "center" }}>{booked ? "★ Saved" : "☆ Save"}</button> : null}
            </div>
          ) : null}
          <RouteRow r={r} onOpen={onOpen} C={C} table={tableKind} areaName={grouped ? null : [...shownTrailOf(r.area_id).map(c => c.name), wall].filter(Boolean).join(" › ") || null} />
        </Fragment>;
      })}
      {isLoading && <LoadingRows C={C} label="Loading…"/>}
      {/* A page that failed is asked for AGAIN: the button used to move on to the next one, leaving 40 climbs out of the list. */}
      {!isLoading && pageFailed && all.length ? <div style={{ color: C.red, fontSize: 13, margin: "12px 2px 8px" }}>Couldn't load more climbs — check your connection.</div> : null}
      {/* How far down the list you are (NN/g: show the number loaded and the total beside a Load more). */}
      {!isLoading && hasMore && total != null && !pageFailed ? <div style={{ fontSize: 12, color: C.textMuted, textAlign: "center", margin: "12px 0 4px" }}>{"Showing " + all.length.toLocaleString() + " of " + total.toLocaleString()}</div> : null}
      {!isLoading && hasMore ? <button onClick={() => { if (pageFailed) refetch(); else setPageAt({ key: listKey, n: page + 1 }); }} style={{ width: "100%", padding: 12, borderRadius: 8, border: "1px solid " + C.border, background: C.surface, color: C.blue, fontSize: 13, fontWeight: 700, cursor: "pointer", marginTop: 4 }}>{pageFailed ? "Try again" : "Load more"}</button> : null}
      {/* A star minimum no longer empties a search (0334: unrated climbs stay in), so the
          explanation left is the grade range's: a route with no readable grade fails it. */}
      {/* The app's own empty list (EmptyState), saying WHAT missed (the typed name, the filters, or both) with a way out
          (Baymard: a zero-result filter set offers a clear exit). The grade and figure explanations are kept. */}
      {!isLoading && !error && !all.length && !waiting && <EmptyState C={C} icon="search" action={nF ? <button onClick={() => setAf(a => ({ ...DEF, sortBy: a.sortBy }))} style={{ ...BTN_SECONDARY(C), ...CHIP }}>Clear filters</button> : null}>{(() => {
        const noun = finderNoun(af.discs, 2).trim(), words = qD.trim();
        const lead = words ? (nF ? "No " + noun + " named “" + words + "” match these filters." : "No " + noun + " named “" + words + "” in " + loc.name + ".") : "No " + noun + " match these filters.";
        return lead + (gradeOn ? " A climb must fit every grade range set, and one with no grade on the scales you picked is hidden — try widening a range or setting it back to Any." : figureSet(af) ? " Climbs missing a figure you filter on, such as length, are hidden." : "");
      })()}</EmptyState>}
      </>}
      </>}

      {/* Under the list of areas and climbs, as on the area page: a search that did not find it is
          exactly when a climber adds it. Files into the area the finder is looking in. */}
      {!isLoading && !la ? <AddHereFooter area={loc} onAddClimb={onAddClimb} onAddArea={onAddArea} C={C} /> : null}


      {/* THE FILTERS SHEET is FinderFilterSheet (below), shared with the area page's own climb list. */}
      {sheet ? <FinderFilterSheet title="Filter routes" df={df} setDf={setDf} onClose={() => setSheet(false)} onApply={() => { setAf(dropUnfit(df)); setSheet(false); }} showLabel={draftTotal == null || draftCounting ? "Show" + finderNoun(df.discs, 2) : "Show " + draftTotal.toLocaleString() + finderNoun(df.discs, draftTotal)} uElevN={uElevN} uElevUnit={uElevUnit} C={C} /> : null}
    </div>
  );
}

/** The Filters sheet: the Route finder's, and the area page's climb list's (owner note, 2026-11-25: "on area pages ... the
    filters button isn't showing all the filters like we have on the route finder"). One component, so the two can never
    offer different filters again. `discOptions` narrows Discipline to the ones a list holds; `onePlace` leaves out Peak
    elevation and Prominence, which on one area's own list would keep every climb or none. */
export function FinderFilterSheet({ title, df, setDf, onClose, onApply, showLabel, discOptions, onePlace, uElevN, uElevUnit, C }: { title: string; df: RouteFinderPanelFilters; setDf: (fn: (d: RouteFinderPanelFilters) => RouteFinderPanelFilters) => void; onClose: () => void; onApply: () => void; showLabel: string; discOptions?: string[] | null; onePlace?: boolean; uElevN: RouteFinderPanelProps["uElevN"]; uElevUnit: RouteFinderPanelProps["uElevUnit"]; C: typeof Palette }) {
  const metric = isMetric(uElevUnit), eU = uElevUnit(), dU = metric ? "km" : "mi";
  const chip = (label: string, on: boolean, fn: () => void) => <button key={label} onClick={fn} aria-pressed={on} style={{ ...CHIP, border: "1px solid " + (on ? C.brand : C.border), background: on ? "transparent" : C.surface, color: on ? C.text : C.textSub, fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>{label}</button>;
  const lab = (t: string) => <SL C={C}>{t}</SL>;
  /* Portalled to <body>, and not because 300 was too low a z-index. #appscroll — the
          tab's scroll container — carries `animation-fill-mode: both`, which makes it a
          permanent stacking context at z-index auto. Every fixed overlay rendered inside it
          is therefore trapped below the app header + primary nav (z-index 30), whatever
          z-index it asks for. This sheet opens at 88vh, so its top 81px — the whole title
          row and the × — sat behind the tabs, with the × not even clickable. Same reason
          RouteDetail portals its own sheets.

          A FULL-HEIGHT SCREEN, not an 88vh bottom sheet (owner, 2026-10-21: on a phone the
          Discipline row was hidden under the header, the × misbehaved and Show routes did
          nothing). On iOS `vh` is the viewport with the browser toolbar HIDDEN, so an 88vh sheet
          pinned to the bottom of a shorter visible area overflowed off the TOP: the title, the ×
          and the Discipline chips sat under the browser's own bar, and Show routes was the last
          thing in a long scroll. Now it fills the visible area like Mountain Project's filter
          screen — the title row clears the notch (safe-area-inset-top), the list scrolls between,
          and Clear all / Show N routes are pinned at the bottom above the home indicator. 
          Discipline is the FIRST row (owner, 2026-10-28): it is the filter climbers reach for. */
  return createPortal(
        <div onClick={onClose} role="dialog" aria-modal="true" aria-label={title} style={{ position: "fixed", inset: 0, background:C.scrim, zIndex: 300, display: "flex", alignItems: "stretch", justifyContent: "center" }}>
          <div onClick={e => e.stopPropagation()} style={{ background: C.bg, width: "100%", maxWidth: 520, height: "100%", display: "flex", flexDirection: "column", boxSizing: "border-box" }}>
            <div style={{ zIndex: 2, background: C.bg, borderBottom: "1px solid " + C.border, flexShrink: 0, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "calc(env(safe-area-inset-top) + 12px) 16px 12px" }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{title}</div>
              <button onClick={onClose} aria-label="Close" style={POP_CLOSE}>✕</button>
            </div>
            {/* overscrollBehavior: without it a drag that reaches the end of this list keeps going on
                the page behind the sheet (the document is the scroller here), so the sheet reads as
                stuck — the same chaining #684 fixed on the other sheets. */}
            <div style={{ padding: "0 16px 16px", overflowY: "auto", overscrollBehavior: "contain", flex: 1, minHeight: 0 }}>
            {lab("Discipline")}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {/* Tick as many as you like; a range stays only while every ticked discipline shares its scale. */}
              {DISCIPLINES.filter(d => d[0] && (!discOptions || discOptions.includes(d[0]) || df.discs.includes(d[0]))).map(d => chip(d[1], df.discs.includes(d[0]), () => setDf(x => { const discs = x.discs.includes(d[0]) ? x.discs.filter(v => v !== d[0]) : [...x.discs, d[0]]; return { ...withDiscs(x, discs), sortBy: !discs.length && (x.sortBy === "grade_asc" || x.sortBy === "grade_desc") ? FINDER_DEF.sortBy : x.sortBy }; })))}
            </div>
            {df.discs.length > 1 ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8 }}>{"Showing " + df.discs.map(discLabel).join(" + ") + " climbs."}</div> : null}
            {lab("Grade")}
            {(() => {
              const scales = gradeScalesFor(df.discs);
              if (!df.discs.length) return <div style={{ fontSize: 13, color: C.textMuted }}>Pick a discipline above to filter by grade — grades aren't comparable across climbing types.</div>;
              if (!scales.length) return <div style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.45 }}>{df.discs.map(discLabel).join(" and ") + " are graded on different scales, so a grade range can't cover them together. Pick disciplines that share a scale, such as Sport and Trad."}</div>;
              // ONE RANGE PER SCALE, all at once (0550): an alpine climber sets 5.7–5.9 on rock AND "up to Easy" on snow.
              // The first scale is always shown; the others open from "+ Snow", "+ WI / AI ice"… so a sport climber
              // still sees one From/To pair. A row opened and left at Any/Any is kept in `gr` as ["", ""] so it stays
              // on screen, and gradeRangesOf ignores it.
              const rs = gradeRangesOf(df), raw = df.gr || {};
              const rows = scales.filter((s, i) => i === 0 || !!rs[s] || !!raw[s]), more = scales.filter(s => rows.indexOf(s) < 0);
              const opened = (d: RouteFinderPanelFilters): RouteFinderPanelGradeRanges => { const o: RouteFinderPanelGradeRanges = {}, ok = gradeScalesFor(d.discs), r0 = d.gr || {}; for (const k of ok) if (r0[k]) o[k] = ["", ""]; return { ...o, ...gradeRangesOf(d) }; };
              const setRange = (s: string, lo: string, hi: string) => setDf(d => { const o = opened(d); o[s] = [lo, hi]; return withRanges(d, o); });
              const dropRow = (s: string) => setDf(d => { return withRanges(d, Object.fromEntries(Object.entries(opened(d)).filter(e => e[0] !== s))); });
              const sel = (label: string, scale: string, val: string, opts: RouteFinderPanelGrade[], set: (v: string) => void) => (
                <label style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: C.textMuted, fontWeight: 700 }}>{label}
                  <select aria-label={label + " " + (scales.length > 1 ? (SCALE_NAMES[scale] || scale) + " " : "") + "grade"} value={val} onChange={e => set(e.target.value)} style={{ padding: "12px 12px", borderRadius: 8, border: "1px solid " + (val ? C.blue : C.field), background: val ? C.blueBg : C.surface, color: val ? C.onSolid : C.text, fontSize: 14, fontWeight: 700 }}>
                    <option value="">Any</option>
                    {opts.map(o => <option key={o[0]} value={o[0]}>{o[0]}</option>)}
                  </select>
                </label>
              );
              const setN = Object.keys(rs).length;
              return (
                <div>
                  {rows.map((s, i) => {
                    const sc = scaleOptions(s, df.discs), cur = rs[s] || ["", ""];
                    const iLo = cur[0] ? sc.findIndex(o => o[0] === cur[0]) : -1, iHi = cur[1] ? sc.findIndex(o => o[0] === cur[1]) : -1;
                    return <div key={s} style={{ marginTop: i ? 12 : 0 }}>
                      {scales.length > 1 ? <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: C.textSub }}>{SCALE_NAMES[s] || s}</span>
                        {i ? <button onClick={() => dropRow(s)} aria-label={"Remove the " + (SCALE_NAMES[s] || s) + " grade"} style={{ ...BTN_LINK(C), fontSize: 12, color: C.textMuted, textDecoration: "underline", padding: "8px 4px" }}>Remove</button> : null}
                      </div> : null}
                      {/* Each end only offers grades on its own side of the other, so the pair can never
                          describe an empty range. */}
                      <div style={{ display: "flex", gap: 12 }}>
                        {sel("From", s, cur[0], iHi >= 0 ? sc.slice(0, iHi + 1) : sc, v => setRange(s, v, cur[1]))}
                        {sel("To", s, cur[1], iLo >= 0 ? sc.slice(iLo) : sc, v => setRange(s, cur[0], v))}
                      </div>
                    </div>;
                  })}
                  {more.length ? <div style={{ marginTop: 12 }}>
                    <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 700, marginBottom: 8 }}>Add another grade</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{more.map(s => chip("+ " + (SCALE_NAMES[s] || s), false, () => setDf(d => { const o = opened(d); o[s] = ["", ""]; return withRanges(d, o); })))}</div>
                  </div> : null}
                  {setN > 1 ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8, lineHeight: 1.45 }}>A climb must fit every grade you set. A grade left at From: Any is a limit, so “up to Easy Snow” also keeps climbs with no snow grade, as long as they fit another grade you set.</div>
                    : setN === 1 ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8, lineHeight: 1.45 }}>{"Routes with no " + (scales.length > 1 ? (SCALE_NAMES[Object.keys(rs)[0]] || "") + " " : "readable ") + "grade are hidden while a grade range is set."}</div> : null}
                </div>
              );
            })()}
            {/* No Sort by row here (owner note, 2026-11-25: "remove the sorting options on the filter page"): the order is
                the Sort button beside Filters, applied at once. A sheet that also held it set the order twice. */}
            {lab("Minimum stars")}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{([[0, "Any"], [2, "★★+"], [3, "★★★+"], [4, "★★★★+"]] as [number, string][]).map(o => chip(o[1], df.minStars === o[0], () => setDf(d => ({ ...d, minStars: o[0] }))))}</div>
            {/* 0334: an unrated climb is not ruled out. 2 of 90,084 sport climbs had a rating when this
                was written, so the old rule turned every star search into an empty list. */}
            <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8, lineHeight: 1.45 }}>Unrated climbs still show.</div>
            {fitsDiscs(df.discs, "minPitches") ? <>
            {lab("Pitches")}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{([[0, "Any"], [1, "1 (single)"], [2, "2+ (multi-pitch)"], [3, "3+"], [5, "5+"], [10, "10+"]] as [number, string][]).map(o => chip(o[1], o[0] === 1 ? df.maxPitches === 1 : df.minPitches === o[0] && df.maxPitches !== 1, () => setDf(d => ({ ...d, minPitches: o[0], maxPitches: o[0] === 1 ? 1 : d.maxPitches === 1 || d.maxPitches < o[0] ? 0 : d.maxPitches }))))}</div>
            {/* 1 is EXACTLY one, as Mountain Project's "Exactly 1": it read "1+ (single)" and kept every multi-pitch climb, so it filtered nothing. */}
            {/* A pitch RANGE (owner note): the row above is the least, this one the most. A "most" below the least is cleared. */}
            <div style={{ fontSize: 12, color: C.textMuted, margin: "12px 0 8px" }}>Up to</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{([[0, "Any"], [2, "2"], [3, "3"], [5, "5"], [10, "10"]] as [number, string][]).filter(o => !o[0] || !df.minPitches || o[0] >= df.minPitches).map(o => chip(o[1], df.maxPitches === o[0], () => setDf(d => ({ ...d, minPitches: d.minPitches === 1 ? 0 : d.minPitches, maxPitches: o[0] }))))}</div>
            </> : null}
            {fitsDiscs(df.discs, "len") ? <>
            {lab("Length")}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{LEN_BUCKETS.map(o => chip(lenLabel(o, uElevN, uElevUnit), df.len === o[0], () => setDf(d => ({ ...d, len: o[0] }))))}</div>
            {df.len !== "any" ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8, lineHeight: 1.45 }}>Climbs with no length on record are hidden.</div> : null}
            </> : null}
            {/* Recorded mostly on mountain routes (0369's header has the counts), so each says what a
                climb without the figure does: it is hidden while the filter is set, as an ungraded climb is by a grade range. */}
            {fitsDiscs(df.discs, "gain") ? <>
            {lab("Elevation gain")}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{GAIN_BUCKETS.map(o => chip(rangeLabel(o, metric, eU), df.gain === o[0], () => setDf(d => ({ ...d, gain: o[0] }))))}</div>
            {lab("Round trip")}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{TRIP_BUCKETS.map(o => chip(rangeLabel(o, metric, dU), df.trip === o[0], () => setDf(d => ({ ...d, trip: o[0] }))))}</div>
            {/* Not on an area page's own list (onePlace): every climb there stands on the one peak or crag, so a peak
                elevation or prominence minimum would keep all of them or none. */}
            {!onePlace ? <>
            {fitsDiscs(df.discs, "elev") ? <>
            {lab("Peak elevation")}
            {/* A RANGE (owner note, 2026-12-17): the row is the least, the one under it the most; a "most" below the least is hidden, and picking one under it clears the least. */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{PEAK_ELEV_MINS.map(o => chip(minLabel(o, metric, eU), (df.elev || "any") === o[0], () => setDf(d => ({ ...d, elev: o[0], elevMax: o[0] !== "any" && peakStop(d.elevMax) <= peakStop(o[0]) ? "any" : d.elevMax }))))}</div>
            <div style={{ fontSize: 12, color: C.textMuted, margin: "12px 0 8px" }}>Up to</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{PEAK_ELEV_MINS.filter(o => o[0] === "any" || peakStop(o[0]) > peakStop(df.elev)).map(o => chip(o[0] === "any" ? "Any" : maxLabel(o, metric, eU), (df.elevMax || "any") === o[0], () => setDf(d => ({ ...d, elevMax: o[0] }))))}</div>
            </> : null}
            {lab("Prominence")}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{PROM_MINS.map(o => chip(minLabel(o, metric, eU), df.prom === o[0], () => setDf(d => ({ ...d, prom: o[0] }))))}</div>
            </> : null}
            {FIGURE_KEYS.some(k => df[k] && df[k] !== "any") ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 8, lineHeight: 1.45 }}>Climbs missing this figure are hidden.</div> : null}
            </> : null}
            </div>
            <div style={{ flexShrink: 0, display: "flex", gap: 8, padding: "12px 16px calc(env(safe-area-inset-bottom) + 12px)", borderTop: "1px solid " + C.border, background: C.bg }}>
              <button onClick={() => setDf(d => ({ ...FINDER_DEF, sortBy: d.sortBy }))} style={{ ...BTN_LG, flex: 1, border: "1px solid " + C.border, background: C.surface, color: C.textSub }}>Clear all</button>
              <button onClick={onApply} style={{ ...BTN_LG, flex: 2, border: "none", ...SOLID_FILL(C), color:C.onSolid }}>{showLabel}</button>
            </div>
          </div>
        </div>, document.body);
}
