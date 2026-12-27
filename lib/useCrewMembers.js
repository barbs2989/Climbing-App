// lib/useCrewMembers.js — who is in a crew: invite a climber, take an invite back, accept or decline someone who
// asked to join, vote somebody out, hand the crew to a new organizer, leave it, or disband it.
//
// A MEMBER is a row on the crew: { climberId, status }, where status is "invited" (asked, not answered), "pending"
// (asked to join, not accepted) or "confirmed" (in). YOU are climber 0 on screen and your own uuid in the database.
//
// WHO MAY DO WHAT (the database enforces every one; these checks only say it sooner):
// - only the organizer invites (0426), accepts a request, hands the crew over or disbands it;
// - only the invited climber can accept an invite;
// - someone who is IN is removed by a VOTE of the crew, never by one person (0590).
//
// Every handler changes the crew on screen at once, sends it if the crew is stored (it has a `_dbId`), and puts it
// back and says so if the database refuses (`save`). A crew that is not stored keeps the change in this tab only.
//
// This file holds no state: the crews live in App, which hands in the list and its setter. Moved out of App
// (ClimbMatch.jsx) on 2026-12-26. The guards still read it as App's text (MOVED in scripts/lib/guard-sources.mjs),
// which is why this file has exactly one `export default function` and every import on one line.
import { addCrewMember as dbAddCrewMember, removeCrewMember, updateCrewMemberStatus, deleteCrewRow, handOverCrew, withdrawCrewInvite, voteRemoveCrewMember, unvoteRemoveCrewMember } from "./db";
import { askConfirm } from "./ConfirmSheet.jsx";
import { crewFullError, crewIsFull, crewSize, pubFirst } from "../ClimbMatchCore.jsx";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   crews: any[],
 *   setCrews: (fn: (crews: any[]) => any[]) => void,
 *   connections: any[],
 *   dbJoinReqs: any[],
 *   myCrewsQ: any,
 *   crewMeOrganizer: (crew: any) => boolean,
 *   dropCrewNotifState: (crewId: any) => void,
 *   sendCrewMsg: (crewId: any, text: string) => void,
 *   showToast: (text: string, ms?: number) => void,
 *   save: (o: { send: () => Promise<any>, couldnt: string, done?: (result: any) => unknown, undo?: () => void, say?: (e: any) => unknown }) => Promise<unknown>,
 * }} o  connections: your friends, for the name in "Invite sent to …". dbJoinReqs: the requests waiting on crews you
 *       organize. dropCrewNotifState: forgets a crew's unread count when you are out of it.
 */
