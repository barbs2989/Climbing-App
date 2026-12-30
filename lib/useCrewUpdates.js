// lib/useCrewUpdates.js — changing what a crew shares: its size, meeting spot and time, dates, float plan, open
// note, itinerary and gear list. One writer, `updateCrew(crewId, patch)`, for all of it.
//
// A PATCH IS THE CARD'S FIELDS, not the table's columns: { cap: 4 }, { meetPlace: "…" }, { gearClaims: {…} }.
// updateCrew changes the crew on screen at once and then sends each part the way the database takes it:
// - the shared fields (size, meeting spot, dates, float plan…) are columns, in one update. Only the organizer may
//   change them; a refusal puts the old values back and says so;
// - the itinerary goes through share_crew_itinerary, because any member may change it (0199);
// - gear goes ITEM BY ITEM (0289), never as a whole list: a list sent from a screen that was behind a crewmate's
//   change wrote over that change.
//
// GEAR WRITES ARE QUEUED per crew, one after another (`queueCrewGear`). While a crew's queue is running App leaves
// its gear alone (`gearInFlight`), and when it empties the crews are read again and merged (`setCrewGearSync`).
//
// This file holds no state of its own but the queue. Moved out of App (ClimbMatch.jsx) on 2026-12-26; the code is
// the same. The guards still read it as App's text (MOVED in scripts/lib/guard-sources.mjs), which is why this file
// has exactly one `export default function` and every import on one line.
import { useRef } from "react";
import { updateCrewRow, shareCrewItinerary, addCrewGearItem, removeCrewGearItem, assignCrewGear, setCrewGearCount, setCrewGearWanted, pingCrewGear } from "./db";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   crews: any[],
 *   setCrews: (fn: (crews: any[]) => any[]) => void,
 *   myCrewsQ: any,
 *   gearInFlight: { current: Record<string, number> },
 *   setCrewGearSync: (fn: (n: number) => number) => void,
 *   sendCrewMsg: (crewId: any, text: string) => void,
 *   showToast: (text: string, ms?: number) => void,
 *   save: (o: { send: () => Promise<any>, couldnt: string, done?: (result: any) => unknown, undo?: () => void }) => Promise<{ ok: boolean }>,
 * }} o  gearInFlight: crew id -> how many gear patches are still being sent (App's effect that fills the crews from
 *       the database reads it). setCrewGearSync: bumped to make that effect take the gear from the newest read.
 */
