// lib/useFriends.js — your friends and friend requests: the lists, the read that fills them, and the four things
// you can do with a request (send it, take it back, accept one, decline one).
//
// THE LISTS. `connections` is your friends (climber objects). `friendReqIn` and `friendReqOut` are the ids of
// climbers who asked you and whom you asked. `reqNotes` is the note that came with (or went with) a request, by
// climber id. Signed in, they are filled from your rows in `connections` (the table); every handler changes the
// list at once and puts it back if the write is refused.
//
// THREE RULES THE HANDLERS KEEP:
// - A real request is answered against its ROW, or not at all. If the row is gone (they withdrew, or another device
//   answered), say so; never claim a connection over a write that did not happen.
// - A request THEY declined still reads "Requested" to you: the decline is theirs to make, not news to deliver.
// - A request nobody answered in 90 days has expired (0267), and is off both lists.
//
// A climber whose id is not a uuid (a build with no database), and anyone while you are signed out, never reaches a
// row: the change is kept in this tab only, and the message says "on this device".
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26; the code is the same. The guards still read it as App's text
// (MOVED in scripts/lib/guard-sources.mjs), which is why this file has exactly one `export default function` and
// every import on one line.
import { useEffect, useMemo, useRef, useState } from "react";
import { useMyConnections, useMatchObjectivesOfUsers, useVerifiedUsers, sendConnectionRequest, respondToConnection, removeConnection, withdrawConnectionRequest } from "./db";
import { askConfirm } from "./ConfirmSheet.jsx";
import { isUid as _isUid } from "./isUid.js";
import { pubFirst } from "../ClimbMatchCore.jsx";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   blocked: { id: any }[],
 *   maybeAskPush: () => void,
 *   showToast: (text: string, ms?: number) => void,
 *   save: (o: { send: () => Promise<unknown>, couldnt: string, done?: () => unknown, undo?: () => void, say?: (e: any) => unknown }) => Promise<unknown>,
 * }} o  blocked: the climbers you blocked, who are left out of every list. maybeAskPush: offers phone
 *       notifications after a request is sent (lib/usePushPermission.js).
 */
