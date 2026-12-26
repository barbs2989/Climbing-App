// lib/ticks.js — which logged climbs count as done. One rule for the logbook, objectives, badges, Ranks' demo board,
// the grade charts and the résumé, and the same list the database uses (private.objective_live, leaderboard,
// leaderboard_breakdown, route_stats): check:target-ask compares them.

/** The ticks that are not a completed climb. Any other tick is one, so a new style word counts without being listed. */
export const NOT_A_COMPLETION = ["Attempt", "Turned around", "Fell", "Hung", "Project", "Conditions"];

/**
 * What a style word means, in one line, shown under the log form's chips for the one picked. A word that says itself
 * (Lead, Summit, Send) has none.
 * @type {Record<string, string>}
 */
export const TICK_MEANS = {
  "Onsight": "Clean on your first try, knowing nothing about the moves beforehand.",
  "Flash": "Clean on your first try, after getting tips or watching someone on it.",
  "Redpoint": "Led clean, after an earlier try.",
  "Pinkpoint": "Led clean after an earlier try, with the draws or gear already in place.",
  "Swapped leads": "You and your partner took turns leading the pitches.",
  "Solo": "Climbed without a rope. If you roped up alone, pick Lead.",
  "Hung": "Rested on the rope along the way.",
  "Repeat": "You had already sent this one.",
  "Project": "Still working on it.",
};

/** The ticks the log form asks "why didn't you finish?" on. A Project has not been given up, and is not asked. */
export const NONCOMPLETION_TICKS = ["Attempt", "Turned around", "Fell", "Hung"];

/**
 * Did this log finish the climb? A log with no tick and no stars is an older conditions-only report
 * (lib/tripReportRow.js isScoutRow, and 0644), so it did not.
 * @param {string | null | undefined} tick @param {number | null} [stars]
 */
export function isCompletedTick(tick, stars) {
  return !NOT_A_COMPLETION.includes(tick || "") && !(!tick && stars == null);
}

/** The disciplines graded by difficulty. Mountaineering and scrambling are walk-ups graded by class. */
export const SEND_CATS = ["sport", "trad", "toprope", "bouldering", "alpine", "ice", "mixed", "aid"];

/**
 * Did the climber get up this climb under their own lead? The profile's "hardest logged" rule, in one place for the
 * log form's send moment: a completion, not a follow, and a top-rope only on a top-rope climb. A Summit is the summit
 * moment's, not this one's.
 * @param {string | null | undefined} tick @param {string} cat the climb's discipline (catOf)
 */
export function countsAsSend(tick, cat) {
  const t = tick || "";
  if (!t || t === "Summit" || t === "Follow" || NOT_A_COMPLETION.includes(t)) return false;
  if (!SEND_CATS.includes(cat)) return false;
  return !(t === "Top-rope" && cat !== "toprope");
}