export default function useCrewUpdates(o) {
  const { uid, crews, setCrews, myCrewsQ, gearInFlight, setCrewGearSync, sendCrewMsg, showToast, save } = o;

  /* ---------- THE CREW'S ITINERARY ---------- */

  /* THE CREW HEARS ABOUT IT (audit 2026-11-19): sharing, changing or removing the crew's plan used to be silent --
     the card's "from" label changed and nothing else, so a climber whose plan a crewmate replaced was never told.
     One line in the crew chat, sent only after the write lands, and not for a re-share of the identical plan
     (null). */
  const itinChatLine = function (prev, it) {
    var had = !!(prev && prev.days && prev.days.length);
    if (!it) return had ? "Removed the crew’s itinerary." : null;
    if (had && JSON.stringify(prev) === JSON.stringify(it)) return null;
    var n = (it.days || []).length, d = n + " day" + (n !== 1 ? "s" : "");
    return (had ? "Changed the crew’s itinerary (" : "Shared an itinerary with the crew (") + d + "). It’s under Itinerary & float plan on the crew card.";
  };

  /* Give the crew a plan of yours. The toast waits for the write, and names the case where there is no shared crew
     to write to: it used to fire over a local patch that no column held, so the crew never saw the plan. */
  const shareItinToCrew = function (cid, it) {
    const _c = crews.find(function (x) { return x.id === cid; });
    if (!_c) return;
    setCrews(function (cs) { return cs.map(function (x) { return x.id === cid ? Object.assign({}, x, { itinerary: it, itineraryBy: 0 }) : x; }); });
    if (uid && _c._dbId) {
      save({ send: () => shareCrewItinerary(_c._dbId, it), couldnt: "share that plan", undo: () => setCrews(cs => cs.map(x => x.id === cid ? Object.assign({}, x, { itinerary: _c.itinerary, itineraryBy: _c.itineraryBy }) : x)), done: () => { showToast("Shared your plan with the crew"); var _ln = itinChatLine(_c.itinerary, it); if (_ln) sendCrewMsg(cid, _ln); } });
    } else { showToast(uid ? "Shared your plan with the crew" : "Added on this device — sign in so your crew sees it"); }
  };

  /* ---------- GEAR ---------- */

  /* ONE PATCH'S GEAR WRITES, IN ORDER, BEHIND EVERY EARLIER PATCH FOR THE SAME CREW. Fired in parallel, an item's
     add and the first claim on it raced, and a failure put back the snapshot taken when ITS tap happened -- wiping
     every tap made after it -- with a toast per failed call. Now a failure stops the rest of its own patch and
     toasts once; nothing is put back from a snapshot. Each patch pings the crew's other open cards; when the crew's
     queue is empty the crews query is refetched, and only a refetch that ANSWERED forces the merge (crewGearSync)
     -- a failed one leaves the card alone, since the cached rows predate every write just made.
     `gd` is the crew's database id; `ops` are functions that each send one write. */
  const gearTail = useRef({});
  const queueCrewGear = function (gd, ops) {
    if (!ops.length) return;
    gearInFlight.current[gd] = (gearInFlight.current[gd] || 0) + 1;
    gearTail.current[gd] = (gearTail.current[gd] || Promise.resolve())
      .then(function () { return save({ send: () => ops.reduce((p, op) => p.then(op), Promise.resolve()), couldnt: "save that gear change" }); })
      .then(function () {
        pingCrewGear(gd);
        gearInFlight.current[gd] -= 1;
        if (gearInFlight.current[gd] > 0) return;
        myCrewsQ.refetch().then(function (r) { if (r && r.isSuccess && !(gearInFlight.current[gd] > 0)) setCrewGearSync(function (k) { return k + 1; }); }, function () {});
      });
  };

  /* ---------- THE ONE WRITER ---------- */

  /* Answers a promise of true or false (did the shared fields save) when it sent any, else nothing. */
  const updateCrew = (cid, patch) => {
    const _uc = crews.find(c => c.id === cid);
    setCrews(cs => cs.map(c => {
      if (c.id !== cid) return c;
      return { ...c, ...patch };
    }));
    if (uid && _uc && _uc._dbId) {
      /* 1. the shared fields, as columns */
      const dbPatch = {};
      if (patch.cap != null) dbPatch.cap = patch.cap;
      if (patch.meetPlace != null) dbPatch.meet_place = patch.meetPlace;
      if (patch.meetTime != null) dbPatch.meet_time = patch.meetTime;
      /* The meet-up pin (0484) is set and cleared as a PAIR: removing it sends null, which !=null would swallow. */
      if (patch.meetLat !== undefined || patch.meetLng !== undefined) {
        const _pin = patch.meetLat != null && patch.meetLng != null;
        dbPatch.meet_lat = _pin ? patch.meetLat : null;
        dbPatch.meet_lng = _pin ? patch.meetLng : null;
      }
      if (patch.openNote !== undefined) dbPatch.open_note = patch.openNote ? String(patch.openNote).slice(0, 280) : null;
      if (patch.floatPlan != null) dbPatch.float_plan = patch.floatPlan;
      if (patch.dates != null) dbPatch.dates = patch.dates;
      /* 0075: the locked day is a real column now, so it survives a refresh and reaches the rest of the crew. date
         is nullable on purpose — unlocking sends null, which !=null would swallow. */
      if (patch.date !== undefined) dbPatch.agreed_date = patch.date;
      if (patch.dateForced !== undefined) dbPatch.date_forced = !!patch.dateForced;
      if (patch.dateAuto !== undefined) dbPatch.date_auto = !!patch.dateAuto;

      /* 2. the itinerary: through share_crew_itinerary, not the organiser-only row update — the climber changing it
         is often a member (0199) */
      if (patch.itinerary !== undefined) save({ send: () => shareCrewItinerary(_uc._dbId, patch.itinerary), couldnt: "save the crew’s plan", undo: () => setCrews(cs => cs.map(c => c.id === cid ? { ...c, itinerary: _uc.itinerary, itineraryBy: _uc.itineraryBy } : c)), done: () => { var _ln = itinChatLine(_uc.itinerary, patch.itinerary); if (_ln) sendCrewMsg(cid, _ln); } });

      /* 3. gear. 0289: every crew-gear write is ONE item -- add it, take it off the list for the whole crew, or set
         one member's claim on it. Through definers, which a member who joined by request can call where the row
         policy refuses them. Each write is a THUNK, run in this order by queueCrewGear: the list before the claims,
         so "add it, then I'll bring it" -- or Undo, which restores both -- reaches the server item-first (0291
         refuses a claim on an item the list does not hold). */
      if (patch.gearClaims !== undefined || patch.gearExtras !== undefined || patch.gearCounts !== undefined || patch.gearWanted !== undefined) {
        var _gd = _uc._dbId, _gw = [];
        var _gc = patch.gearClaims !== undefined ? patch.gearClaims : (_uc.gearClaims || {});
        var _prevEx = _uc.gearExtras || [];
        var _added = patch.gearExtras !== undefined ? patch.gearExtras.filter(function (x) { return _prevEx.indexOf(x) < 0; }) : [];
        var _removed = patch.gearExtras !== undefined ? _prevEx.filter(function (x) { return patch.gearExtras.indexOf(x) < 0; }) : [];
        if (_added.length || _removed.length) {
          var _myEx = (_uc._myGearExtras || []).filter(function (x) { return _removed.indexOf(x) < 0; }).concat(_added);
          setCrews(cs => cs.map(c => c.id === cid ? { ...c, _myGearExtras: _myEx } : c));
        }
        _added.forEach(function (g) { _gw.push(function () { return addCrewGearItem(_gd, g); }); });
        _removed.forEach(function (g) { _gw.push(function () { return removeCrewGearItem(_gd, g); }); });
        /* Claims, mine (id 0) included. An item just removed is skipped: remove_crew_gear_item has already cleared
           every claim on it. Only real climbers (uuid string ids) have a row to write. */
        var _old = _uc.gearClaims || {};
        Object.keys(_gc || {}).concat(Object.keys(_old)).forEach(function (g, i, all) {
          if (all.indexOf(g) !== i || _removed.indexOf(g) >= 0) return;
          var na = _gc[g] || [], nb = _old[g] || [];
          na.concat(nb).forEach(function (id, j, ids) {
            var tid = id === 0 ? uid : id;
            if (typeof tid !== "string" || ids.indexOf(id) !== j) return;
            var on = na.indexOf(id) >= 0;
            if (on === (nb.indexOf(id) >= 0)) return;
            _gw.push(function () { return assignCrewGear(_gd, tid, g, on); });
          });
        });
        /* Quantities (0328), after the claims they qualify: a changed count per climber, a changed "wanted" per item.
           An item just removed is skipped (remove_crew_gear_item clears both). */
        if (patch.gearCounts !== undefined) {
          var _oc = _uc.gearCounts || {}, _nc = patch.gearCounts || {};
          Object.keys(_nc).concat(Object.keys(_oc)).forEach(function (g, i, all) {
            if (all.indexOf(g) !== i || _removed.indexOf(g) >= 0) return;
            var na = _nc[g] || {}, nb = _oc[g] || {};
            Object.keys(na).concat(Object.keys(nb)).forEach(function (k, j, ks) {
              if (ks.indexOf(k) !== j) return;
              var a = na[k] || 1, b = nb[k] || 1;
              if (a === b) return;
              var id = k === "0" ? 0 : k;
              var tid = id === 0 ? uid : id;
              if (typeof tid !== "string") return;
              _gw.push(function () { return setCrewGearCount(_gd, tid, g, a); });
            });
          });
        }
        if (patch.gearWanted !== undefined) {
          var _ow = _uc.gearWanted || {}, _nw = patch.gearWanted || {};
          Object.keys(_nw).concat(Object.keys(_ow)).forEach(function (g, i, all) {
            if (all.indexOf(g) !== i || _removed.indexOf(g) >= 0) return;
            var a = _nw[g] || null, b = _ow[g] || null;
            if (a === b) return;
            _gw.push(function () { return setCrewGearWanted(_gd, g, a); });
          });
        }
        queueCrewGear(_gd, _gw);
      }

      /* organizer-only RLS: put the change back, so a member's change does not stick locally while never syncing */
      if (Object.keys(dbPatch).length) return save({ send: () => updateCrewRow(_uc._dbId, dbPatch), couldnt: "save that change to the crew", undo: () => { var prev = {}; Object.keys(patch).forEach(function (k) { prev[k] = _uc[k]; }); setCrews(cs => cs.map(c => c.id === cid ? { ...c, ...prev } : c)); } }).then(r => r.ok);
    }
  };

  return { shareItinToCrew, updateCrew };
}
