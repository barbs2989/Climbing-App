/* HAZARDS CLIMBERS REPORTED that the route's own info does not state: ONE rule, read by the Overview banner
   (RouteDetail's rkFlagged), the Safety tab's one-line link (SafetyMatrix) and the Reports tab's HAZARDS list
   (ConsensusPanel), which is where they are listed and voted on (owner, 2026-12-02).
   The three used to build their own lists. Safety and the banner scanned every report as filed, while Reports
   scanned them with the ROAD tags removed (ROAD CONDITIONS on the same tab says those as sentences), so Safety
   could say "Climbers reported 1 hazard … See them in Reports" about a hazard Reports did not list, and the jump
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
 *  @param {{hazards?: string[] | null}} route
 *  @param {{date?: string | null, condTags?: string[] | null}[] | null | undefined} activity  every report on the route
 *  @returns {{label: string, count: number, reports?: {date?: string | null}[]}[]} */
export function climberFlaggedHazards(route, activity) {
  const kw = routeKw(Object.assign({}, route, { activity: withoutRoadTags(activity) }));
  return kw.hazards.filter(isClimberFlagged);
}

/** The test itself, for a caller that has already run routeKw over withoutRoadTags(…) and must not scan twice
 *  (SafetyMatrix, whose own scan also drives the confirmed chips).
 *  @param {{official?: boolean, count: number, reports?: {date?: string | null}[]}} h  one of routeKw's hazards */
export function isClimberFlagged(h) {
  return !h.official && (h.count >= 2 || (h.reports || []).some((rp) => isRecent(rp.date)));
}