export default function useFriends(o) {
  const { uid, blocked, maybeAskPush, showToast, save } = o;

  const [connections, setConnections] = useState(/** @type {any[]} */ ([]));
  const [friendReqIn, setFriendReqIn] = useState(/** @type {any[]} */ ([]));
  const [friendReqOut, setFriendReqOut] = useState(/** @type {any[]} */ ([]));
  const [reqNotes, setReqNotes] = useState(/** @type {Record<string, string>} */ ({}));

  /* YOUR ROWS: every friendship and request you are one side of, each with the other climber's profile.
     A FAILED read and a real empty friends list leave the same lists, so the failure is its own flag. isError, not
     "the database is down": it is false while the read is in flight, so a slow read still reads as loading. */
  const myConnQ = useMyConnections(uid);
  const connectionsUnavailable = !!(uid && myConnQ && myConnQ.isError);

  /* The row between you and one climber, as this render's read has it (null if there is none). */
  const _connRow = function (otherId) {
    return ((myConnQ && myConnQ.data) || []).find(function (r) { return r.otherId === otherId; }) || null;
  };

  /* What a friend's card needs beyond their profile: their objectives (for the match) and their verified mark. */
  const _friendIds = useMemo(function () {
    return [...new Set((connections || []).map(function (c) { return c.id; }).concat(friendReqIn || []).filter(_isUid))];
  }, [connections, friendReqIn]);
  const friendObjQ = useMatchObjectivesOfUsers(_friendIds);
  const friendVerQ = useVerifiedUsers(_friendIds);
  const _friendExtra = function (id) {
    var extra = { objectiveIds: ((friendObjQ.data || {})[id]) || [] };
    if (friendVerQ.data) extra.verified = friendVerQ.data.has(id);
    return extra;
  };

  /* FILL THE LISTS FROM THE ROWS. Real climbers (uuid ids) are replaced by what the rows say; anyone kept in this
     tab only stays. */
  useEffect(function () {
    if (!uid || !myConnQ.data) return;
    var blockedIds = {};
    blocked.forEach(function (b) { blockedIds[b.id] = 1; });
    var accepted = [], incoming = [], outgoing = [], notes = {};
    /* A request they DECLINED ends on the same day, or it stood as "Requested" for good and gave the quiet decline
       away (0683 clears both). */
    var _expired = function (r) {
      return (r.status === "pending" || (r.status === "declined" && r.direction === "out")) && r.createdAt && (Date.now() - Date.parse(r.createdAt)) > 90 * 86400000;
    };
    myConnQ.data.forEach(function (r) {
      if (blockedIds[r.otherId]) return;
      /* 0267: a request nobody answered in 90 days has expired -- off the Requests list and off "Requested". */
      if (_expired(r)) return;
      var p = r.profile || {};
      /* No invented identity: a connection whose profile row is missing shows as "Climber" rather than a
         fabricated name, and carries no grades or trust it never had. */
      var c = Object.assign({ id: r.otherId, name: p.name || "Climber", avatar: p.avatar || "", location: p.location || "", username: p.username || "", showName: !!p.show_name, resumePublic: !!p.resume_public, disciplines: [], objectiveIds: [], _conn: true }, _friendExtra(r.otherId));
      if (r.status === "accepted") accepted.push(c);
      else if (r.status === "pending" && r.direction === "in") { incoming.push(r.otherId); if (r.note) notes[r.otherId] = r.note; }
      /* A request THEY declined still reads "Requested" to me, the way Facebook and LinkedIn decline quietly: the
         decline is theirs to make, not news to deliver. I can still withdraw it. */
      else if (r.direction === "out" && (r.status === "pending" || r.status === "declined")) outgoing.push(r.otherId);
    });
    setConnections(function (prev) {
      var byId = {};
      prev.forEach(function (x) { byId[x.id] = x; });
      return prev.filter(function (x) { return !_isUid(x.id); }).concat(accepted.map(function (c) { return byId[c.id] ? Object.assign({}, byId[c.id], c) : c; }));
    });
    setFriendReqIn(function (prev) { return [...new Set(prev.filter(function (x) { return !_isUid(x); }).concat(incoming))]; });
    setFriendReqOut(function (prev) { return [...new Set(prev.filter(function (x) { return !_isUid(x); }).concat(outgoing))]; });
    if (Object.keys(notes).length) setReqNotes(function (prev) { return Object.assign({}, prev, notes); });
  }, [uid, myConnQ.data, blocked, friendObjQ.data, friendVerQ.data]);/* eslint-disable-line react-hooks/exhaustive-deps -- keyed on the fetched rows; _friendExtra is rebuilt every render and read as latest value */

  /* Where you stand with one climber: "friends", "out" (you asked), "in" (they asked) or "none". */
  const friendState = (id) => connections.find(c => c.id === id) ? "friends" : friendReqOut.includes(id) ? "out" : friendReqIn.includes(id) ? "in" : "none";

  /* ACCEPT. A REAL request is answered against its row or not at all. With no pending incoming row (they withdrew
     it, or another device already answered) this used to fall through and toast "You and X are now connected" over
     a write that never happened. `rowIn` lets a caller that has just re-read the row pass it, since `_connRow`
     reads this render's (stale) query data. */
  const acceptReq = (c, rowIn) => {
    var _row = rowIn || _connRow(c.id);
    if (uid && _isUid(c.id) && !(_row && _row._dbId && _row.direction === "in" && _row.status === "pending")) {
      setFriendReqIn(p => p.filter(x => x !== c.id));
      myConnQ.refetch && myConnQ.refetch();
      showToast(_row && _row.status === "accepted" ? "You and " + pubFirst(c) + " are already connected" : "That request is no longer open — " + pubFirst(c) + " may have withdrawn it.");
      return;
    }
    setFriendReqIn(p => p.filter(x => x !== c.id));
    setConnections(p => p.find(x => x.id === c.id) ? p : [...p, c]);
    /* Persist before claiming it. If the write is rejected the optimistic change is put back the way it was and
       the toast says so -- a "you are now friends" that survives a failed write is the swallowed-write bug this
       codebase keeps finding (#548/#551/#563). */
    if (uid && _row && _row._dbId) save({ send: () => respondToConnection(_row._dbId, true), couldnt: "accept that request", undo: () => { setConnections(p => p.filter(x => x.id !== c.id)); setFriendReqIn(p => p.includes(c.id) ? p : [...p, c.id]); }, done: () => { if (myConnQ.refetch) myConnQ.refetch(); } });
    /* Signed out, or a climber with no account row: this changes local state only. Say that, rather than claiming
       a connection that will not survive a refresh. */
    else if (!uid) showToast(`Connected with ${pubFirst(c)} on this device — sign in to keep it`);
  };

  /* DECLINE. Quiet: the asker is not told. */
  const declineReq = (id) => {
    var _row = _connRow(id);
    setFriendReqIn(p => p.filter(x => x !== id));
    if (uid && _isUid(id) && !(_row && _row._dbId && _row.status === "pending")) {
      myConnQ.refetch && myConnQ.refetch();
      showToast("That request is no longer open.");
      return;
    }
    if (uid && _row && _row._dbId) save({ send: () => respondToConnection(_row._dbId, false), couldnt: "decline that request", undo: () => setFriendReqIn(p => p.includes(id) ? p : [...p, id]), done: () => { if (myConnQ.refetch) myConnQ.refetch(); } });
    else if (!uid) showToast("Declined on this device — sign in to keep it");
  };

  /* A REQUEST THE DATABASE REFUSED AS A DUPLICATE (23505). A row for this pair already exists that this screen did
     not know about -- the pair index is UNORDERED, so it can be theirs. It used to toast "You already have a
     connection with X", which was false in every case but one. Re-read the row and do what the tap meant: accept a
     request they sent first, re-ask someone I declined earlier (only the decliner may clear a decline), or say
     plainly that my own request is already out. */
  const _resolvePairClash = function (c, note) {
    var _f = pubFirst(c);
    var q = myConnQ.refetch ? myConnQ.refetch() : Promise.resolve({ data: myConnQ.data });
    q.then(function (res) {
      var r = ((res && res.data) || []).find(function (x) { return x.otherId === c.id; });
      if (!r) { showToast("Couldn't send that request — try again."); return; }
      if (r.status === "accepted") { showToast("You and " + _f + " are already connected"); return; }
      if (r.direction === "in" && r.status === "pending") { acceptReq(c, r); return; }
      if (r.direction === "in" && r.status === "declined") { save({ send: () => removeConnection(r._dbId).then(() => sendConnectionRequest(uid, c.id, note)), couldnt: "send that request", undo: () => { if (myConnQ.refetch) myConnQ.refetch(); }, done: () => { if (myConnQ.refetch) myConnQ.refetch(); return "Request sent to " + _f; } }); return; }
      showToast("You’ve already sent " + _f + " a request");
    })
      .catch(function () { showToast("Couldn't send that request — try again."); });
  };

  /* SEND, with an optional note (300 characters). No profile photo is needed to send a request (owner, 2026-11-14:
     "we don't need a photo for anything related to finding partners"). */
  const sendReq = (c, note) => {
    maybeAskPush();
    var _note = (note || "").trim().slice(0, 300);
    if (_note) setReqNotes(pn => ({ ...pn, [c.id]: _note }));
    setFriendReqOut(p => p.includes(c.id) ? p : [...p, c.id]);
    /* A real climber gets a real request row. Anyone else keeps the honest wording, because for them it still does
       not deliver anything: two different claims for two different situations. */
    if (uid && _isUid(c.id)) save({ send: () => sendConnectionRequest(uid, c.id, _note), couldnt: "send that request", undo: () => setFriendReqOut(p => p.filter(x => x !== c.id)),/* 23505: a row for this pair is already there, and _resolvePairClash says what it means. A P0001 is 0257's block guard (names no block) or 0267's limits, shown as written. */say: e => { if (e && e.code === "23505") { _resolvePairClash(c, _note); return false; } return null; }, done: () => { if (myConnQ.refetch) myConnQ.refetch(); return "Request sent to " + pubFirst(c); } });
    else showToast(uid ? `Request sent to ${pubFirst(c)}` : `Request saved on this device — sign in to send it to ${pubFirst(c)}`);
  };

  /* TAKE A REQUEST BACK (a second tap on "Requested"). Asked first, because a real one cannot be re-sent for three
     weeks. `_friendBusy` holds the ids with a withdrawal in flight, so a double tap sends one. */
  const _friendBusy = useRef(new Set());
  const withdrawReq = (c) => {
    if (_friendBusy.current.has(c.id)) return;
    var _first = pubFirst(c);
    askConfirm({ title: "Withdraw your friend request to " + _first + "?", body: (uid && _isUid(c.id)) ? "You won’t be able to ask " + _first + " again for 3 weeks." : undefined, confirmLabel: "Withdraw" }).then(function (ok) {
      if (!ok) return;
      if (uid && _isUid(c.id)) {
        var _row = _connRow(c.id);
        if (!_row || !_row._dbId || _row.direction !== "out") { myConnQ.refetch && myConnQ.refetch(); showToast("That request is still sending — try again in a moment."); return; }
        _friendBusy.current.add(c.id);
        setFriendReqOut(p => p.filter(x => x !== c.id));
        save({ send: () => withdrawConnectionRequest(_row._dbId), couldnt: "withdraw that request", undo: () => { setFriendReqOut(p => p.includes(c.id) ? p : [...p, c.id]); if (myConnQ.refetch) myConnQ.refetch(); }, done: () => { if (myConnQ.refetch) myConnQ.refetch(); } })
          .finally(function () { _friendBusy.current.delete(c.id); });
        return;
      }
      setFriendReqOut(p => p.filter(x => x !== c.id));
    });
  };

  return { connections, setConnections, friendReqIn, setFriendReqIn, friendReqOut, setFriendReqOut, reqNotes, setReqNotes, myConnQ, connectionsUnavailable, _connRow, _friendExtra, friendState, acceptReq, declineReq, sendReq, withdrawReq };
}
