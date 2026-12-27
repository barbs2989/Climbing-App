// lib/useCommentThreads.js — every comment thread the screen in front of the climber can show, and the seven
// things a climber can do to a comment (post, reply, edit, delete, a moderator's removal, like, react).
//
// WHICH THREADS ARE READ. One read fetches the threads of whatever is open: the open climb (its page, its tabs,
// each pitch, each photo), the open group's posts, the open event and the events you are going to today or
// tomorrow, the area being browsed, and the open trip report. A thread whose id is in none of these lists is never
// fetched, so its stored comments would show as "no one has posted": a new kind of thread adds its ids here.
//
// TWO PATHS. With a database and someone signed in, a comment is a row (migration 0065): a change is drawn at once
// in the cached thread and put back if the write fails. A signed-out reader on a build with a database sees the
// real comments, read-only. A build with no database keeps comments in `localComments`, in this tab only.
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26, the third piece of App's state to get its own file; the code is
// the same. The guards still read it as App's text (MOVED in scripts/lib/guard-sources.mjs), which is why this
// file has exactly one `export default function` and every import on one line.
import { useMemo, useState } from "react";
import { USE_DB } from "./supabase";
import { useComments, addComment as dbAddComment, editComment as dbEditComment, deleteComment as dbDeleteComment, setCommentLike, setCommentReaction, removeGroupComment } from "./db";
import { patchQueries } from "./queryClientRef";
import { daysUntil, pubName } from "../ClimbMatchCore.jsx";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   sessionRestoring: boolean,
 *   selRoute: any,
 *   openGroupId: any,
 *   groupPostsAll: Record<string, any[]>,
 *   openEvent: any,
 *   eventsAll: Record<string, any[]>,
 *   dbAreaCtx: any,
 *   report: any,
 *   meLive: any,
 *   showToast: (text: string, ms?: number) => void,
 *   save: (o: { send: () => Promise<unknown>, couldnt: string, done?: () => void, undo?: () => void }) => Promise<unknown>,
 * }} o  The first nine say what is open (a climb, a group, an event, an area, a trip report) and who is reading;
 *       meLive is the reader's own profile, drawn on a comment while it is still sending.
 */
