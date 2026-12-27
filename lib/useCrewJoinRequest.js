// lib/useCrewJoinRequest.js — asking to join someone else's crew, and taking that back. One button does both: a second
// tap on "Requested" withdraws.
//
// A request is a crew_members row at status "pending", written for you by you. The organizer answers it
// (lib/useCrewMembers.js acceptJoin / declineJoin).
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26. The guards still read it as App's text (MOVED in
// scripts/lib/guard-sources.mjs), which is why this file has exactly one `export default function` and every import
// on one line.
import { useRef } from "react";
import { addCrewMember as dbAddCrewMember, withdrawCrewJoinRequest } from "./db";
import { askConfirm } from "./ConfirmSheet.jsx";
import { tx } from "./tapWords.js";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   requestedCrewIds: any[],
 *   setCrewJoinReqs: (fn: (ids: any[]) => any[]) => void,
 *   setCrews: (fn: (crews: any[]) => any[]) => void,
 *   setLoginOpen: (open: boolean) => void,
 *   maybeAskPush: () => void,
 *   showToast: (text: string, ms?: number) => void,
 *   save: (o: { send: () => Promise<any>, couldnt: string, done?: string | ((result: any) => unknown), undo?: () => void }) => Promise<unknown>,
 * }} o  requestedCrewIds: the database ids of the crews you have asked to join. setCrewJoinReqs: the ones asked in
 *       this visit.
 */
export default function useCrewJoinRequest(o) {
  const { uid, requestedCrewIds, setCrewJoinReqs, setCrews, setLoginOpen, maybeAskPush, showToast, save } = o;

  /* The crews with a write in flight, so a double tap cannot race an insert against its own delete. */
  const _joinBusy = useRef(new Set());

  /* TAKE IT BACK: the one path every "withdraw" control takes. The database deletes only a row still at `pending`:
     if the organizer accepted it meanwhile, the tap says so and changes nothing, because leaving a crew is a
     different act with its own button.
     It is sent for EVERY crew. It used to be sent only when this screen's lists held the crew, so a request made
     from a shared crew link could read "Request withdrawn" over no write, with the organizer still seeing it
     (found 2026-12-26). */
  const withdrawJoin = (id) => {
    if (_joinBusy.current.has(id)) return;
    askConfirm({ title: "Withdraw your request to join this crew?", confirmLabel: "Withdraw" }).then(function (ok) {
      if (!ok || !uid) return;
      _joinBusy.current.add(id);
      setCrewJoinReqs(pp => pp.filter(function (x) { return x !== id; }));
      save({
        send: () => withdrawCrewJoinRequest(id, uid),
        couldnt: "withdraw that request",
        undo: () => setCrewJoinReqs(pp => pp.includes(id) ? pp : [...pp, id]),
        done: () => { setCrews(cs => cs.filter(c => !(c._dbId === id && c._myStatus === "pending"))); },
      }).finally(function () { _joinBusy.current.delete(id); });
    });
  };

  /* ASK. `invited_by` needs no value here -- 0086 gives it `default auth.uid()` and its INSERT policy demands
     invited_by = auth.uid(), so the database stamps exactly what the policy checks. Seating yourself at any status
     other than "confirmed" is what that policy permits a non-organiser to do. It is written for every crew, not only
     one this screen's list holds: a miss there used to toast "Request sent" over no write. */
  const reqJoin = (id) => {
    if (_joinBusy.current.has(id)) return;
    if (requestedCrewIds.includes(id)) { withdrawJoin(id); return; }
    maybeAskPush();
    if (!uid) { setLoginOpen(true); showToast("Sign in to ask to join a crew."); return; }
    setCrewJoinReqs(pp => [...pp, id]);
    _joinBusy.current.add(id);
    save({ send: () => dbAddCrewMember(id, uid, "pending"), done: tx("Asked to join — tap Requested again to take it back."), couldnt: "send that request", undo: () => setCrewJoinReqs(pp => pp.filter(x => x !== id)) })
      .finally(function () { _joinBusy.current.delete(id); });
  };

  return { reqJoin, withdrawJoin };
}
