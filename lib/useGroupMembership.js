// lib/useGroupMembership.js — getting into a group and out of one: join, ask to join, take the request back, answer
// an invite, leave; and the words on the one button that does all of it.
//
// ONE BUTTON (`groupJoinTap`), on a group's card and on its own page. What a tap does depends on where you stand:
//   you run it          nothing; Group settings is where a group is deleted
//   you are in          asks, then leaves
//   you have asked      asks, then takes the request back
//   you were invited    answers the invite
//   otherwise           the group's own door (groupJoinPath): invite only, ask first, or open
// `groupJoinBtnLabel` names the door that tap opens, so the two are kept side by side here.
//
// A group with rules or questions opens a sheet first (`setJoinAsk`); the sheet then calls the matching "…Agreeing"
// function or `sendGroupJoinRequest`, which answer true once the database has agreed.
//
// This file holds no state: the groups you are in, the ones you asked to join and the member lists live in App,
// which hands in the values and their setters. Moved out of App (ClimbMatch.jsx) on 2026-12-26; the code is the
// same. The guards still read it as App's text (MOVED in scripts/lib/guard-sources.mjs), which is why this file has
// exactly one `export default function` and every import on one line.
import { useRef } from "react";
import { joinGroupRow, joinGroupViaRpc, leaveGroupRow, requestToJoinGroup, withdrawGroupJoinRequest, acceptGroupInvite, removeGroupMember } from "./db";
import { askConfirm } from "./ConfirmSheet.jsx";
import { groupJoinPath, groupVisOf } from "./groupRules.js";
import { patchQueries } from "./queryClientRef";
import { isConnectionFailure } from "./save.js";
import { tx } from "./tapWords.js";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   joinedGroups: any[],
 *   setJoinedGroups: (fn: (ids: any[]) => any[]) => void,
 *   pendingGroups: any[],
 *   setPendingGroups: (fn: (ids: any[]) => any[]) => void,
 *   setGroupMembers: (fn: (members: Record<string, any[]>) => Record<string, any[]>) => void,
 *   setGroupMods: (fn: (mods: Record<string, any[]>) => Record<string, any[]>) => void,
 *   groupVis: Record<string, string>,
 *   groupReqsAll: any[],
 *   setJoinAsk: (ask: { mode: "accept" | "request" | "join", groupId: any, answers: string[], agreed: boolean, err: string, busy: boolean }) => void,
 *   myGroupsQ: any,
 *   myGroupInvitesQ: any,
 *   showToast: (text: string, ms?: number) => void,
 *   save: (o: { send: () => Promise<any>, couldnt: string, done?: (result: any) => unknown, undo?: () => void, say?: (e: any) => string | null }) => Promise<{ ok: boolean }>,
 * }} o  joinedGroups and pendingGroups: ids of the groups you are in and have asked to join. groupReqsAll: the group
 *       requests and invites waiting on you. setJoinAsk: opens the rules-and-questions sheet.
 */
