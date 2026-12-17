// AREA WARNINGS (0662, owner-approved 2026-12-09): a signed-in climber raises a TIME-LIMITED access or hazard
// warning on an area. It publishes at once, marked "Reported by a climber", and also waits on the Review desk.
// One list of kinds, read by the sheet that raises one, the banner that shows it and the Review desk. The
// database's shape CHECK (contributions_area_warning_shape_ck) names the same keys; check:area-warnings
// compares the two.
export const AREA_WARNING_KINDS = [
  ["closure", "Closure"],
  ["nesting", "Nesting closure"],
  ["loose_rock", "Loose rock"],
  ["fixed_gear", "Bad fixed gear"],
  ["road", "Road or gate"],
  ["other", "Other hazard"],
];
export const areaWarningLabel = (k) => (AREA_WARNING_KINDS.find((x) => x[0] === k) || [null, "Warning"])[1];
export const AREA_WARNING_MIN = 10, AREA_WARNING_MAX = 400;
export const AREA_WARNING_DEFAULT_DAYS = 30, AREA_WARNING_MAX_DAYS = 180;
// A YYYY-MM-DD date `n` days after `ymd`, counted on the calendar (noon, so a DST change cannot move the day).
export function addDaysYmd(ymd, n) {
  const d = new Date(String(ymd) + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
// The warnings still running on the climber's own LOCAL day: area_warnings_at keeps a day of slack for time zones.
// Only the END is tested here: a warning starts the day it is raised, and a raiser a time zone ahead of the reader
// would otherwise hide it from the reader until their own tomorrow ("it publishes at once").
export const activeAreaWarnings = (rows, today) => (rows || []).filter((w) => w && w.ends && String(w.ends) >= today);
