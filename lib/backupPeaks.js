// DRIER PEAKS NEARBY: when the week looks wet on the climb you planned, which peaks within a drive look drier?
// (climbable.day audit, 2026-12-24: a weather site for climbers ranks backup peaks for a washed-out objective.)
// The pure half — which peaks to ask about, and how the answers rank — so scripts/check-alpine-conditions.mjs
// runs it without a browser or a network. The component is src/components/BackupPeaks.tsx.
import { haversineMi } from "./areaBrowserShared.js";
import { localDays, accumIdx } from "./alpineConditions.js";
import { DRY_DAY_IN } from "./conditionsScore.js";

export const BACKUP_MI = 60;      // straight-line reach. Ours: far enough to cross a range to its dry side.
export const BACKUP_APART_MI = 12; // neighbours share a forecast, so one peak stands for those this close to it
export const BACKUP_MAX = 50;     // points in the one forecast request
// A backup for a mountain route is another mountain climb, not a boulder or a bolted wall filed as a peak.
export const BACKUP_DISCIPLINES = ["alpine", "mountaineering", "scrambling"];

/** @param {{lat: number, lng: number} | null | undefined} pt */
export function backupBounds(pt) {
  if (!pt) return null;
  const d = BACKUP_MI / 69, dLng = d / Math.max(0.2, Math.cos(pt.lat * Math.PI / 180));
  return { minLat: pt.lat - d, maxLat: pt.lat + d, minLng: pt.lng - dLng, maxLng: pt.lng + dLng };
}

/** The peaks to ask about: nearest first, each at least BACKUP_APART_MI from the climb and from every one already kept.
 * @param {{lat: number, lng: number}} pt
 * @param {ReadonlyArray<{id: string, name: string, lat: number | null, lng: number | null, elevation_ft?: number | null, disciplines?: string[] | null}> | null | undefined} rows
 * @returns {Array<{id: string, name: string, lat: number, lng: number, elevFt: number | null, mi: number}>} */
export function backupCandidates(pt, rows) {
  const near = [];
  (rows || []).forEach(function (a) {
    if (!a || a.lat == null || a.lng == null || !(a.disciplines || []).some(function (d) { return BACKUP_DISCIPLINES.includes(d); })) return;
    const mi = haversineMi(pt, a);
    if (mi <= BACKUP_MI && mi >= BACKUP_APART_MI) near.push({ id: a.id, name: a.name, lat: +a.lat, lng: +a.lng, elevFt: a.elevation_ft != null ? +a.elevation_ft : null, mi: mi });
  });
  near.sort(function (x, y) { return x.mi - y.mi; });
  const out = [];
  near.forEach(function (p) { if (out.length < BACKUP_MAX && out.every(function (q) { return haversineMi(p, q) >= BACKUP_APART_MI; })) out.push(p); });
  return out;
}

/** One point's week: the local dates that stay under DRY_DAY_IN, and the week's rain and snow (as water). A day is counted by
 * the hours that began in it (accumIdx), as the card above counts it. Null when any hour is missing: a gap is not a dry day.
 * @returns {{days: Array<{date: string, dry: boolean}>, dry: number, inch: number} | null} */
export function dryWeek(fc) {
  const P = fc && fc.hourly && fc.hourly.precipitation;
  if (!P || !P.length) return null;
  const days = []; let inch = 0;
  for (const d of localDays(fc)) {
    let s = 0;
    for (const i of accumIdx(fc, d.hours)) { if (typeof P[i] !== "number") return null; s += P[i]; }
    inch += s; days.push({ date: d.date, dry: s < DRY_DAY_IN });
  }
  return { days: days, dry: days.filter(function (d) { return d.dry; }).length, inch: inch };
}

/** @typedef {{days: Array<{date: string, dry: boolean}>, dry: number, inch: number}} DryWeek */
/** The compared peaks with MORE dry days than the climb, best first: dry days, then less rain, then nearer.
 * @template {{mi: number}} T
 * @param {{dry: number}} own
 * @param {Array<T & {week: DryWeek | null}>} rows
 * @returns {Array<T & {week: DryWeek}>} */
export function drierPeaks(own, rows) {
  return rows.flatMap(function (r) { return r.week && r.week.dry > own.dry ? [{ ...r, week: r.week }] : []; })
    .sort(function (x, y) { return y.week.dry - x.week.dry || x.week.inch - y.week.inch || x.mi - y.mi; });
}
