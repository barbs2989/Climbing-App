// THE CALENDAR'S AGENDA, ONE DERIVATION (owner grilling 2026-12-02). The Calendar is a read-only answer
// to "what am I doing, and when": every entry opens the place it is managed. The timeline, the month
// grid (website and phone) and the header's calendar badge all read this, so they cannot disagree.
//
// Five kinds, from today on (a past day belongs to the Logbook):
//   crew       a crew you are on whose day is SETTLED: everyone confirmed acked it (agreedDate) or the
//              organiser locked it (c.date + c.dateForced). Firm.
//   tentative  a crew you are on with proposed days still ahead and none settled. Listed ONCE, under its
//              earliest proposed day, with the others as `also`; on the grid every proposed day is marked.
//   target     an objective's Target day (objDates). A plan of one, so never firm.
//   event      a group event you said you are going to. Firm.
//   other      a group event you are not going to: not your plan, so it sits apart, at the bottom.
//
// Before this, the Calendar took upcomingClimbs, which also carries a crew WAITING ON YOU to pick a day,
// and drew every row with a green "Ready" pill; the badge counted those too.
import { agreedDate, dayWaitingOnMe, daysUntil, crewInCrew } from "../ClimbMatchCore.jsx";

const ahead = (d) => { const n = daysUntil(d); return n != null && n >= 0; };

/**
 * `crews` must already be the ACTIVE crews (App's activeCrews, archived ones filtered against the
 * crew's own logs); this does not judge archiving a second time against a different log set.
 * `objectiveIds` is the climber's saved objectives: a target day only counts while its climb is still
 * one (review 2026-12-09: un-saving a climb left its day on the Calendar, since nothing clears objDates).
 * @param {{crews?: any[], placeOf?: (c: any) => any, events?: any[], objDates?: Record<string, any>, objectiveIds?: string[] | null, routeById?: (id: string) => any}} p
 */
export function calendarAgenda(p) {
  const crews = p.crews || [], events = p.events || [], objDates = p.objDates || {};
  const placeOf = p.placeOf || (() => null), routeById = p.routeById || (() => null);
  const saved = p.objectiveIds ? new Set(p.objectiveIds) : null;
  const items = [];
  crews.forEach((c) => {
    if (!c) return;
    // only a crew you are ON: an invite you have not answered, or your own pending request, is not your plan
    if (c._myStatus && c._myStatus !== "confirmed") return;
    const pl = placeOf(c);
    const route = pl && pl.kind !== "missing" ? pl : null;
    if (!route) return;
    const roster = crewInCrew(c);
    const confirmedN = roster.filter((m) => m.status === "confirmed").length + (roster.some((m) => m.climberId === 0) ? 0 : 1);
    const rosterN = roster.length + (roster.some((m) => m.climberId === 0) ? 0 : 1);
    const locked = !!(c.date && c.dateForced);
    const firm = agreedDate(c) || (locked ? c.date : null);
    if (firm) {
      if (ahead(firm)) items.push({ key: "c" + c.id, kind: "crew", firm: true, date: firm, crew: c, route, locked: locked && firm === c.date, confirmedN, rosterN });
      return;
    }
    const ds = ((c.dates && c.dates.length) ? c.dates : (c.date ? [c.date] : [])).filter(ahead).slice().sort();
    if (!ds.length) return;
    // A crew WAITING ON YOU is filed under the day that waits on you (every other member can make
    // it), not its earliest proposal: that is the day to answer, and the rail dates it the same way.
    const mine = dayWaitingOnMe(c);
    // Only a day still AHEAD waits on you: dayWaitingOnMe can name a passed day everyone else acked,
    // and that crew is not waiting on you for any day it still proposes (second review 2026-12-09).
    const waiting = !!mine && ds.indexOf(mine) >= 0;
    const lead = waiting ? mine : ds[0];
    items.push({ key: "t" + c.id, kind: "tentative", firm: false, date: lead, also: ds.filter((d) => d !== lead), crew: c, route, waitingOnMe: waiting, confirmedN, rosterN });
  });
  Object.keys(objDates).forEach((rid) => {
    if (saved && !saved.has(rid)) return;
    const raw = objDates[rid]; const d = String((Array.isArray(raw) ? raw[0] : raw) || "").slice(0, 10);
    if (!d || !ahead(d)) return;
    const route = routeById(rid);
    if (!route) return;
    items.push({ key: "o" + rid, kind: "target", firm: false, date: d, route });
  });
  events.forEach((e) => {
    if (!e || !e.date || !ahead(e.date)) return;
    const going = (e.going || []).indexOf(0) >= 0;
    items.push({ key: "e" + e.groupId + "_" + e.id, kind: going ? "event" : "other", firm: going, date: e.date, event: e });
  });
  const order = { crew: 0, event: 1, tentative: 2, target: 3, other: 4 };
  items.sort((a, b) => a.date.localeCompare(b.date) || order[a.kind] - order[b.kind]);
  return items;
}

// The website rail's "Coming up" rows, from the SAME agenda (review 2026-12-09: it read the older
// upcomingClimbs, so it left out a crew the organiser locked and dated a waiting crew differently):
// settled crew days, and a forming crew only when it waits on you ("Can you make it?").
export function railUpcoming(items) {
  return (items || []).filter((x) => x.kind === "crew" || (x.kind === "tentative" && x.waitingOnMe)).map((x) => ({ crew: x.crew, route: x.route, date: x.date, waiting: x.kind === "tentative" }));
}

// Every day an item marks on the month grid: a tentative crew marks each proposed day, the rest their own.
export function gridDaysOf(item) { return item.kind === "tentative" ? [item.date].concat(item.also || []) : [item.date]; }

// The header's calendar badge: FIRM plans in the next 3 days (a settled crew day, an event you are going to).
export function calendarBadgeCount(items) { return (items || []).filter((x) => x.firm && daysUntil(x.date) <= 3).length; }
