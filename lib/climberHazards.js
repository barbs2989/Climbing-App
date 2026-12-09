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
import { routeKw, hazardCategory, hazardCleared } from "./routeKw.js";

/** The reports with their road tags taken off (a report that carries none is returned as it is).
 *  @template {{condTags?: string[] | null, date?: string | null}} T
 *  @param {T[] | null | undefined} acts
 *  @returns {T[]} */
export function withoutRoadTags(acts) {
  return (acts || []).map((a) => (a && (a.condTags || []).some(isRoadTag)) ? Object.assign({}, a, { condTags: /** @type {string[]} */ (a.condTags).filter((t) => !isRoadTag(t)) }) : a);
}

/** @typedef {Record<string, {still?: number, gone?: number, lastGoneAt?: string | null} | null | undefined> | null | undefined} HazardVotes
 *  Still-there / gone-now tallies, keyed `routeId|category` (table hazard_votes, castHazardVote); lastGoneAt is when the
 *  latest "Gone now" vote was cast. */

/** The hazards climbers reported that the route's hazards do not already state: two reports, or one recent,
 *  and not voted gone.
 *  @param {{id?: string, hazards?: string[] | null}} route
 *  @param {{date?: string | null, condTags?: string[] | null}[] | null | undefined} activity  every report on the route
 *  @param {HazardVotes} [votes]
 *  @returns {{label: string, count: number, reports?: {date?: string | null}[]}[]} */
export function climberFlaggedHazards(route, activity, votes) {
  const kw = routeKw(Object.assign({}, route, { activity: withoutRoadTags(activity) }));
  return kw.hazards.filter((h) => isClimberFlagged(h, { routeId: route.id, votes }));
}

/** The test itself, for a caller that has already run routeKw over withoutRoadTags(…) and must not scan twice
 *  (SafetyMatrix, whose own scan also drives the confirmed chips).
 *  VOTED GONE IS NOT FLAGGED (owner, 2026-12-02): once climbers vote a hazard gone (hazardCleared: at least
 *  HAZARD_CLEAR_MIN_VOTES "Gone now", more than "Still there"), the Overview banner and the Safety line stop
 *  announcing it. Reports' HAZARDS still lists it with its tally, unmarked as fresh, the rule that list already
 *  had. It comes back when "Still there" votes reach as many as "Gone now" (a tie is enough), or when a climber
 *  reports it AFTER the latest "Gone now" vote (h.lastDate against the vote's lastGoneAt).
 *  The second argument is ONE object, so passing this function bare to .filter (which hands it an index and the
 *  array) is a type error rather than a call that silently ignores every vote (code review of #4204).
 *  @param {{label: string, official?: boolean, count: number, lastDate?: string | null, reports?: {date?: string | null}[]}} h  one of routeKw's hazards
 *  @param {{routeId?: string, votes?: HazardVotes}} opts */
export function isClimberFlagged(h, opts) {
  if (h.official || !(h.count >= 2 || (h.reports || []).some((rp) => isRecent(rp.date)))) return false;
  const { routeId, votes } = opts;
  return !(votes && routeId && hazardCleared(votes[routeId + "|" + (hazardCategory(h.label) || h.label)], h.lastDate));
}