export default function useCommentThreads(o) {
  const { uid, sessionRestoring, selRoute, openGroupId, groupPostsAll, openEvent, eventsAll, dbAreaCtx, report, meLive, showToast, save } = o;

  /* Comments on a build with no database (worktrees, offline demo). App clears it when the account changes. */
  const [localComments, setLocalComments] = useState(/** @type {any[]} */ ([]));

  /* THE OPEN CLIMB: its own thread, one per tab, one per pitch and one per photo. */
  const commentTargets = useMemo(function () {
    if (!selRoute) return [];
    var b = selRoute.id;
    var t = [b, b + "__conditions", b + "__planner", b + "__partners", b + "__safety"];
    (selRoute.pitchDetail || []).forEach(function (p, i) {
      t.push(b + "_pitch_" + (p.n != null ? p.n : (p.pitch != null ? p.pitch : i + 1)));
    });
    var seenPh = {};
    (selRoute.activity || []).flatMap(function (a) { return a.photos || []; }).concat(selRoute.photos || []).forEach(function (u) {
      if (u && !seenPh[u]) { seenPh[u] = 1; t.push(b + "__photo__" + u); }
    });
    return t;
  }, [selRoute]);

  /* THE OPEN GROUP: one thread per post. */
  const gpCommentTargets = openGroupId ? (groupPostsAll[openGroupId] || []).map(function (po) { return "gp_" + po.id; }) : [];

  /* EVENT THREADS (0621): the open event's, and every event you're going to that is today or tomorrow -- the bell
     tells you about a new message from the day before. Only stored events have one. */
  const geCommentTargets = useMemo(function () {
    var t = [];
    if (openEvent && /^[0-9a-f-]{36}$/i.test(String(openEvent.id))) t.push("ge_" + openEvent.id);
    Object.keys(eventsAll).forEach(function (g) {
      (eventsAll[g] || []).forEach(function (ev) {
        if (!ev._db || (ev.going || []).indexOf(0) < 0) return;
        var du = daysUntil(ev.date);
        if (du === 0 || du === 1) { var k = "ge_" + ev.id; if (t.indexOf(k) < 0) t.push(k); }
      });
    });
    return t;
  }, [openEvent, eventsAll]);

  /* AREA comments. `commentTargets` returns [] with no route selected, so while a climber is browsing areas
     nothing would be fetched; the area's own id is added here. A country or a state is too broad to discuss.
     WHERE it shows is DbAreaBrowser's call: RoutesTab hands the thread in as `areaDiscussion` and the browser draws
     it on the area page only, not under the Map (owner 2026-11-11). */
  const areaCommentTargets = (dbAreaCtx && dbAreaCtx.id && !["world", "country", "state"].includes(dbAreaCtx.areaType)) ? [dbAreaCtx.id] : [];

  /* The OPEN trip report's thread (TripReport's own commentTargetId): no list above held a tr_ id, so a report's
     stored comments never loaded, for anyone. */
  const reportCommentTargets = report ? ["tr_" + (report._dbId || (report.routeId + "_" + report.date + "_" + (report.user || "")))] : [];

  const dbComments = useComments(
    commentTargets.concat(gpCommentTargets).concat(areaCommentTargets).concat(reportCommentTargets).concat(geCommentTargets),
    /* every PHOTO thread on the open route, whatever photos its page draws (lib/db-comments.js fetchComments) */
    selRoute ? [selRoute.id + "__photo__"] : []
  );

  /* App's `uid` is already null on a build with no database, so "signed in" here always means "rows are written". */
  const cmUid = uid || null;
  const cmOn = !!cmUid;
  const commentsUnavailable = !!(USE_DB && dbComments && dbComments.isError);

  /* WHAT EVERY THREAD IS TOLD: may this reader post (signed in, or a build with no database), what a signed-out
     reader is told (nothing while the session is still being restored, or a signed-in climber flashes the guest
     view), and whether the read failed or has not answered (neither is "no one has posted"). */
  const threadAccess = {
    canPost: !USE_DB || cmOn,
    signedOutText: sessionRestoring ? "" : "Sign in to add a comment.",
    unavailable: commentsUnavailable,
    loading: !!(USE_DB && dbComments && dbComments.isLoading),
  };

  /* comment id -> liked or not: only the tap that has not round-tripped yet. A like is a row keyed by
     (comment, climber) (migration 0564), so the server says which comments YOU liked and it survives a reload. */
  const [cmLikes, setCmLikes] = useState(/** @type {Record<string, boolean>} */ ({}));
  /* comment id -> your reaction, or null for "cleared": again only the tap that has not round-tripped. A reaction
     IS a row keyed by (comment, climber) (migration 0096), so the server is the truth; this is dropped as soon as
     the refetch lands. */
  const [cmReacts, setCmReacts] = useState(/** @type {Record<string, string | null>} */ ({}));

  /* THE LIST THE SCREENS DRAW, one of three:
     - signed out, with a database: the REAL comments, read-only (owner, 2026-12-09: real discussion was invisible
       to anyone not signed in, who saw the seed instead);
     - signed in: the rows, each marked as yours or not, with your not-yet-saved like or reaction laid over it;
     - no database: the comments kept in this tab. */
  const comments = (USE_DB && !cmOn)
    ? (dbComments.data || []).map(function (c) {
      return Object.assign({}, c, { name: c.name || c.authorName, avatar: c.avatar || c.authorAvatar, mine: false, likedByMe: false, myReaction: null });
    })
    : cmOn
      ? (dbComments.data || []).map(function (c) {
        var m = Object.assign({}, c, { name: c.name || c.authorName, avatar: c.avatar || c.authorAvatar, mine: c.userId === cmUid });
        var srvLiked = (c.likedBy || []).indexOf(cmUid) >= 0;
        m.likedByMe = srvLiked;
        if (cmLikes[c.id] != null && cmLikes[c.id] !== srvLiked) {
          m.likedByMe = cmLikes[c.id];
          m.likes = Math.max(0, (c.likes || 0) + (cmLikes[c.id] ? 1 : -1));
        }
        m.myReaction = (cmReacts[c.id] !== undefined) ? cmReacts[c.id] : ((c.reactions || {})[cmUid] || null);
        return m;
      })
      : localComments.map(function (c) {
        return Object.assign({}, c, { myReaction: (c.reactions || {})[0] || null });
      });

  const cmRefetch = function () { try { dbComments.refetch(); } catch (e) {} };
  const cmFail = function () { showToast("Could not save your comment — check your connection and retry"); };
  const cmFailWith = function (m) { return function () { cmRefetch(); showToast(m); }; };

  /* OPTIMISTIC: a comment, an edit or a delete is drawn the moment it is tapped, in the cached thread itself, and
     put back if the write fails. `cmPatch` changes every cached read that holds thread `tid` (every one, when tid
     is null) and returns the function that puts them back. */
  const cmPatch = function (tid, fn) {
    return patchQueries(["comments"], function (d, k) {
      return Array.isArray(d) && (tid == null || String(k[1] || "").split("|").indexOf(String(tid)) >= 0) ? fn(d) : d;
    });
  };

  /* A just-sent comment is `pending` (no real id yet): it reads "Sending…" and nothing can be done to it until the
     refetch hands it one. */
  const cmIsPending = function (id) {
    if (String(id).indexOf("pending-") !== 0) return false;
    showToast("Still sending that comment — try again in a moment.");
    return true;
  };

  const cmSend = function (tid, txt, parentId) {
    var undo = cmPatch(tid, function (d) {
      return d.concat([{ id: "pending-" + Date.now(), targetId: tid, userId: cmUid, parentId: parentId || undefined, text: txt, edited: false, deleted: false, likes: 0, moderation: "visible", ts: new Date().toISOString(), reactions: {}, authorName: pubName(meLive), authorAvatar: meLive.avatar || null, pending: true }]);
    });
    dbAddComment(tid, cmUid, txt, parentId || null).then(cmRefetch).catch(function () { undo(); cmFail(); });
  };

  const addComment = function (tid, txt) {
    if (cmOn) { cmSend(tid, txt); return; }
    setLocalComments(function (p) { return [{ id: "cm" + Date.now(), targetId: tid, userId: 0, text: txt, ts: Date.now() }].concat(p); });
  };

  const replyComment = function (parentId, tid, txt) {
    if (cmOn) { if (cmIsPending(parentId)) return; cmSend(tid, txt, parentId); return; }
    setLocalComments(function (p) { return [{ id: "cm" + Date.now(), targetId: tid, parentId: parentId, userId: 0, text: txt, ts: Date.now() }].concat(p); });
  };

  const editComment = function (id, txt) {
    var edited = function (list) { return list.map(function (c) { return c.id === id ? Object.assign({}, c, { text: txt, edited: true }) : c; }); };
    if (cmOn) {
      if (cmIsPending(id)) return;
      var undo = cmPatch(null, edited);
      save({ send: () => dbEditComment(id, txt), couldnt: "save your edit", undo: () => { undo(); }, done: cmRefetch });
      return;
    }
    setLocalComments(edited);
  };

  /* A comment with replies is emptied and marked deleted, so the thread under it survives; one with none goes. */
  const deleteComment = function (id) {
    var removed = function (list) {
      var hasReplies = list.some(function (c) { return c.parentId === id; });
      return hasReplies
        ? list.map(function (c) { return c.id === id ? Object.assign({}, c, { deleted: true, text: "" }) : c; })
        : list.filter(function (c) { return c.id !== id; });
    };
    if (cmOn) {
      if (cmIsPending(id)) return;
      var undo = cmPatch(null, removed);
      save({ send: () => dbDeleteComment(id), couldnt: "delete your comment", undo: () => { undo(); }, done: cmRefetch });
      return;
    }
    setLocalComments(removed);
  };

  /* A group's organizer or moderator takes down someone else's comment in their group (0258's
     remove_group_comment). Emptied and marked deleted, like an author's own delete of a comment with replies. */
  const modRemoveComment = function (id) {
    var emptied = function (list) { return list.map(function (c) { return c.id === id ? Object.assign({}, c, { deleted: true, text: "" }) : c; }); };
    if (cmOn) {
      var undo = cmPatch(null, emptied);
      save({ send: () => removeGroupComment(id), couldnt: "remove that comment", undo: () => { undo(); }, done: cmRefetch });
      return;
    }
    setLocalComments(emptied);
  };

  /* Like and its count respond at once from `cmLikes`; the entry is dropped once the refetch lands (or the write
     fails, which is also said). */
  const likeComment = function (id) {
    if (cmOn) {
      if (cmIsPending(id)) return;
      var cur = comments.find(function (c) { return c.id === id; }) || {};
      var nowLiked = !cur.likedByMe;
      var drop = function () { setCmLikes(function (p) { var n = Object.assign({}, p); delete n[id]; return n; }); };
      setCmLikes(function (m) { var n = Object.assign({}, m); n[id] = nowLiked; return n; });
      setCommentLike(id, cmUid, nowLiked)
        .then(function () { Promise.resolve().then(function () { return dbComments.refetch(); }).catch(function () {}).then(drop); })
        .catch(function () { drop(); cmFailWith("Couldn’t save your like — try again.")(); });
      return;
    }
    setLocalComments(function (p) {
      return p.map(function (c) { return c.id === id ? Object.assign({}, c, { likedByMe: !c.likedByMe, likes: (c.likes || 0) + (c.likedByMe ? -1 : 1) }) : c; });
    });
  };

  /* Reactions are a real join table, so the toggle is set/clear rather than +1/-1 and there is no local number to
     keep in step. Tapping the reaction you already left clears it; tapping a different one replaces it, because
     one climber holds at most one reaction per comment. */
  const reactComment = function (id, key) {
    if (cmOn) {
      if (cmIsPending(id)) return;
      var cur = comments.find(function (c) { return c.id === id; }) || {};
      var next = (cur.myReaction === key) ? null : key;
      var forget = function () { setCmReacts(function (m) { var n = Object.assign({}, m); delete n[id]; return n; }); };
      setCmReacts(function (m) { var n = Object.assign({}, m); n[id] = next; return n; });
      save({ send: () => setCommentReaction(id, cmUid, next), couldnt: "save your reaction", undo: () => { forget(); }, done: function () { forget(); cmRefetch(); } });
      return;
    }
    setLocalComments(function (p) {
      return p.map(function (c) {
        if (c.id !== id) return c;
        var r = Object.assign({}, c.reactions || {});
        if (r[0] === key) delete r[0]; else r[0] = key;
        return Object.assign({}, c, { reactions: r });
      });
    });
  };

  return { comments, threadAccess, commentsUnavailable, areaCommentTargets, cmRefetch, setLocalComments, addComment, replyComment, editComment, deleteComment, modRemoveComment, likeComment, reactComment };
}
