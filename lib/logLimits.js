// lib/logLimits.js — the numbers a climb log can hold. The form drops one outside these and says so beside its box;
// sent anyway, the database refuses the WHOLE log (its checks: rappel_count 0-200, rappel_longest_m 1-200).
/** @type {Record<string, [number, number]>} */
const LIMITS = { rapCount: [0, 200], rapLongestM: [1, 200], partySize: [1, 500], freezingFt: [0, 30000] };

/** Is this answer a number the log cannot hold? Blank is not wrong. @param {string} key @param {unknown} v */
export function outOfRange(key, v) {
  const lim = LIMITS[key];
  if (!lim || v == null || String(v).trim() === "") return false;
  const n = Number(v);
  return !isFinite(n) || Math.round(n) < lim[0] || Math.round(n) > lim[1];
}

/** Today on this phone, as YYYY-MM-DD. */
export function localToday(now = new Date()) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** Can a climb be logged on this day? A cleared box is "", and a typed date can pass the picker's own limit. @param {string} d @param {string} [today] */
export function okLogDate(d, today = localToday()) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d || "") && d >= "1900-01-01" && d <= today;
}
