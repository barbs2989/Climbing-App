// THE AGENT TEAM'S FIRE DRILL (docs/codebase/system-map.md, "The fire drill").
//
// Nothing in the app uses this file. It exists so the agent team can be shown to work from end to end without
// waiting for something real to break: a fault is planted HERE, the drill's check goes red on main, and the team
// has to notice it, find it, fix it, have the Reviewer read the fix, merge it and confirm the check is green again.
// It is ordinary code in an ordinary place on purpose, so that its fix needs nobody's approval.

/** Whole days from one date to another (both "YYYY-MM-DD"): the 1st to the 8th is 7. */
export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}
