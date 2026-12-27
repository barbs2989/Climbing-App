// lib/useMyItineraries.js — the trip plans a climber has saved for themselves: one per climb, or one per crag
// session (keyed `area:<id>`). The route's Plan tab, a crew card's plan builder and Logbook › Saved all read it.
//
// The plans live in `myItineraries` (route id -> plan) so a save shows at once. Signed in, the account's copy
// (migration 0199) is read and laid over it: the server wins for every climb it holds, and a plan built before
// signing in this visit stays alongside it. When the account changes or signs out, the plans go with it.
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26, the fourth piece of App's state to get its own file. The guards
// still read it as App's text (MOVED in scripts/lib/guard-sources.mjs), which is why this file has exactly one
// `export default function` and every import on one line.
import { useEffect, useRef, useState } from "react";
import { useMyItineraries as useMyItineraryRows, saveItineraryRow, deleteItineraryRow } from "./db";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   wishlist: string[],
 *   addToObjectives: (routeId: string) => void,
 *   showToast: (text: string, ms?: number) => void,
 *   save: (o: { send: () => Promise<unknown>, couldnt: string, done?: () => void, undo?: () => void }) => Promise<unknown>,
 * }} o  wishlist: the ids on My Objectives. addToObjectives: puts one climb on it (App's toggleWish, called only
 *       for a climb that is not on it yet).
 */
export default function useMyItineraries(o) {
  const { uid, wishlist, addToObjectives, showToast, save } = o;

  /* route id (or `area:<id>`) -> the plan */
  const [myItineraries, setMyItineraries] = useState(/** @type {Record<string, any>} */ ({}));

  /* ONE ACCOUNT'S PLANS DO NOT OUTLIVE IT. Signing out, or signing in as someone else, used to leave the last
     account's plans in Logbook › Saved for whoever used the browser next (found 2026-12-26). Signing IN from a
     guest visit is the one change that keeps them: that is the plan the climber just built.
     This effect is declared ABOVE the one that lays the account's copy in, so on a change of account the old
     plans are dropped first and the new account's are then laid over an empty list, not wiped with it. */
  const lastUid = useRef(uid);
  useEffect(function () {
    var before = lastUid.current;
    lastUid.current = uid;
    if (before && before !== uid) setMyItineraries({});
  }, [uid]);

  /* The account's saved plans. A failed read is said on the screen (itinsUnavailable); it is not "no plans". */
  const myItinsQ = useMyItineraryRows(uid);
  const itinsUnavailable = !!(uid && myItinsQ && myItinsQ.isError);
  useEffect(function () {
    if (!uid || !myItinsQ.data) return;
    setMyItineraries(function (p) { return Object.assign({}, p, myItinsQ.data); });
  }, [uid, myItinsQ.data]);

  /* Save your own plan for a climb. The route's Plan tab and a crew card's builder both call it. `quiet` is the
     crew card: it shares the same plan with the crew and says that instead, and it does not add the climb to
     My Objectives (a crew's climb is already one). */
  const saveMyItin = function (_rid, it, quiet) {
    var _prev = myItineraries[_rid];
    setMyItineraries(function (p) { return Object.assign({}, p, { [_rid]: it }); });
    var alreadyObjective = quiet || wishlist.includes(_rid);
    if (!alreadyObjective) addToObjectives(_rid);
    /* Signed out there is no account to save to, so it says so. */
    if (!uid) {
      if (!quiet) showToast("Plan kept for this visit — sign in to save it to your account");
      return;
    }
    /* The toast follows the write, and a refusal puts the previous plan back. */
    save({
      send: () => saveItineraryRow(uid, _rid, it),
      couldnt: "save your plan",
      undo: () => setMyItineraries(p => { var n = Object.assign({}, p); if (_prev) n[_rid] = _prev; else delete n[_rid]; return n; }),
      done: () => {
        /* Re-read, which re-mirrors the plans to this device — a plan saved minutes before losing signal must be
           the one the Plan tab shows. */
        if (myItinsQ.refetch) myItinsQ.refetch();
        if (!quiet && !alreadyObjective) showToast("Saved your plan — added to My Objectives");
      },
    });
  };

  /* Delete your own plan for a climb or a crag session (Logbook › Saved › Itineraries). A copy already shared with
     a crew is the crew's and stays. */
  const deleteMyItin = function (_rid) {
    var _prev = myItineraries[_rid];
    if (!_prev) return;
    setMyItineraries(function (p) { var n = Object.assign({}, p); delete n[_rid]; return n; });
    if (!uid) { return; }
    save({
      send: () => deleteItineraryRow(uid, _rid),
      couldnt: "delete that plan",
      undo: () => setMyItineraries(function (p) { return p[_rid] ? p : Object.assign({}, p, { [_rid]: _prev }); }),
      done: () => {},
    });
  };

  return { myItineraries, itinsUnavailable, itinsLoading: !!(uid && myItinsQ.isLoading), saveMyItin, deleteMyItin };
}