export default function useGroupMembership(o) {
  const { uid, joinedGroups, setJoinedGroups, pendingGroups, setPendingGroups, setGroupMembers, setGroupMods, groupVis, groupReqsAll, setJoinAsk, myGroupsQ, myGroupInvitesQ, showToast, save } = o;

  /* ---------- ASKING TO JOIN ---------- */

  /* Take your request back. `_groupBusy` holds the groups with a withdrawal in flight, so a double tap sends one. */
  const _groupBusy = useRef(new Set());
  const withdrawGroupReq = (cl) => {
    if (_groupBusy.current.has(cl.id)) return;
    askConfirm({ title: "Withdraw your request to join " + cl.name + "?", confirmLabel: "Withdraw" }).then(function (ok) {
      if (!ok) return;
      setPendingGroups(function (p) { return p.filter(function (x) { return x !== cl.id; }); });
      if (uid && cl._db) {
        _groupBusy.current.add(cl.id);
        save({ send: () => withdrawGroupJoinRequest(cl.id, uid), couldnt: "withdraw that request", undo: () => { setPendingGroups(function (p) { return p.indexOf(cl.id) >= 0 ? p : p.concat([cl.id]); }); myGroupsQ.refetch && myGroupsQ.refetch(); }, done: function () { myGroupsQ.refetch && myGroupsQ.refetch(); } })
          .finally(function () { _groupBusy.current.delete(cl.id); });
        return;
      }
    });
  };

  const sendGroupJoinRequest = (cl, answers, agreed) => {
    setPendingGroups(function (p) { return p.indexOf(cl.id) >= 0 ? p : p.concat([cl.id]); });
    if (uid && cl._db) return save({ send: () => requestToJoinGroup(cl.id, uid, answers || [], !!agreed), couldnt: "send that request", undo: () => { setPendingGroups(function (p) { return p.filter(function (x) { return x !== cl.id; }); }); }, done: function () { myGroupsQ.refetch && myGroupsQ.refetch(); showToast("Request sent — the organizer and moderators will review it."); } }).then(r => r.ok);
    showToast("Request sent to the organizer — you’re in once they approve it.");
    return Promise.resolve(true);
  };

  /* An OPEN group with rules is joined through join_group(), which records the agreement (0260). */
  const joinGroupAgreeing = (cl) => {
    if (!(uid && cl._db)) return Promise.resolve(false);
    return save({ send: () => joinGroupViaRpc(cl.id, [], true), couldnt: "join that group", done: function (st) { setJoinedGroups(function (p) { return p.indexOf(cl.id) >= 0 ? p : [cl.id].concat(p); }); myGroupsQ.refetch && myGroupsQ.refetch(); showToast(st === "pending" ? "Request sent — the organizer and moderators will review it." : "Joined " + cl.name); } }).then(r => r.ok);
  };

  /* ---------- ANSWERING AN INVITE ---------- */
  /* A GROUP INVITE IS ANSWERED HERE, whichever screen it is answered on (Requests, the group's own page).
     OPTIMISTIC, as a crew invite is: the card leaves on the tap, so a second tap cannot send the answer twice and
     toast that the invite "may have been withdrawn" over the join that just worked; the undo puts it back. */

  const _dropGroupInvite = (gid) => patchQueries(["my-group-invites", uid], function (d) { return Array.isArray(d) ? d.filter(function (r) { return r.groupId !== gid; }) : d; });
  const _groupInviteRead = () => { myGroupInvitesQ.refetch && myGroupInvitesQ.refetch(); return Promise.resolve(myGroupsQ.refetch && myGroupsQ.refetch()); };

  const acceptInvite = (cl, agreed) => {
    if (!uid) return Promise.resolve(false);
    var _undo = _dropGroupInvite(cl.id);
    return save({ send: () => acceptGroupInvite(cl.id, uid, agreed), undo: _undo, couldnt: "accept that invite", say: e => isConnectionFailure(e) ? null : "Couldn’t accept that invite — it may have been withdrawn.", done: function () { _groupInviteRead(); } }).then(r => r.ok);
  };
  const acceptInviteAgreeing = (cl) => acceptInvite(cl, true);

  /* a group with rules asks for the agreement first, in the same write as the join (0260) */
  const answerGroupInvite = (cl, rules) => {
    if (!uid) return;
    if ((rules || []).length) { setJoinAsk({ mode: "accept", groupId: cl.id, answers: [], agreed: false, err: "", busy: false }); return; }
    acceptInvite(cl, false);
  };

  const declineGroupInvite = (cl) => {
    if (!uid) return;
    var _undo = _dropGroupInvite(cl.id);
    save({ send: () => removeGroupMember(cl.id, uid), undo: _undo, couldnt: "decline that invite", say: e => isConnectionFailure(e) ? null : "That invite is no longer open.", done: function () { _groupInviteRead(); } });
  };

  /* The invite waiting on you for one group, or null. */
  const groupInviteFor = (gid) => groupReqsAll.find(function (r) { return r.type === "invite" && r.groupId === gid; }) || null;

  /* ---------- THE BUTTON ---------- */

  /* Two rules worth knowing. LEAVING DROPS WHAT MEMBERSHIP GAVE YOU: the remove and invite controls used to stay on
     a group you had left. And THE OWNER CANNOT LEAVE: a group with no owner can no longer be managed by anyone (0258
     refuses that delete), so the owner is pointed at Group settings, where a group can be deleted. */
  const groupJoinTap = (cl) => {
    var joined = joinedGroups.indexOf(cl.id) >= 0;
    var pend = pendingGroups.indexOf(cl.id) >= 0;
    if (joined) {
      if (cl._db ? (!!uid && cl.ownerId === uid) : (cl.ownerId === 0)) { showToast("You run this group, so you can’t leave it — you can delete it from Group settings.", 3600); return; }
      askConfirm({ title: "Leave " + cl.name + "?", confirmLabel: "Leave" }).then(function (ok) {
        if (!ok) return;
        if (uid && cl._db) { save({ send: () => leaveGroupRow(cl.id, uid), couldnt: "leave that group", undo: () => { setJoinedGroups(function (p) { return p.indexOf(cl.id) >= 0 ? p : [cl.id].concat(p); }); }, done: function () { myGroupsQ.refetch && myGroupsQ.refetch(); } }); }
        setJoinedGroups(function (p) { return p.filter(function (x) { return x !== cl.id; }); });
        setGroupMembers(function (m) { var arr = (m[cl.id] || cl.memberIds || []).filter(function (x) { return x !== 0; }); var n = Object.assign({}, m); n[cl.id] = arr; return n; });
        if (!cl._db) setGroupMods(function (m) { var n = Object.assign({}, m); n[cl.id] = (m[cl.id] || cl.moderatorIds || []).filter(function (x) { return x !== 0; }); return n; });
        if (!uid || !cl._db) showToast("Left " + cl.name + (uid ? " on this device (example group)" : " on this device — sign in to keep it"));
      });
      return;
    }
    if (pend) { withdrawGroupReq(cl); return; }
    /* INVITED: Join answers the invite. It used to say "a moderator has to invite you" to a climber one had invited,
       and an open group's Join tried to write a second row beside the invite and failed. */
    var _gi = groupInviteFor(cl.id);
    if (_gi) { answerGroupInvite(cl, _gi.rules); return; }
    var _path = groupJoinPath(cl, groupVisOf(cl, groupVis));
    /* Only an organizer or moderator can invite (0178's "invite by manager"); this used to say "a member". */
    if (_path === "invite") { showToast("“" + cl.name + "” is invite only — its organizer or a moderator has to invite you."); return; }
    var _rules = (cl.rules || []).length > 0;
    if (_path === "request") {
      if ((cl.joinQuestions || []).length || _rules) { setJoinAsk({ mode: "request", groupId: cl.id, answers: (cl.joinQuestions || []).map(function () { return ""; }), agreed: false, err: "", busy: false }); return; }
      sendGroupJoinRequest(cl, [], false);
      return;
    }
    if (_rules && cl._db) { setJoinAsk({ mode: "join", groupId: cl.id, answers: [], agreed: false, err: "", busy: false }); return; }
    /* An open door: in at once. */
    setJoinedGroups(function (p) { return p.indexOf(cl.id) >= 0 ? p : [cl.id].concat(p); });
    /* your row in a stored group is your uid; a bare 0 there drew a second you, named "A climber" */
    var _me = uid && cl._db ? uid : 0;
    setGroupMembers(function (m) { var arr = (m[cl.id] || cl.memberIds || []).slice(); if (arr.indexOf(_me) < 0) arr = arr.concat([_me]); var n = Object.assign({}, m); n[cl.id] = arr; return n; });
    if (uid && cl._db) { save({ send: () => joinGroupRow(cl.id, uid), couldnt: "join that group", undo: () => { setJoinedGroups(function (p) { return p.filter(function (x) { return x !== cl.id; }); }); setGroupMembers(function (m) { var n = Object.assign({}, m); delete n[cl.id]; return n; }); }, done: function () { myGroupsQ.refetch && myGroupsQ.refetch(); } }); }
    if (!uid || !cl._db) showToast("Joined " + cl.name + (uid ? " on this device (example group)" : " on this device — sign in to keep it"));
  };

  /* The label on that button. `long` is the group page's wide button. A trust group and a private group used to read
     "Join" and then refuse or turn into a request; the label now names the door the tap actually opens. */
  const groupJoinBtnLabel = (cl, long) => {
    var joined = joinedGroups.indexOf(cl.id) >= 0;
    if (joined) return (cl._db ? (!!uid && cl.ownerId === uid) : (cl.ownerId === 0)) ? (long ? "✓ You run this group" : "✓ Yours") : (long ? tx("✓ Joined — tap to leave") : "✓ Joined");
    if (pendingGroups.indexOf(cl.id) >= 0) return long ? tx("Requested · tap to withdraw") : "Requested · undo";
    if (groupInviteFor(cl.id)) return long ? "✓ Accept invite" : "✓ Accept";
    var _p = groupJoinPath(cl, groupVisOf(cl, groupVis));
    return _p === "invite" ? "Invite only" : _p === "request" ? (long ? "Request to join" : "Request") : (long ? "Join group" : "Join");
  };

  return { withdrawGroupReq, sendGroupJoinRequest, joinGroupAgreeing, acceptInviteAgreeing, answerGroupInvite, declineGroupInvite, groupJoinTap, groupJoinBtnLabel };
}
