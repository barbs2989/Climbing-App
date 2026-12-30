// lib/useGroupPostActions.js — what you can do to a post that is already in a group: edit it, pin it, react to it,
// save it, delete it. Writing a new one is the Discussion tab's own (src/components/GroupDiscussionTab.tsx).
//
// Handlers only, no state. A real group's change shows at once, is written, and is put back if the write is refused;
// row security decides who may pin or delete. A group kept only on this device changes in memory.
//
// Moved out of App (ClimbMatch.jsx) on 2026-12-26 with the group page. The guards still read it as App's text (MOVED
// in scripts/lib/guard-sources.mjs): exactly one `export default function`, every import on one line.
import { askConfirm } from "./ConfirmSheet.jsx";
import { deleteGroupPost, setGroupPostReaction, setGroupPostSaved, updateGroupPost } from "./db";
import { patchQueries } from "./queryClientRef";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   cl: any,
 *   posts: any[],
 *   groupFeedQ: { refetch?: () => unknown },
 *   myPostSavesQ: { refetch?: () => unknown },
 *   groupSavedPosts: Array<string | number>,
 *   setGroupSavedPosts: (f: (p: any[]) => any[]) => void,
 *   setGroupPosts: (f: (p: Record<string, any[]>) => Record<string, any[]>) => void,
 *   setEditingGroupPostId: (id: string | number | null) => void,
 *   setEditGroupPostDraft: (text: string) => void,
 *   save: (o: { send: () => Promise<unknown>, couldnt: string, done?: () => void, undo?: () => void }) => unknown,
 * }} o  cl: the open group. posts: its posts, as the page reads them.
 */
export default function useGroupPostActions(o) {
  const { uid, cl, posts, groupFeedQ, myPostSavesQ, groupSavedPosts, setGroupSavedPosts, setGroupPosts, setEditingGroupPostId, setEditGroupPostDraft, save } = o;

  /* `change` takes the post and returns it as it should be. In a real group each difference becomes the write it is
     (text, pin, my reaction) and the feed is read again. */
  const updatePost = function (pid, change) {
    if (!cl._db) {
      setGroupPosts(function (p) {
        return Object.assign({}, p, { [cl.id]: (p[cl.id] || []).map(function (po) { return po.id === pid ? change(po) : po; }) });
      });
      return;
    }
    var was = posts.find(function (po) { return po.id === pid; });
    if (!was || !uid) return;
    var now = change(was);
    /* key 0 is you: lib/useGroupFeeds.js files your own reaction there */
    var myReactionWas = (was.reactions || {})[0] || null;
    var myReaction = (now.reactions || {})[0] || null;
    var textChanged = now.text !== was.text;
    var pinChanged = !!now.pinned !== !!was.pinned;
    var pinnedAt = now.pinned ? new Date().toISOString() : null;

    var writes = [];
    if (textChanged) writes.push(() => updateGroupPost(pid, { body: now.text, edited: true }));
    if (pinChanged) writes.push(() => updateGroupPost(pid, { pinned: !!now.pinned, pinned_at: pinnedAt }));
    if (myReactionWas !== myReaction) writes.push(() => setGroupPostReaction(pid, uid, myReaction));
    if (!writes.length) return;

    var putBack = patchQueries(["group-feed"], function (rows) {
      if (!Array.isArray(rows)) return rows;
      return rows.map(function (r) {
        if (r.id !== pid) return r;
        var reactions = (r.group_post_reactions || []).filter(function (x) { return x.user_id !== uid; });
        if (myReaction) reactions = reactions.concat([{ user_id: uid, reaction: myReaction }]);
        return Object.assign({}, r, {
          body: now.text,
          edited: textChanged ? true : r.edited,
          pinned: !!now.pinned,
          pinned_at: pinChanged ? pinnedAt : r.pinned_at,
          group_post_reactions: reactions,
        });
      });
    });
    save({
      send: () => Promise.all(writes.map(function (w) { return w(); })),
      couldnt: "save that",
      undo: () => {
        putBack();
        /* the words you typed come back in the edit box, not lost with the failed save */
        if (textChanged) { setEditGroupPostDraft(now.text); setEditingGroupPostId(pid); }
      },
      done: function () { groupFeedQ.refetch && groupFeedQ.refetch(); },
    });
  };

  /* Your one reaction to a post: picking the one you already have takes it off. */
  const reactToPost = function (pid, kind) {
    updatePost(pid, function (p) {
      var r = Object.assign({}, p.reactions || {});
      if (r[0] === kind) delete r[0]; else r[0] = kind;
      return Object.assign({}, p, { reactions: r });
    });
  };

  /* Yours, or as a moderator someone else's (0230 lets a group's managers delete any post in it). Asks first. */
  const deletePost = function (pid, isMine) {
    var gid = cl.id;
    var unsave = function () { setGroupSavedPosts(function (p) { return p.filter(function (x) { return x !== pid; }); }); };
    askConfirm(isMine ? { title: "Delete this post?", confirmLabel: "Delete post" } : { title: "Remove this post?", body: "It’s removed for everyone in the group, with its comments.", confirmLabel: "Remove post" }).then(function (ok) {
      if (!ok) return;
      if (cl._db) {
        save({
          send: () => deleteGroupPost(pid),
          couldnt: "delete that post",
          done: function () { groupFeedQ.refetch && groupFeedQ.refetch(); unsave(); },
        });
        return;
      }
      setGroupPosts(function (p) {
        return Object.assign({}, p, { [gid]: (p[gid] || []).filter(function (x) { return x.id !== pid; }) });
      });
      unsave();
    });
  };

  /* SAVED POSTS PERSIST for a real post (0260); a save made in a group on this device stays on it. `done(on, stored)`
     says which happened. */
  const toggleGroupSave = function (po, done) {
    var on = groupSavedPosts.indexOf(po.id) < 0;
    var flip = function (want) {
      setGroupSavedPosts(function (p) {
        if (!want) return p.filter(function (x) { return x !== po.id; });
        return p.indexOf(po.id) >= 0 ? p : p.concat([po.id]);
      });
    };
    flip(on);
    if (!uid || !po._db) { done && done(on, false); return; }
    save({
      send: () => setGroupPostSaved(po.id, uid, on),
      couldnt: (on ? "save" : "unsave") + " that post",
      undo: () => { flip(!on); },
      done: function () { myPostSavesQ.refetch && myPostSavesQ.refetch(); done && done(on, true); },
    });
  };

  return { updatePost, reactToPost, deletePost, toggleGroupSave };
}
