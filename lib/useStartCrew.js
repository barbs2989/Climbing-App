// lib/useStartCrew.js — starting a crew: for a climb, or for a day at an area, with the climbers you picked invited.
//
// The crew is on screen at once, first in the list. Signed in, three things are then written in order: the crew, the
// invites, and that you can make the day you picked. If the crew itself is refused the card comes off again; if an
// invite or the day is, the crew stays and the message says which part did not go.
//
// Handlers only, no state: the crews live in App. Moved out of App (ClimbMatch.jsx) on 2026-12-26. The guards still
// read it as App's text (MOVED in scripts/lib/guard-sources.mjs): exactly one `export default function`, every import
// on one line.
import { ackCrewDay, addCrewMember as dbAddCrewMember, createCrew } from "./db";
import { refusalText } from "./save.js";
import { crewMax } from "../ClimbMatchCore.jsx";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   routeById: (id: any) => any,
 *   setCrews: (fn: (crews: any[]) => any[]) => void,
 *   isRealUser: (id: unknown) => boolean,
 *   maybeAskPush: () => void,
 *   showCrew: (crewId: string) => void,
 *   showToast: (text: string) => void,
 *   save: (o: { send: () => Promise<any>, couldnt: string, done?: (result: any) => unknown, undo?: () => void, say?: (e: any) => string }) => unknown,
 * }} o  isRealUser: only a real account can receive an invite. showCrew: brings the new crew's card into view.
 */
export default function useStartCrew(o) {
  const { uid, routeById, setCrews, isRealUser, maybeAskPush, showCrew, showToast, save } = o;

  /**
   * @param {any} where  a climb's id, or a place `{ kind: "area", id, disc }`: a session at a crag (0302)
   * @param {any[]} [partners]  climbers to invite
   * @param {{ note?: string, date?: string, cap?: number, private?: boolean, openNote?: string, floatPlan?: any, meetTime?: string, meetPlace?: string }} [options]
   */
  const formCrew = function (where, partners, options) {
    maybeAskPush();
    const invited = partners || [], opts = options || {};
    const place = where && typeof where === "object" ? where : { kind: "route", id: where };
    const isArea = place.kind === "area";
    const routeId = isArea ? null : place.id;
    const areaId = isArea ? place.id : null;
    const discipline = isArea ? place.disc || "sport" : null;
    const route = isArea ? null : routeById(routeId);
    /* The size fits everyone you picked: a crew saved already over its own cap is refused by every later accept and
       invite. */
    const usualSize = isArea ? crewMax({ discipline: discipline }) : route ? crewMax(route) : 4;
    const cap = Math.max(1 + invited.length, opts.cap || usualSize);
    /* only a crew others can find has a line for them to read */
    const openNote = !opts.private && opts.openNote || "";
    const dates = opts.date ? [opts.date] : [];
    const cid = "crew_" + (isArea ? "a_" + areaId : routeId) + "_" + Date.now();
    const changeCrew = function (match, change) {
      setCrews(function (cs) { return cs.map(function (cr) { return match(cr) ? Object.assign({}, cr, change(cr)) : cr; }); });
    };

    const crew = {
      id: cid,
      routeId: routeId,
      areaId: areaId,
      discipline: discipline,
      members: invited.map(function (c) { return { climberId: c.id, status: "invited", note: opts.note || "" }; }),
      acks: [],
      /* the day you start with is the crew's first proposed day, and one you can make: you just picked it */
      dates: dates,
      dayAcks: opts.date ? { [opts.date]: [0] } : {},
      dateAcks: [],
      cap: cap,
      date: opts.date || null,
      floatPlan: opts.floatPlan || null,
      private: !!opts.private,
      openNote: openNote,
    };
    setCrews(function (p) { return [crew].concat(p); });

    /* Only a real account can receive an invite; an example climber stays a chip on this device. */
    const reachable = invited.filter(function (c) { return isRealUser(c.id); });
    if (uid) {
      showToast(reachable.length === 1 ? "Crew formed — invite sent" : reachable.length ? "Crew formed — " + reachable.length + " invites sent" : invited.length ? "Crew saved" : "Crew created — invite your partners");
    } else {
      showToast(invited.length ? "Crew saved on this device — sign in to send invites" : "Crew saved on this device — sign in to keep it");
    }
    showCrew(cid);
    if (!uid) return;

    const sendInvites = function (rowId, isThisCrew) {
      save({
        /* A climber can refuse crew invites (0687): each one is sent on its own, so one refusal leaves the others
           standing. The refused climbers leave the crew, and the first reason is the one told. */
        send: async () => {
          const results = await Promise.allSettled(reachable.map(function (c) { return dbAddCrewMember(rowId, c.id, "invited", opts.note || undefined); }));
          const refused = reachable.filter(function (_, i) { return results[i].status === "rejected"; }).map(function (c) { return c.id; });
          if (!refused.length) return;
          changeCrew(isThisCrew, function (cr) { return { members: cr.members.filter(function (m) { return !(m.status === "invited" && refused.indexOf(m.climberId) >= 0); }) }; });
          throw results.find(function (r) { return r.status === "rejected"; }).reason;
        },
        couldnt: "send every invite",
        say: e => {
          const why = refusalText(e);
          return "Crew saved, but not every invite was sent" + (why ? ". " + why : " — add them again from the crew card.");
        },
      });
    };
    const confirmDay = function (rowId, isThisCrew) {
      save({
        send: () => ackCrewDay(rowId, uid, opts.date),
        couldnt: "save that you can make that day",
        say: () => "Crew saved, but not that you can make the day — tap I can make it on the crew card.",
        undo: () => changeCrew(isThisCrew, function (cr) {
          const acks = cr.dayAcks || {};
          return { dayAcks: Object.assign({}, acks, { [opts.date]: (acks[opts.date] || []).filter(function (x) { return x !== 0; }) }) };
        }),
      });
    };
    save({
      /* the organizer's own confirmed row is written by the database with the crew (0408) */
      send: () => createCrew({ routeId: routeId || null, areaId: areaId, discipline: discipline, createdBy: uid, dates: dates, meetTime: opts.meetTime || null, meetPlace: opts.meetPlace || null, floatPlan: opts.floatPlan || null, cap: cap, isPrivate: !!opts.private, openNote: openNote || null }),
      couldnt: "save your crew",
      undo: () => setCrews(function (cs) { return cs.filter(function (cr) { return cr.id !== cid; }); }),
      done: row => {
        if (!row) return;
        /* a refetch may already have replaced the card with the stored one */
        const isThisCrew = function (cr) { return cr.id === cid || cr._dbId === row.id; };
        if (reachable.length) sendInvites(row.id, isThisCrew);
        if (opts.date) confirmDay(row.id, isThisCrew);
        changeCrew(function (cr) { return cr.id === cid; }, function () { return { _dbId: row.id, _mine: true }; });
      },
    });
  };

  return { formCrew };
}