export default function useCrewMembers(o) {
  const { uid, crews, setCrews, connections, dbJoinReqs, myCrewsQ, crewMeOrganizer, dropCrewNotifState, sendCrewMsg, showToast, save } = o;

  /* Can this climber receive a row? (Only a real account's id is a uuid.) */
  const isRealUser = function (x) { return typeof x === "string" && /^[0-9a-f]{8}-/i.test(x); };

  /* ---------- INVITES ---------- */

  /* EVERY invite path comes through here. True when the invite is on its way (or stays in this tab); false when it
     was refused, having said why. */
  const persistInvite = function (cid, clid, note) {
    var cr = crews.find(function (c) { return c.id === cid; });
    /* an invite holds a spot, so a crew at its size takes no more */
    if (crewIsFull(cr, clid)) { showToast("The crew is full — raise its size to invite more."); return false; }
    if (!isRealUser(clid)) return true;
    /* Without a session, or on a crew that was never saved, the invite would silently never reach them, so do not
       fake the member chip. */
    if (!uid || !cr || !cr._dbId) { showToast(uid ? "Invites can only be sent from crews saved to your account." : "Sign in to invite climbers to your crew."); return false; }
    save({
      send: () => dbAddCrewMember(cr._dbId, clid, "invited", (note && note.trim()) || undefined),
      couldnt: "send that invite",
      undo: () => setCrews(p => p.map(x => x.id === cid ? Object.assign({}, x, { members: x.members.filter(m => !(m.climberId === clid && m.status === "invited")) }) : x)),
      say: e => crewFullError(e) ? "The crew is full — raise its size to invite more." : null,
    });
    return true;
  };

  /* Invite one climber. Answers their first name, or false when refused. `who` is the climber the caller already
     holds (one found by search is not in your friends, so the toast said "sent to them"). `quiet`: the caller says
     it instead. */
  const crewAddMember = (cid, clid, note, who, quiet) => {
    if (!persistInvite(cid, clid, note)) return false;
    setCrews(p => p.map(cr => cr.id === cid ? (cr.members.some(m => m.climberId === clid) ? cr : { ...cr, members: [...cr.members, { climberId: clid, status: "invited", note: note || "" }] }) : cr));
    const cl = who || (connections || []).find(x => x.id === clid), nm = cl ? pubFirst(cl) : "them";
    if (quiet) return nm;
    /* only a real climber gets a row, so only a real climber is told as "sent" */
    var _real = isRealUser(clid);
    showToast(_real ? ((note && note.trim() ? "Invite + note sent to " : "Invite sent to ") + nm) : ("Added " + nm + " to the crew"));
    return nm;
  };

  /* THE FRIENDS PICKER (owner 2026-11-14): several friends, one shared note, one toast. */
  const crewInviteMany = (cid, list, note) => {
    /* ONLY WHAT FITS (audit 2026-11-18): each crewAddMember checked crewIsFull against the same not-yet-updated
       crew, so three friends ticked with room for one all "sent", the database refused two (0415), and the toast
       still said "Invited A, B and C". */
    const _c = crews.find(x => x.id === cid);
    const _room = _c && _c.cap ? Math.max(0, _c.cap - crewSize(_c)) : Infinity;
    const _all = list || [];
    const _over = _all.slice(_room);
    const sent = _all.slice(0, _room).map(c => crewAddMember(cid, c.id, note, c, true)).filter(Boolean);
    const _nl = function (a) { return a.length < 3 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; };
    const _left = _over.length ? (" — the crew is full, so " + _nl(_over.map(function (c) { return pubFirst(c); })) + (_over.length === 1 ? " wasn’t" : " weren’t") + " invited. Raise its size to add them.") : "";
    if (!sent.length) {
      if (_over.length) showToast("The crew is full — raise its size to invite more.");
      return;
    }
    showToast("Invited " + _nl(sent) + (note && note.trim() ? " with your note" : "") + _left);
  };

  /* Take back an invite nobody has answered yet. "Remove" is a crew vote, which is the right act for somebody who is
     IN the crew and the wrong one for an invite they have not even seen. */
  const crewWithdrawInvite = (cid, clid, nm) => {
    var _cr = crews.find(function (c) { return c.id === cid; });
    if (!_cr) return;
    var _first = String(nm || "them").split(" ")[0];
    askConfirm({ title: "Withdraw your invite to " + _first + "?", confirmLabel: "Withdraw" }).then(function (ok) {
      if (!ok) return;
      var _prev = _cr.members;
      setCrews(function (p) { return p.map(function (cr) { return cr.id === cid ? Object.assign({}, cr, { members: cr.members.filter(function (m) { return m.climberId !== clid; }) }) : cr; }); });
      if (uid && _cr._dbId && isRealUser(clid)) { save({ send: () => withdrawCrewInvite(_cr._dbId, clid), couldnt: "withdraw that invite", undo: () => setCrews(p => p.map(cr => cr.id === cid ? Object.assign({}, cr, { members: _prev }) : cr)) }); return; }
    });
  };

  /* ---------- REQUESTS TO JOIN ---------- */
  /* No "mark confirmed" for another climber: only the invitee can say they are in, by accepting the invite. 0227
     makes the database refuse it too (accepting a PENDING join request is the one exception). */

  /* The request and its crew, when both are still here and the crew is stored. */
  const _dbJoin = (rid) => {
    const j = dbJoinReqs.find(x => x.id === rid);
    const cr = j && crews.find(c => c.id === j.crewId);
    return (j && cr && cr._dbId) ? { j: j, cr: cr } : null;
  };

  /* True when the climber was let in (the screen then moves on), false when nothing was done. */
  const acceptJoin = (rid) => {
    const _d = _dbJoin(rid);
    if (_d) {
      /* FULL FIRST. The requester is pending, so crewSize does not count them yet. */
      if (crewIsFull(_d.cr)) { showToast("The crew is full — raise its size to add them."); return false; }
      const _st = function (to, from) { setCrews(cs => cs.map(c => c.id === _d.cr.id ? { ...c, members: c.members.map(m => m.climberId === _d.j.climberId && m.status === from ? { ...m, status: to } : m) } : c)); };
      const _was = "pending";
      _st("confirmed", _was);
      save({ send: () => updateCrewMemberStatus(_d.cr._dbId, _d.j.climberId, "confirmed"), couldnt: "accept that request", undo: () => _st(_was, "confirmed"), say: e => crewFullError(e) ? "The crew is full — raise its size to add them." : null, done: () => { if (myCrewsQ.refetch) myCrewsQ.refetch(); } });
      return true;
    }
    return false;
  };

  const declineJoin = (rid) => {
    const _d = _dbJoin(rid);
    if (_d) {
      const _m = _d.cr.members.find(m => m.climberId === _d.j.climberId) || { climberId: _d.j.climberId, status: "pending", note: _d.j.note };
      setCrews(cs => cs.map(c => c.id === _d.cr.id ? { ...c, members: c.members.filter(m => m.climberId !== _m.climberId) } : c));
      save({ send: () => removeCrewMember(_d.cr._dbId, _m.climberId), couldnt: "decline that request", undo: () => setCrews(cs => cs.map(c => c.id === _d.cr.id && !c.members.some(m => m.climberId === _m.climberId) ? { ...c, members: c.members.concat([_m]) } : c)), done: () => { if (myCrewsQ.refetch) myCrewsQ.refetch(); } });
      return;
    }
  };

  /* ---------- SOMEONE WHO IS IN ---------- */

  /* HAND THE CREW OVER (0474, owner 2026-11-18), to a confirmed member with a real account. Nothing is announced
     before the database agrees: on success the my-crews refetch moves the Organizer chip and takes the organizer
     controls off this screen, and the crew chat gets a line so every member learns who to ask. */
  const crewMakeOrganizer = (cid, clid, nm) => {
    var _cr = crews.find(function (c) { return c.id === cid; });
    if (!_cr) return;
    if (!crewMeOrganizer(_cr)) { showToast("Only the crew organizer can hand the crew over."); return; }
    if (!(uid && _cr._dbId && isRealUser(clid))) return;
    var _first = String(nm || "them").split(" ")[0];
    askConfirm({ title: "Make " + _first + " the organizer?", body: _first + " will invite climbers, set the day and can disband the crew. You stay in the crew as a member.", confirmLabel: "Make organizer", danger: false }).then(function (ok) {
      if (!ok) return;
      save({ send: () => handOverCrew(_cr._dbId, clid), couldnt: "hand the crew over", done: () => { showToast(_first + " is now the organizer"); sendCrewMsg(cid, _first + " is now the organizer of this crew."); } });
    });
  };

  /* REMOVING SOMEONE IS A VOTE OF THE CREW, and only for someone who is IN (0590, owner 2026-12-02: "once they have
     declared they are in, that is where you can vote to remove"). The first vote is the proposal; at a majority of
     the confirmed members other than them, the database removes them. `undo` takes your own vote back. A crew that
     is not stored counts the same way on this device. */
  const crewRemoveMember = (cid, clid, undo) => {
    const _rc = crews.find(c => c.id === cid);
    if (!_rc) return;
    const _prev = _rc.removeVotes || {};
    const _cur = (_prev[clid] || []).filter(v => v !== 0);
    const _next = { ..._prev, [clid]: undo ? _cur : _cur.concat([0]) };
    if (!_next[clid].length) delete _next[clid];
    setCrews(p => p.map(cr => cr.id === cid ? { ...cr, removeVotes: _next } : cr));
    const _back = function () { setCrews(p => p.map(cr => cr.id === cid ? { ...cr, removeVotes: _prev } : cr)); };
    const _gone = function () {
      setCrews(p => p.map(cr => cr.id === cid ? { ...cr, members: (cr.members || []).filter(m => m.climberId !== clid), removeVotes: (function () { var rv = { ...(cr.removeVotes || {}) }; delete rv[clid]; return rv; })() } : cr));
      showToast("Removed from the crew — the crew agreed.");
    };
    if (_rc._dbId && uid) {
      if (typeof clid !== "string") { _back(); return; }
      if (undo) { save({ send: () => unvoteRemoveCrewMember(_rc._dbId, clid), couldnt: "take your vote back", undo: _back, done: () => { if (myCrewsQ.refetch) myCrewsQ.refetch(); return "Your vote is taken back."; } }); return; }
      save({ send: () => voteRemoveCrewMember(_rc._dbId, clid), couldnt: "record your vote", undo: _back, done: r => { if (r && r.removed) _gone(); else showToast(r && r.needed ? "Vote recorded — " + r.votes + " of " + r.needed + " needed to remove them." : "Vote recorded."); if (myCrewsQ.refetch) myCrewsQ.refetch(); } });
      return;
    }
    if (undo) { showToast("Your vote is taken back."); return; }
    const _ms = _rc.members || [];
    const _eligible = _ms.filter(m => m.climberId !== clid && m.status === "confirmed").length + (_ms.some(m => m.climberId === 0) ? 0 : 1);
    const _needed = Math.floor(_eligible / 2) + 1;
    if (_next[clid].length >= _needed) { _gone(); return; }
    showToast("Vote recorded — " + _next[clid].length + " of " + _needed + " needed to remove them.");
  };

  /* ---------- LEAVING ---------- */

  /* The database keeps a crew while its trip can still be reported on, and says until when: that sentence is shown
     as written. */
  const crewReportsOpen = e => e && /can be reported on until/.test(String(e.message)) ? String(e.message) : null;

  /* The organizer ends the crew for everyone. A refused delete puts it back and says so. */
  const disbandCrew = cid => {
    const _dbc = crews.find(c => c.id === cid);
    if (_dbc && !crewMeOrganizer(_dbc)) { showToast("Only the crew organizer can remove this crew."); return; }
    setCrews(p => p.filter(cr => cr.id !== cid));
    dropCrewNotifState(cid);
    if (uid && _dbc && _dbc._dbId) save({ send: () => deleteCrewRow(_dbc._dbId), couldnt: "remove that crew", undo: () => setCrews(p => p.some(cr => cr.id === cid) ? p : [_dbc, ...p]), say: crewReportsOpen });
  };

  /* Leave. For the organizer that disbands it. The crew goes from the screen at once, but "You left" waits for the
     write on a stored crew: it used to be said first, so a refused leave read as done and then as failed. */
  const leaveCrew = cid => {
    const _lvc = crews.find(c => c.id === cid);
    const _org = crewMeOrganizer(_lvc);
    const _said = _org ? "You left — the crew is disbanded for everyone" : "You left the crew — your partners can still climb together";
    setCrews(p => p.filter(cr => cr.id !== cid));
    dropCrewNotifState(cid);
    if (!(uid && _lvc && _lvc._dbId)) { showToast(_said); return; }
    save({ send: () => _org ? deleteCrewRow(_lvc._dbId) : removeCrewMember(_lvc._dbId, uid), couldnt: _org ? "disband that crew" : "leave that crew", undo: () => setCrews(p => p.some(cr => cr.id === cid) ? p : [_lvc, ...p]), say: crewReportsOpen, done: () => _said });
  };

  return { isRealUser, crewAddMember, crewInviteMany, crewWithdrawInvite, acceptJoin, declineJoin, crewMakeOrganizer, crewRemoveMember, disbandCrew, leaveCrew };
}
