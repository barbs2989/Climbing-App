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

/** The hazards climbers reported RECENTLY (newest report inside RECENT_DAYS): what the Overview banner and the
 *  Safety line announce. ANNOUNCE EVERY RECENT REPORT (owner, 2026-12-09): whether or not the route lists the hazard — a fresh report of a listed hazard says it
 *  is current — and whatever the "Gone now" votes say. Nothing read from free text decides what is announced.
 *  @param {{id?: string, hazards?: string[] | string | null}} route
 *  @param {{date?: string | null, condTags?: string[] | null}[] | null | undefined} activity  every report on the route
 *  @returns {{label: string, count: number, lastDate?: string | null, reports?: {date?: string | null}[]}[]} */
export function climberFlaggedHazards(route, activity) {
  const kw = routeKw(Object.assign({}, route, { activity: withoutRoadTags(activity) }));
  return kw.hazards.filter(isClimberFlagged);
}

/** A ROW of the Conditions tab's HAZARDS list (ConsensusPanel's hazRows, before its `extra` rows): two reports,
 *  or the newest inside RECENT_DAYS. Every hazard isClimberFlagged announces is one of these rows (a recent one),
 *  so the jump always has a row to land on; check:climber-hazards holds both to it.
 *  @param {{count: number, lastDate?: string | null}} h  one of routeKw's hazards */
export function isReportsHazardRow(h) {
  return h.count >= 2 || (!!h.lastDate && isRecent(h.lastDate));
}

/** Announced: reported recently. Not "official", not votes, not age of older reports — only the newest report's date.
 *  @param {{count: number, lastDate?: string | null}} h  one of routeKw's hazards */
export function isClimberFlagged(h) {
  return !!h.lastDate && isRecent(h.lastDate) && isReportsHazardRow(h);
}
