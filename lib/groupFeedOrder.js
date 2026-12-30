// lib/groupFeedOrder.js — which of a group's posts the Discussion tab shows, and in what order.
//
// Pure: posts and comments in, lists out. Moved out of App (ClimbMatch.jsx) on 2026-12-26 with the group page.
import { GROUP_TOPICS } from "./groupRules.js";

/** When a post was written, in ms; 0 when it has no readable date. */
function postTime(po) {
  var t = po.createdAt ? Date.parse(po.createdAt) : po.date ? Date.parse(po.date + "T12:00:00") : NaN;
  return isNaN(t) ? 0 : t;
}

/**
 * @param {{
 *   posts: any[],
 *   comments: any[],
 *   isHidden: (post: any) => boolean,
 *   topic: string | null,
 *   sort: string,
 * }} o  isHidden: a post by a climber you blocked. topic: the topic chip picked, if any.
 *       sort: "new" | "activity" | anything else, which is "Most relevant".
 */
export default function groupFeedOrder(o) {
  const { posts, comments, isHidden, topic, sort } = o;

  const shown = posts.filter(function (po) { return !isHidden(po); });

  /* TOPICS (0260): only the topics this group's posts actually use are offered, and a filter left over from another
     group falls back to all. */
  const presentTopics = GROUP_TOPICS.filter(function (t) {
    return shown.some(function (po) { return po.topic === t.k; });
  });
  const topicInForce = presentTopics.some(function (t) { return t.k === topic; }) ? topic : null;
  const visible = shown.filter(function (po) { return !topicInForce || po.topic === topicInForce; });

  /* COMMENTS PER POST, read once: the card's count and two of the three sorts. A deleted comment's tombstone is not
     a comment. Only the OPEN group's comments are fetched, which is the only place this runs. */
  const commentsByPost = {};
  comments.forEach(function (c) {
    if (!c || c.deleted || typeof c.targetId !== "string" || c.targetId.indexOf("gp_") !== 0) return;
    (commentsByPost[c.targetId] = commentsByPost[c.targetId] || []).push(c);
  });
  const commentsOf = function (po) { return commentsByPost["gp_" + po.id] || []; };

  /* A local comment's ts is a number and a stored one an ISO string, so both are parsed. */
  const lastActivity = function (po) {
    return commentsOf(po).reduce(function (m, c) {
      var t = typeof c.ts === "number" ? c.ts : Date.parse(c.ts);
      return t > m ? t : m;
    }, postTime(po));
  };

  /* THE THREE SORTS, Facebook's. New posts: when it was posted. Recent activity: its newest comment, else when it was
     posted. Most relevant: reactions plus comments (a comment counts twice) over the post's age in days, so a busy
     post rises and an old one sinks. Pinned posts sit above all three. */
  const relevance = function (po) {
    var ageDays = Math.max(0, (Date.now() - postTime(po)) / 864e5);
    var interest = 1 + Object.keys(po.reactions || {}).length + 2 * commentsOf(po).length;
    return interest / Math.pow(ageDays + 2, 1.5);
  };
  const sortKey = sort === "activity" ? lastActivity : sort === "new" ? postTime : relevance;

  const pinnedPosts = visible
    .filter(function (po) { return po.pinned; })
    .sort(function (a, b) { return (b.pinnedAt || 0) - (a.pinnedAt || 0); });
  const restPosts = visible
    .filter(function (po) { return !po.pinned; })
    .sort(function (a, b) { return sortKey(b) - sortKey(a) || postTime(b) - postTime(a); });

  return { shown, presentTopics, topicInForce, pinnedPosts, restPosts, commentsOf };
}
