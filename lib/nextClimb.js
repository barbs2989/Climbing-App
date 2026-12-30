// lib/nextClimb.js — Your next climb, the card on Home: which plan it shows, or why it shows none.
//
// A CREW ALWAYS WINS. The crew whose day comes first: the settled day, else the soonest proposed day still ahead. A
// crew with no day yet comes last, and one whose days have all passed is not next. A crew you only ASKED to join is a
// request, not a plan.
//
// WITH NO CREW, the soonest target day ahead on one of your objectives, unless you already have a crew for that climb
// or a session at that crag: Start a crew would have nothing to start.
//
// "NO CLIMB PLANNED" IS SAID ONLY WHEN IT IS KNOWN. A read still out is `loading`, one that failed is `unavailable`.
// The finished list and the climbs' own rows matter only when a target day is waiting on them, and the target days
// only when there is an objective left to climb for a day to belong to, so a climber with no day set, or with no
// objective at all, still gets Start a crew.
//
// Pure: values in, a NextClimb out (src/components/NextClimbCard.tsx). Moved out of App (ClimbMatch.jsx) on
// 2026-12-26 (MOVED in scripts/lib/guard-sources.mjs).
import { agreedDate, catOf, CRAG_CATS, crewHasCompany } from "../ClimbMatchCore.jsx";

const compare = function (a, b) { return a < b ? -1 : a > b ? 1 : 0; };

/** A crew's day, whether it is locked in, and whether every day it had has passed. @param {any} crew @param {string} today */
function crewPlan(crew, today) {
  const days = crew.dates && crew.dates.length ? crew.dates : crew.date ? [crew.date] : [];
  const settled = agreedDate(crew) || (crew.date && crew.dateForced ? crew.date : null); // the organizer may lock a day before everyone confirms
  const settledAhead = !!settled && settled >= today;
  const when = settledAhead ? settled : days.filter(function (d) { return d >= today; }).sort()[0] || null;
  return { crew, when, set: settledAhead && !!(crewHasCompany(crew) || crew.dateForced), over: !!days.length && !when };
}

/** Your objectives with a target day ahead that no crew of yours covers, soonest first. `route` is null while its row is
 * not here. @param {any} o @returns {{ route: any, day: string }[]} */
function targetDays(o) {
  const crewFor = function (id) { return o.crews.some(function (c) { return c.routeId === id; }); };
  const sessionAt = function (route) {
    return CRAG_CATS.includes(catOf(route)) && !!route.mountainId && o.crews.some(function (c) { return c.areaId && c.areaId === route.mountainId; });
  };
  return o.objectiveIds
    .filter(function (id) { return o.targetDayOf[id] && o.targetDayOf[id] >= o.today && !crewFor(id); })
    .map(function (id) { return { route: o.routeById(id) || null, day: o.targetDayOf[id] }; })
    .filter(function (t) { return !(t.route && sessionAt(t.route)); })
    .sort(function (a, b) { return compare(a.day, b.day); });
}

/**
 * @param {{
 *   today: string, crews: any[], placeOf: (crew: any) => any, routeById: (id: any) => any,
 *   objectiveIds: any[], targetDayOf: Record<string, string>,
 *   crewsFailed: boolean, crewsLoading: boolean, objectivesFailed: boolean, objectivesLoading: boolean,
 *   daysFailed: boolean, daysLoading: boolean, daysSyncing: boolean, doneFailed: boolean, doneLoading: boolean, doneKnown: boolean,
 *   rowsFailed: boolean, rowsFirstLoad: boolean, rowsLoading: boolean,
 * }} o
 *   crews: your crews not yet past, those you asked to join included.
 *   objectiveIds: your objectives, less the ones you have climbed. targetDayOf: the day you set, by climb.
 *   days…: the read of those days (`daysSyncing`: this device's own are still being sent). done…: the read of which
 *   objectives you have climbed. rows…: the read of the climbs themselves (`rowsFirstLoad`: it has never answered).
 * @returns {import("../src/components/NextClimbCard.tsx").NextClimb}
 */
export default function nextClimb(o) {
  if (o.crewsFailed) return { state: "unavailable" };
  if (o.crewsLoading) return { state: "loading" };

  const yours = o.crews.filter(function (c) { return c._myStatus !== "pending"; });
  const next = yours.map(function (c) { return crewPlan(c, o.today); })
    .filter(function (p) { return !p.over; })
    .sort(function (a, b) { return compare(a.when || "9999", b.when || "9999"); })[0];
  if (next) {
    const place = o.placeOf(next.crew);
    const name = place && place.kind !== "missing" && place.name ? place.name : "Your crew";
    /* `more` counts what Crews › Mine lists, so "All 3 crews" opens three */
    return { state: "some", crewId: next.crew.id, name, when: next.when, set: next.set, more: o.crews.length - 1 };
  }

  if (o.objectivesLoading || o.rowsFirstLoad || o.doneLoading || o.daysSyncing) return { state: "loading" };
  const asked = o.crews.length - yours.length;
  const ahead = targetDays(o);
  /* a climb is named only once the finished list has answered: one you have climbed is not your next */
  const target = o.doneKnown ? ahead.find(function (t) { return t.route; }) : null;
  if (target) return { state: "target", routeId: target.route.id, name: target.route.name || "Your objective", when: target.day, asked };

  const waitingOnRows = ahead.length > 0;
  /* a target day belongs to an objective: with none left to climb, the read of the days cannot change the answer */
  const waitingOnDays = o.objectiveIds.length > 0;
  if (o.objectivesFailed || (waitingOnDays && o.daysFailed) || (waitingOnRows && (o.doneFailed || o.rowsFailed))) return { state: "unavailable", what: "objectives" };
  if ((waitingOnDays && o.daysLoading) || (waitingOnRows && o.rowsLoading)) return { state: "loading" };
  return { state: "none", asked };
}
