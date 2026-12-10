/* HAZARDS CLIMBERS REPORTED: ONE rule, read by the Overview banner (RouteDetail's rkFlagged), the Overview card's
   recent-hazards line, the Safety tab's one-line link (SafetyMatrix) and the Conditions tab's HAZARDS list
   (ConsensusPanel), which is where they are listed and voted on.
   What is ANNOUNCED (owner, 2026-12-09): every hazard climbers reported RECENTLY — listed in the route info or not,
   whatever the "Gone now" votes say. The route's own text decides nothing announced. All readers scan the same
   reports (condActivity, road tags off), so every announced hazard is a row of the HAZARDS list. */
import { isRoadTag, isRecent, isHazardTag } from "../ClimbMatchCore.jsx";
import { routeKw, hazardCategory } from "./routeKw.js";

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
  const acts = withoutRoadTags(activity);
  const kw = routeKw(Object.assign({}, route, { activity: acts }));
  /* ...and the recent hazard TAGS no category covers ("Snow/ice on route", "Flash flood"): the HAZARDS list gives them a
     "reported recently" row of their own, so they are announced too (audit of #4344: they had a red row and no banner). */
  return flaggedFrom(kw, acts);
}

/** The announced list from a scan already made (SafetyMatrix scans once for its chips too, and must not scan twice).
 *  @param {{hazards: {label: string, official?: boolean, count: number, lastDate?: string | null, reports?: {date?: string | null, user?: string | null, author?: string | null, rid?: string | number | null, anon?: boolean}[]}[]}} kw  routeKw over withoutRoadTags(reports)
 *  @param {{date?: string | null, condTags?: string[] | null, user?: string | null, avatar?: string | null, _authorId?: string | null, _reporterKey?: string | null, _dbId?: string | number | null, _anon?: boolean}[]} acts  the same reports */
export function flaggedFrom(kw, acts) {
  return kw.hazards.filter(isClimberFlagged).concat(Object.values(uncategorisedRecentHazards(acts)));
}

/** Recent hazard tags that belong to no routeKw category, one row per tag (ConsensusPanel's `extra` rows, built HERE so
 *  the list and the announcements are the same rule).
 *  @param {{date?: string | null, condTags?: string[] | null, user?: string | null, avatar?: string | null, _authorId?: string | null, _reporterKey?: string | null, _dbId?: string | number | null, _anon?: boolean}[] | null | undefined} activity
 *  @returns {Record<string, {label: string, count: number, reports: {user?: string | null, avatar?: string | null, date?: string | null, author?: string | null, rid?: string | number | null, anon?: boolean}[], lastDate: string | null}>} */
export function uncategorisedRecentHazards(activity) {
  /** @type {Record<string, {label: string, count: number, reports: {user?: string | null, avatar?: string | null, date?: string | null, author?: string | null, rid?: string | number | null, anon?: boolean}[], lastDate: string | null}>} */
  const extra = {};
  (activity || []).forEach((a) => {
    if (!a || !a.date || !isRecent(a.date)) return;
    (a.condTags || []).forEach((t) => {
      /* a typed tag that DENIES a hazard ("No flash flood risk") is not a report of one (review of #4344) */
      if (!isHazardTag(t) || hazardCategory(t) || /\b(no|not|none|never|without|zero)\b/i.test(t)) return;
      const e = extra[t] = extra[t] || { label: t, count: 0, reports: [], lastDate: null };
      e.count++;
      if (!e.lastDate || String(a.date) > e.lastDate) e.lastDate = String(a.date);
      e.reports.push({ user: a.user, avatar: a.avatar, date: a.date, author: a._authorId || a._reporterKey || null, rid: a._dbId || null, anon: !!a._anon });
    });
  });
  return extra;
}

/** How many of this hazard's reports are RECENT: the banner says "recently", so its count is the recent one.
 *  @param {{reports?: {date?: string | null}[]}} h */
export function recentReportCount(h) {
  return (h.reports || []).filter((r) => isRecent(r.date)).length;
}

/** How many different climbers filed the recent reports behind these hazards: "A climber" or "Climbers".
 *  @param {{reports?: {date?: string | null, user?: string | null, author?: string | null, rid?: string | number | null, anon?: boolean}[]}[]} list */
export function recentReporterCount(list) {
  /* WHO filed each recent report (reviews of #4344): the author, or a private report's reporter key (private rows have no
     author); else a real name; else the REPORT itself, so one hidden report naming two hazards is one climber, not two.
     A hidden name is the exact placeholder or the row's _anon flag, not any name starting "A climber". */
  const PLACEHOLDER = new Set(["A climber", "A climber (private report)"]);
  let anon = 0;
  return new Set(list.flatMap((h) => (h.reports || []).filter((r) => isRecent(r.date)).map((r) => r.author || (r.user && !r.anon && !PLACEHOLDER.has(r.user) ? "name:" + r.user : r.rid ? "report:" + r.rid : "anon:" + anon++)))).size;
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
  /* isReportsHazardRow is implied by the recency test; kept as a cross-check that an announced hazard is a row */
  return !!h.lastDate && isRecent(h.lastDate) && isReportsHazardRow(h);
}
