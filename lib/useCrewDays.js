// lib/useCrewDays.js — how a crew settles on a day: every handler behind the days on a crew card.
//
// THE DATA, on each crew:
//   dates          the days on the table ("2026-07-04", ...)
//   dateProposers  day -> who put it forward
//   dayAcks        day -> who said they can make it
//   dayRanks       day -> { who: their place for that day }   1 = first choice, 2 = backup, 3 = second backup...
//   date           the day the crew is going, once settled; dateForced: the organizer locked it before everyone
//                  confirmed; dateAuto: the database settled it because everyone could make it
// "Who" is a climber id, and YOU are always 0.
//
// EVERY HANDLER HAS THE SAME SHAPE: change the crew on screen at once, then, for a crew that is stored (it has a
// `_dbId`) and a signed-in climber, send the change; if the database refuses it, put the crew back as it was and
// say so (`save`). A crew that is not stored keeps the change in this tab only.
// Day-acks are what drive a crew to Ready (datesAgreed in ClimbMatchCore.jsx), so a silently dropped one means the
// crew never reaches Ready and nobody can see why.
//
// This file holds no state: the crews live in App, which hands in the list and its setter. Moved out of App
// (ClimbMatch.jsx) on 2026-12-26; the code is the same. The guards still read it as App's text (MOVED in
// scripts/lib/guard-sources.mjs), which is why this file has exactly one `export default function` and every import
// on one line.
import { ackCrewDay, unackCrewDay, rankCrewDay, proposeCrewDay, unproposeCrewDay } from "./db";
import { dayRankPos, dayRankLabel } from "../ClimbMatchCore.jsx";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   crews: any[],
 *   setCrews: (fn: (crews: any[]) => any[]) => void,
 *   updateCrew: (crewId: any, patch: Record<string, unknown>) => unknown,
 *   maybeAskPush: () => void,
 *   showToast: (text: string, ms?: number) => void,
 *   save: (o: { send: () => Promise<unknown>, couldnt: string, done?: () => unknown, undo?: () => void }) => Promise<unknown>,
 * }} o  updateCrew: App's one writer for a crew's shared fields (the settled day goes through it, so it survives a
 *       refresh and the rest of the crew sees it). maybeAskPush: offers phone notifications after a day is proposed.
 */
