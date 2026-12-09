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

/** The votes on one hazard, keyed by its CATEGORY first (votes are cast on the category), then by the raw label (an
 *  older row). ONE lookup for every reader: the Overview card tried the raw label first and the Conditions list the
 *  category, so a legacy raw-label row could clear a hazard on one and not the other (audit of #4275).
 *  @param {HazardVotes} votes
 *  @param {string | undefined} routeId
 *  @param {string} label */
export function hazardVoteFor(votes, routeId, label) {
  if (!votes || !routeId || !label) return null;
  const cat = hazardCategory(label);
  return (cat && votes[routeId + "|" + cat]) || votes[routeId + "|" + label] || null;
}

/** The newest report of one of routeKw's hazards, as hazardCleared reads it.
 *  @param {{lastDate?: string | null, lastPostedAt?: string | null}} h */
export function newestReportOf(h) {
  return { date: h.lastDate || null, postedAt: h.lastPostedAt || null };
}

/** The reports with their road tags taken off (a report that carries none is returned as it is).
 *  @template {{condTags?: string[] | null, date?: string | null}} T
 *  @param {T[] | null | undefined} acts
 *  @returns {T[]} */
export function withoutRoadTags(acts) {
  return (acts || []).map((a) => (a && (a.condTags || []).some(isRoadTag)) ? Object.assign({}, a, { condTags: /** @type {string[]} */ (a.condTags).filter((t) => !isRoadTag(t)) }) : a);
}

/** @typedef {Record<string, {still?: number, gone?: number, mine?: string | null, votes?: {vote: string, at: string | null, me?: boolean}[]} | null | undefined> | null | undefined} HazardVotes
 *  Still-there / gone-now votes, keyed `routeId|category` (table hazard_votes, castHazardVote): the tallies, and every
 *  vote with when it was cast (hazardCleared counts only those cast after the newest report). */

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

/** A ROW of the Conditions tab's HAZARDS list (ConsensusPanel's hazRows, before its `extra` rows): two reports,
 *  or the newest inside RECENT_DAYS, official or not, voted gone or not. isClimberFlagged starts from THIS test, so
 *  every hazard the Overview banner and the Safety line count is one of these rows and the jump always has a row
 *  to land on; check:climber-hazards holds both to it.
 *  @param {{count: number, lastDate?: string | null}} h  one of routeKw's hazards */
export function isReportsHazardRow(h) {
  return h.count >= 2 || (!!h.lastDate && isRecent(h.lastDate));
}

/** The test itself, for a caller that has already run routeKw over withoutRoadTags(…) and must not scan twice
 *  (SafetyMatrix, whose own scan also drives the confirmed chips).
 *  VOTED GONE IS NOT FLAGGED (owner, 2026-12-02): once climbers vote a hazard gone (hazardCleared: at least
 *  HAZARD_CLEAR_MIN_VOTES "Gone now", more than "Still there"), the Overview banner and the Safety line stop
 *  announcing it. Reports' HAZARDS still lists it with its tally, unmarked as fresh, the rule that list already
 *  had. It comes back when "Still there" votes reach as many as "Gone now" (a tie is enough), or when a climber
 *  reports it again: only votes cast AFTER the newest report count toward clearing it (hazardCleared).
 *  The second argument is ONE object, so passing this function bare to .filter (which hands it an index and the
 *  array) is a type error rather than a call that silently ignores every vote (code review of #4204).
 *  @param {{label: string, official?: boolean, count: number, lastDate?: string | null, lastPostedAt?: string | null, reports?: {date?: string | null}[]}} h  one of routeKw's hazards
 *  @param {{routeId?: string, votes?: HazardVotes}} opts */
export function isClimberFlagged(h, opts) {
  if (h.official || !isReportsHazardRow(h)) return false;
  const { routeId, votes } = opts;
  return !hazardCleared(hazardVoteFor(votes, routeId, h.label), newestReportOf(h));
}
