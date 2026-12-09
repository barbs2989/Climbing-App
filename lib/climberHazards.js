/* HAZARDS CLIMBERS REPORTED that the route's own info does not state: ONE rule, read by the Overview banner
   (RouteDetail's rkFlagged), the Safety tab's one-line link (SafetyMatrix) and the Reports tab's HAZARDS list
   (ConsensusPanel), which is where they are listed and voted on (owner, 2026-12-02).
   The three used to build their own lists. Safety and the banner scanned every report as filed, while Reports
   scanned them with the ROAD tags removed (ROAD CONDITIONS on the same tab says those as sentences), so Safety
   could say "Climbers reported 1 hazard … See them in Conditions" about a hazard Reports did not list, and the jump
   found nothing to land on (code review of #4170). All three now scan withoutRoadTags(…), so every hazard the
   banner and Safety count is a row of Reports' HAZARDS: same reports, same routeKw, and Reports' own row rule
   (two reports, or the newest inside RECENT_DAYS) is the same test as the one below. */
import { isRoadTag, isRecent } from "../ClimbMatchCore.jsx";
import { routeKw } from "./routeKw.js";

/** The reports with their road tags taken off (a report that carries none is returned as it is).
 *  @template {{condTags?: string[] | null, date?: string | null}} T
 *  @param {T[] | null | undefined} acts
 *  @returns {T[]} */
export function withoutRoadTags(acts) {
  return (acts || []).map((a) => (a && (a.condTags || []).some(isRoadTag)) ? Object.assign({}, a, { condTags: /** @type {string[]} */ (a.condTags).filter((t) => !isRoadTag(t)) }) : a);
}

/** The hazards climbers reported that the route's hazards do not already state: two reports, or one recent.
 *  VOTES NEVER HIDE A REPORTED HAZARD (owner, 2026-12-09): "Gone now" votes do not take one off. They are information — the tally beside the hazard
 *  on the Conditions tab — and every rule that let them hide a report hid a fresh one somewhere.
 *  @param {{id?: string, hazards?: string[] | null, objHaz?: string[] | string | null}} route
 *  @param {{date?: string | null, condTags?: string[] | null}[] | null | undefined} activity  every report on the route
 *  @returns {{label: string, count: number, reports?: {date?: string | null}[]}[]} */
export function climberFlaggedHazards(route, activity) {
  const kw = routeKw(Object.assign({}, route, { activity: withoutRoadTags(activity) }));
  return kw.hazards.filter(isClimberFlagged);
}

/** A ROW of the Conditions tab's HAZARDS list (ConsensusPanel's hazRows, before its `extra` rows): two reports,
 *  or the newest inside RECENT_DAYS, official or not. isClimberFlagged starts from THIS test, so every hazard the
 *  Overview banner and the Safety line count is one of these rows and the jump always has a row to land on;
 *  check:climber-hazards holds both to it.
 *  @param {{count: number, lastDate?: string | null}} h  one of routeKw's hazards */
export function isReportsHazardRow(h) {
  return h.count >= 2 || (!!h.lastDate && isRecent(h.lastDate));
}

/** The test itself, for a caller that has already run routeKw over withoutRoadTags(…) and must not scan twice
 *  (SafetyMatrix, whose own scan also drives the confirmed chips): a HAZARDS row the route does not state.
 *  @param {{official?: boolean, count: number, lastDate?: string | null}} h  one of routeKw's hazards */
export function isClimberFlagged(h) {
  return !h.official && isReportsHazardRow(h);
}