export default function useCrewDays(o) {
  const { uid, crews, setCrews, updateCrew, maybeAskPush, showToast, save } = o;

  /* MY PLACE FOR A DAY I JUST SAID I CAN MAKE (0483): the end of my order, as the database's insert trigger files
     it -- or none while I still hold days I never ordered, which stay unordered until I order them myself.
     `da`/`dr` are the crew's dayAcks/dayRanks. */
  const myNextDayRank = (da, dr, day) => {
    const rs = Object.keys(da || {}).filter(k => (da[k] || []).includes(0) && k !== day).map(k => ((dr || {})[k] || {})[0]);
    return rs.every(r => r > 0) ? rs.reduce((m, r) => Math.max(m, r), 0) + 1 : null;
  };

  /* "I CAN MAKE IT" on one day, or taking that back (the same tap). */
  const meAgreeDates = (cid, day) => {
    const _cc = crews.find(c => c.id === cid);
    const _wasIn = !!(_cc && (_cc.dayAcks || {})[day] && (_cc.dayAcks[day] || []).includes(0));
    setCrews(cs => cs.map(c => {
      if (c.id !== cid) return c;
      const da = Object.assign({}, c.dayAcks || {});
      const a = da[day] || [];
      da[day] = a.includes(0) ? a.filter(x => x !== 0) : [...a, 0];
      /* A new "I can make it" takes my next place (myNextDayRank); taking the day back drops its place. */
      const dr = Object.assign({}, c.dayRanks || {});
      const mine = Object.assign({}, dr[day] || {});
      if (a.includes(0)) delete mine[0];
      else { const nr = myNextDayRank(da, dr, day); if (nr) mine[0] = nr; }
      dr[day] = mine;
      return { ...c, dayAcks: da, dayRanks: dr };
    }));
    /* Put the pick back and say so if the write fails, rather than leaving a tick that only exists on this device. */
    if (uid && _cc && _cc._dbId) save({
      send: () => _wasIn ? unackCrewDay(_cc._dbId, uid, day) : ackCrewDay(_cc._dbId, uid, day),
      couldnt: "save that day to your crew",
      undo: () => setCrews(cs => cs.map(c => {
        if (c.id !== cid) return c;
        const da = Object.assign({}, c.dayAcks || {});
        const a = da[day] || [];
        da[day] = _wasIn ? (a.includes(0) ? a : [...a, 0]) : a.filter(x => x !== 0);
        return { ...c, dayAcks: da };
      })),
    });
  };

  /* PUT ONE DAY AT A PLACE IN MY ORDER (0483, owner 2026-11-19: "3rd, 4th, 5th, etc back up days"). `rank` is the
     place asked for: 1 = first choice, 2 = backup, 3 = second backup… My other days keep their order and are
     renumbered around it, here and in crew_rank_day, which also says I can make the day when I had not. A refused
     write puts the crew back as it was. */
  const meRankDate = (cid, day, rank) => {
    const _cc = crews.find(c => c.id === cid);
    if (!_cc || !(rank > 0)) return;
    const pos = dayRankPos(_cc);
    const da0 = _cc.dayAcks || {};
    /* my other days, in my current order (an unordered day sorts last, then by date) */
    const mine = Object.keys(da0).filter(k => (da0[k] || []).includes(0) && k !== day).sort((x, y) => (((pos[x] || {})[0]) || 99) - (((pos[y] || {})[0]) || 99) || (x < y ? -1 : 1));
    const at = Math.min(rank, mine.length + 1);
    mine.splice(at - 1, 0, day);
    const prev = { dayAcks: _cc.dayAcks, dayRanks: _cc.dayRanks };
    setCrews(cs => cs.map(c => {
      if (c.id !== cid) return c;
      const da = Object.assign({}, c.dayAcks || {});
      if (!(da[day] || []).includes(0)) da[day] = [...(da[day] || []), 0];
      const dr = Object.assign({}, c.dayRanks || {});
      mine.forEach((k, i) => { dr[k] = Object.assign({}, dr[k] || {}, { 0: i + 1 }); });
      return { ...c, dayAcks: da, dayRanks: dr };
    }));
    /* The toast waits for the write on a saved crew; a crew that is not stored keeps the order for this visit
       only, and says so. */
    const _said = "Marked as your " + (at === 1 ? "1st choice" : dayRankLabel(at).toLowerCase());
    if (!(uid && _cc._dbId)) { showToast(_said + " — on this device until you reload"); return; }
    save({
      send: () => rankCrewDay(_cc._dbId, day, at),
      couldnt: "save your order of the days",
      undo: () => setCrews(cs => cs.map(c => c.id === cid ? { ...c, dayAcks: prev.dayAcks, dayRanks: prev.dayRanks } : c)),
    });
  };

  /* THE DAY THE CREW IS GOING. It goes through updateCrew like every other shared field (0075 added
     crews.agreed_date / date_forced); updateCrew puts it back and says so if the database refuses a member. */
  const crewSetDate = (cid, d) => { updateCrew(cid, { date: d, dateAuto: false }); };

  /* ANY MEMBER PUTS A DAY FORWARD (0448, owner 2026-11-14). A stored crew goes through the crew_propose_day /
     crew_unpropose_day definers (members cannot UPDATE crews). Proposing also says you can make it. */
  const crewProposeDay = (cid, d) => {
    const _c = crews.find(c => c.id === cid);
    if (!_c || !d) return;
    maybeAskPush();
    const ds = (_c.dates && _c.dates.length) ? _c.dates : (_c.date ? [_c.date] : []);
    if (ds.includes(d)) return;
    const da = Object.assign({}, _c.dayAcks || {});
    da[d] = [...new Set([...(da[d] || []), 0])];
    const dp = Object.assign({}, _c.dateProposers || {});
    dp[d] = 0;
    /* Proposing a day says I can make it, so it takes my next place too (0483). */
    const dr = Object.assign({}, _c.dayRanks || {});
    const _nr = (_c.dayAcks && (_c.dayAcks[d] || []).includes(0)) ? null : myNextDayRank(da, dr, d);
    if (_nr) dr[d] = Object.assign({}, dr[d] || {}, { 0: _nr });
    setCrews(cs => cs.map(c => c.id === cid ? { ...c, dates: [...ds, d].sort(), dayAcks: da, dayRanks: dr, dateProposers: dp } : c));
    if (uid && _c._dbId) save({
      send: () => proposeCrewDay(_c._dbId, d),
      couldnt: "propose that day",
      undo: () => setCrews(cs => cs.map(c => c.id === cid ? { ...c, dates: _c.dates, dayAcks: _c.dayAcks, dayRanks: _c.dayRanks, dateProposers: _c.dateProposers } : c)),
    });
  };

  /* TAKE A DAY OFF THE TABLE. If it was the settled day, the crew is no longer settled. */
  const crewUnproposeDay = (cid, d) => {
    const _c = crews.find(c => c.id === cid);
    if (!_c) return;
    const da = Object.assign({}, _c.dayAcks || {});
    delete da[d];
    const dp = Object.assign({}, _c.dateProposers || {});
    delete dp[d];
    const unlock = _c.date === d ? { date: null, dateForced: false } : {};
    setCrews(cs => cs.map(c => c.id === cid ? { ...c, dates: (c.dates || []).filter(x => x !== d), dayAcks: da, dateProposers: dp, ...unlock } : c));
    if (uid && _c._dbId) save({
      send: () => unproposeCrewDay(_c._dbId, d),
      couldnt: "take that day back",
      undo: () => setCrews(cs => cs.map(c => c.id === cid ? { ...c, dates: _c.dates, dayAcks: _c.dayAcks, dateProposers: _c.dateProposers, date: _c.date, dateForced: _c.dateForced } : c)),
    });
  };

  /* THE ORGANIZER LOCKS A DAY before everyone has confirmed, or, tapped again on the locked day, unlocks it. The
     toast waits for updateCrew, which answers false when the write was refused (and has already said so). */
  const crewForceDate = (cid, d) => {
    const _cc = crews.find(c => c.id === cid);
    const wasForced = !!(_cc && _cc.date === d && _cc.dateForced);
    Promise.resolve(updateCrew(cid, wasForced ? { date: null, dateForced: false } : { date: d, dateForced: true, dateAuto: false })).then(function (ok) {
      if (ok !== false) showToast(wasForced ? "Removed the locked day" : "Day locked for the crew — heads up, not everyone's confirmed yet");
    });
  };

  return { myNextDayRank, meAgreeDates, meRankDate, crewSetDate, crewProposeDay, crewUnproposeDay, crewForceDate };
}
