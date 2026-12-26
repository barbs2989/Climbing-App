// lib/db-comments.js — comments, their likes and reactions.
// Split out of lib/db.js (maintainability audit, 2026-11-25). Import from "./db.js", which re-exports
// every public name; import from this file only inside the lib/db-*.js domain files.
import { useQuery } from "@tanstack/react-query";
import { invalidateKeys } from "./queryClientRef";
import { supabase } from "./supabase";
import { inFilter, useLiveQuery } from "./live";

// ---------------------------------------------------------------------------
// Comments — route discussion and per-pitch beta (migration 0065).
//
// target_id is the app's existing addressing scheme, passed through unchanged:
// "<route_id>" for the route discussion, "<route_id>__planner" etc. per sub-tab,
// and "<route_id>_pitch_<n>" for one pitch. See 0065_comments.sql.
//
// Rows are returned already shaped for the Comments component: it expects
// `userId`, `ts`, `parentId`, `likedByMe`. The author's display name and avatar
// come from the joined profile, so a comment shows a real identity instead of a
// hardcoded "You".
// ---------------------------------------------------------------------------

// A `profiles` embed's PUBLIC name -- what pubName() gives in the app, for modules that read raw rows:
// the real name only if they chose to show it (show_name), else their handle, never a handle derived
// from the real name (the #1619 defect). Select `username, show_name` alongside `name` to use it.
export function publicNameOf(p, fallback) {
  if (p && p.show_name && p.name) return p.name;
  if (p && p.username) return "@" + p.username;
  return fallback || "Climber";
}

function dbCommentToCamel(row) {
  const p = row.profiles || {};
  return {
    id: row.id,
    targetId: row.target_id,
    userId: row.user_id,
    parentId: row.parent_id || undefined,
    text: row.deleted ? "" : row.text,
    edited: !!row.edited,
    deleted: !!row.deleted,
    likes: row.likes || 0,
    // 0263: "held"/"removed" rows reach only their author (RLS), who is told so beside it.
    moderation: row.moderation || "visible",
    ts: row.created_at,
    // { "<user uuid>": "<reaction key>" } — the same shape group-post reactions already
    // use, so reactionCounts() in ClimbMatchCore.jsx counts these without a translation
    // step. Absent when the row came back from a write that did not ask for the embed.
    reactions: (row.comment_reactions || []).reduce((o, r) => { o[r.user_id] = r.reaction; return o; }, {}),
    // Who liked it (migration 0564): one row per climber, so "did I like this" is read from the
    // database and survives a reload. `likes` is the count the database keeps from these rows.
    likedBy: (row.comment_likes || []).map((r) => r.user_id),
    // The PUBLIC name: the real name only if they chose to show it, else their handle -- never a handle derived
    // from the real name (the #1619 defect). Every comment reader prints this.
    authorName: publicNameOf(p),
    authorAvatar: p.avatar || null,
    authorUsername: p.username || null,
  };
}

/* PREFIXES (audit 2026-12-09): a route's PHOTO threads are "<route>__photo__<url>", one per photo, and App does not
   hold a catalog route's photo list -- its trip reports and contributed photos are read inside RouteDetail -- so it
   asked for none of them. A comment on such a photo was stored, drew as "Sending…", and vanished on the refetch.
   A prefix asks for every thread under it, whatever photos the page happens to draw. LIKE's `_` and `%` are escaped;
   rows are re-checked with startsWith all the same. */
const likePrefix = (p) => p.replace(/[\\%_]/g, (c) => "\\" + c) + "%";
export async function fetchComments(targetIds, prefixes) {
  if (!supabase) return [];
  const ids = (Array.isArray(targetIds) ? targetIds : [targetIds]).filter(Boolean);
  const pre = (prefixes || []).filter(Boolean);
  if (!ids.length && !pre.length) return [];
  const sel = () => supabase
    .from("comments")
    // Reactions ride along as an embed rather than a second round trip: a comment's rows
    // are capped at one per climber (migration 0096) so this cannot fan out.
    .select("id,target_id,user_id,parent_id,text,edited,deleted,likes,moderation,created_at,profiles!comments_user_id_fkey(name:public_name,avatar,username,show_name),comment_reactions(user_id,reaction),comment_likes(user_id)")
    .order("created_at", { ascending: true });
  const reads = await Promise.all([
    ids.length ? sel().in("target_id", ids) : { data: [], error: null },
    ...pre.map((p) => sel().like("target_id", likePrefix(p))),
  ]);
  const byId = new Map();
  reads.forEach((r, i) => {
    if (r.error) throw r.error;
    (r.data || []).forEach((row) => { if (i === 0 || row.target_id.startsWith(pre[i - 1])) byId.set(row.id, row); });
  });
  return [...byId.values()].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0)).map(dbCommentToCamel);
}

// One query per route covering every surface at once — the six mount points share
// a route, so fetching them together avoids six round trips on one page.
//
// LIVE (lib/live.js): a comment or a reaction someone else writes on any of these targets
// refetches the query, so a thread fills in while you read it. Reactions are matched by
// the comment they hang on, against the comments already held.
export const heldIds = (data, id) => Array.isArray(data) && data.some((r) => r && r.id === id);
export function useComments(targetIds, prefixes) {
  const ids = (Array.isArray(targetIds) ? targetIds : [targetIds]).filter(Boolean);
  const pre = (prefixes || []).filter(Boolean);
  const idSet = new Set(ids);
  const inScope = (t) => idSet.has(t) || pre.some((p) => typeof t === "string" && t.startsWith(p));
  return useLiveQuery({
    queryKey: ["comments", ids.slice().sort().join("|"), pre.slice().sort().join("|")],
    enabled: !!supabase && (ids.length > 0 || pre.length > 0),
    queryFn: () => fetchComments(ids, pre),
  }, [
    // With a prefix there is no server filter that covers it (Postgres Changes cannot LIKE); `match` re-checks every row.
    { table: "comments", filter: pre.length ? undefined : inFilter("target_id", ids), match: (row) => inScope(row.target_id), cached: (old, data) => heldIds(data, old.id) },
    { table: "comment_reactions", match: (row, data) => heldIds(data, row.comment_id), cached: (old, data) => heldIds(data, old.comment_id) },
    // A like moves comments.likes (0564's trigger), which the `comments` line above already hears;
    // comment_likes is not in the realtime publication, so it needs no line of its own.
  ]);
}

// Every cached reader of comments, refreshed after each write to it (check:write-readers).
// "comment-alerts" reads comments too: a reply I delete must leave the bell as it leaves the thread.
const commentsReaders = [["comments"], ["comment-alerts"]];
export async function addComment(targetId, userId, text, parentId = null) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("comments")
    .insert({ target_id: targetId, user_id: userId, text, parent_id: parentId })
    .select("id,target_id,user_id,parent_id,text,edited,deleted,likes,created_at,profiles!comments_user_id_fkey(name:public_name,avatar,username,show_name)")
    .single();
  if (error) throw error;
  invalidateKeys(commentsReaders);
  return dbCommentToCamel(data);
}

export async function editComment(id, text) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("comments").update({ text, edited: true }).eq("id", id)
    .select("id,target_id,user_id,parent_id,text,edited,deleted,likes,created_at,profiles!comments_user_id_fkey(name:public_name,avatar,username,show_name)")
    .single();
  if (error) throw error;
  invalidateKeys(commentsReaders);
  return dbCommentToCamel(data);
}

// A leaf is hard-deleted. A comment with replies is emptied and marked `deleted` instead (its
// author cannot delete other climbers' replies); the thread draws the replies and nothing for
// that row (owner, 2026-11-19: no "Comment deleted" line; 2026-11-23: the replies stay).
// Mirrors the in-memory version.
export async function deleteComment(id) {
  if (!supabase) return null;
  const { count, error: cErr } = await supabase
    .from("comments").select("id", { count: "exact", head: true }).eq("parent_id", id);
  if (cErr) throw cErr;
  if ((count || 0) > 0) {
    const { error } = await supabase
      .from("comments").update({ deleted: true, text: "" }).eq("id", id);
    if (error) throw error;
    invalidateKeys(commentsReaders);
    return { id, tombstoned: true };
  }
  const { error } = await supabase.from("comments").delete().eq("id", id);
  if (error) throw error;
  invalidateKeys(commentsReaders);
  return { id, tombstoned: false };
}

// Like or unlike one comment as this climber (migration 0564). The like IS a row keyed by
// (comment, climber), and the database moves comments.likes from the rows, so no client sends a
// number. This used to update comments.likes directly, which RLS refuses on anyone else's
// comment: every like on another climber's comment failed.
export async function setCommentLike(commentId, userId, liked) {
  if (!supabase) return null;
  if (liked) {
    // ignoreDuplicates: a second tap racing the first is a no-op, not a primary-key error.
    const { error } = await supabase.from("comment_likes")
      .upsert({ comment_id: commentId, user_id: userId }, { onConflict: "comment_id,user_id", ignoreDuplicates: true });
    if (error) throw error;
  } else {
    const { error } = await supabase.from("comment_likes").delete()
      .eq("comment_id", commentId).eq("user_id", userId);
    if (error) throw error;
  }
  invalidateKeys(commentsReaders);
  return true;
}

// Set, change, or clear this climber's reaction on one comment (migration 0096). Unlike
// `likes` above there is no counter to move: the row IS the reaction, so the count every
// reader sees is derived from rows and a client cannot inflate it.
//
// `reaction` of null clears — that is the UI's tap-the-one-you-already-gave toggle, and it
// is a delete rather than a third state so an aggregate never has to interpret an empty row.
export async function setCommentReaction(commentId, userId, reaction) {
  if (!supabase) return null;
  if (!reaction) {
    const { error } = await supabase.from("comment_reactions").delete()
      .eq("comment_id", commentId).eq("user_id", userId);
    if (error) throw error;
    return true;
  }
  // (comment_id, user_id) is the primary key, so changing your mind is an upsert on that
  // key rather than an insert that would collide with the reaction you already left.
  const { data, error } = await supabase.from("comment_reactions")
    .upsert({ comment_id: commentId, user_id: userId, reaction }, { onConflict: "comment_id,user_id" })
    .select().single();
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// REPLY ALERTS (owner, 2026-12-02: "discussion section for the whole app and being better"). A question asked in a
// thread used to sit unseen: nothing told its author someone answered, nor told a climber someone @mentioned them
// (notifyMentions only toasted the WRITER). These are DERIVED from `comments` rows, like every other entry in the
// bell — there is no notifications table and there must not be one (memory: notifications-are-derived-not-stored).
//
// Three kinds, newest first, each comment counted once (reply > mention > thread):
//   reply   — someone answered a comment of mine;
//   mention — someone wrote my @handle (or my @First name, when I show my real name and they are a friend of mine:
//             a first name alone is not unique, so a stranger's "@Sam" is not taken to mean me);
//   thread  — someone posted in a thread I posted in AFTER I did, or on my own group post or trip report.
// Only the last 30 days, never my own, never a deleted one. RLS decides what I can read (a group post's thread
// only if I am in the group). Blocked authors are dropped by the caller, which holds the block list.
// ---------------------------------------------------------------------------
const ALERT_DAYS = 30;
const ALERT_COLS = "id,target_id,user_id,parent_id,text,created_at,profiles!comments_user_id_fkey(name:public_name,username,show_name)";
const chunks = (xs, n) => { const out = []; for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, n + i)); return out; };
async function inChunks(build, ids) {
  const rows = [];
  for (const part of chunks(ids, 100)) {
    const { data, error } = await build(part);
    if (error) throw error;
    rows.push(...(data || []));
  }
  return rows;
}

/* Which page a thread lives on, read off its target id (the addressing scheme in the header above). */
export function commentThreadOf(targetId) {
  const t = String(targetId || "");
  if (t.startsWith("gp_")) return { kind: "group", postId: t.slice(3) };
  if (t.startsWith("tr_")) return { kind: "report", reportId: t.slice(3) };
  const ph = t.indexOf("__photo__");
  if (ph > 0) return { kind: "place", id: t.slice(0, ph), sub: "photos" };
  const pi = t.search(/_pitch_[^_]+$/);
  if (pi > 0) return { kind: "place", id: t.slice(0, pi), sub: "planner" };
  const leg = t.match(/^(.*)__(planner|partners|safety|conditions)$/);
  if (leg) return { kind: "place", id: leg[1], sub: "overview" };
  return { kind: "place", id: t, sub: "overview" };
}

const mentionRe = (tok) => new RegExp("(^|[^A-Za-z0-9_])@" + tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-z0-9_])", "i");

/* A thread's KEY for "a thread I am in": a route's old per-tab threads (`<id>__planner` …) are the one Discussion now
   (lib/routeThread.js), so a comment I left on the old Plan thread puts me in `<id>`, where new comments go. */
function threadKey(targetId) {
  const at = commentThreadOf(targetId);
  return at.kind === "place" && at.sub === "overview" ? at.id : String(targetId);
}
const LEGACY_LEGS = ["__planner", "__partners", "__safety", "__conditions"];

/* Markdown off BEFORE the cut, so the quote shows words, never half a [link](…), and says "…" only when it was cut. */
function plainSnippet(text) {
  const plain = String(text || "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_~`>#]/g, "").replace(/\s+/g, " ").trim();
  /* `full` is the comment itself, for the row once it is opened (lib/notifParts.js); a very long one stops at 600. */
  const full = plain.length > 600 ? plain.slice(0, 600).replace(/\s+\S*$/, "") + "…" : plain;
  return plain.length > 80 ? { snippet: plain.slice(0, 80).replace(/\s+\S*$/, ""), truncated: true, full } : { snippet: plain, truncated: false, full };
}

export async function fetchCommentAlerts(uid, me) {
  if (!supabase || !uid) return [];
  const since = new Date(Date.now() - ALERT_DAYS * 86400000).toISOString();
  const handle = me && me.username ? String(me.username).replace(/^@/, "") : "";
  const first = me && me.showName && me.name ? String(me.name).trim().split(/\s+/)[0] : "";
  const friends = new Set(((me && me.friendIds) || []).map(String));

  const mineQ = supabase.from("comments").select("id,target_id,created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(300);
  const postsQ = supabase.from("group_posts").select("id").eq("author", uid).order("created_at", { ascending: false }).limit(100);
  const logsQ = supabase.from("climb_logs").select("id").eq("user_id", uid).order("created_at", { ascending: false }).limit(200);
  const [mine, posts, logs] = await Promise.all([mineQ, postsQ, logsQ]);
  for (const r of [mine, posts, logs]) if (r.error) throw r.error;

  const myIds = (mine.data || []).map((c) => c.id);
  // MY OWN posts and trip reports: every comment on them is news to me, and they are MINE (the alert says "your").
  const own = new Set([...(posts.data || []).map((p) => "gp_" + p.id), ...(logs.data || []).map((l) => "tr_" + l.id)]);
  // A thread I commented in counts from MY FIRST comment there: what came before I joined is not news to me.
  const joined = {};
  (mine.data || []).forEach((c) => { const k = threadKey(c.target_id); if (!own.has(k) && (!joined[k] || c.created_at < joined[k])) joined[k] = c.created_at; });
  // Own first, so a busy commenter's 300 threads can never push their own post out of the query.
  const keys = [...own, ...Object.keys(joined)].slice(0, 300);
  const targets = [...new Set(keys.flatMap((k) => (joined[k] && commentThreadOf(k).kind === "place") ? [k, ...LEGACY_LEGS.map((s) => k + s)] : [k]))];

  const base = () => supabase.from("comments").select(ALERT_COLS).neq("user_id", uid).eq("deleted", false).gte("created_at", since);
  // ONE query per name, newest first, so a common first name cannot crowd a handle mention out of the cap.
  const tokens = [handle, first].filter((t, i, a) => t && t.length >= 2 && a.indexOf(t) === i);
  const [replies, inThreads, ...byToken] = await Promise.all([
    myIds.length ? inChunks((ids) => base().in("parent_id", ids), myIds) : [],
    targets.length ? inChunks((ids) => base().in("target_id", ids), targets) : [],
    ...tokens.map(async (t) => {
      const { data, error } = await base().ilike("text", "%@" + t.replace(/[%_\\]/g, (c) => "\\" + c) + "%").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data || [];
    }),
  ]);

  const out = new Map();
  const add = (row, kind) => { if (!out.has(row.id)) out.set(row.id, { row, kind }); };
  replies.forEach((r) => add(r, "reply"));
  byToken.flat().forEach((r) => {
    const byHandle = handle && mentionRe(handle).test(r.text || "");
    const byFirst = first && friends.has(String(r.user_id)) && mentionRe(first).test(r.text || "");
    if (byHandle || byFirst) add(r, "mention");
  });
  inThreads.forEach((r) => {
    if (own.has(r.target_id)) return add(r, "thread");
    const j = joined[threadKey(r.target_id)];
    if (j && r.created_at > j) add(r, "thread");
  });

  // Name each place: a route or an area by its row, a group post by its group.
  const items = [...out.values()].map(({ row, kind }) => ({ row, kind, at: commentThreadOf(row.target_id) }));
  const placeIds = [...new Set(items.filter((x) => x.at.kind === "place").map((x) => x.at.id))];
  const postIds = [...new Set(items.filter((x) => x.at.kind === "group").map((x) => x.at.postId))];
  const [routes, areas, gposts] = await Promise.all([
    placeIds.length ? inChunks((ids) => supabase.from("routes").select("id,name").in("id", ids), placeIds) : [],
    placeIds.length ? inChunks((ids) => supabase.from("areas").select("id,name").in("id", ids), placeIds) : [],
    postIds.length ? inChunks((ids) => supabase.from("group_posts").select("id,group_id,groups(name)").in("id", ids), postIds) : [],
  ]);
  const routeName = new Map(routes.map((r) => [r.id, r.name]));
  const areaName = new Map(areas.map((a) => [a.id, a.name]));
  const postGroup = new Map(gposts.map((p) => [p.id, { groupId: p.group_id, name: (p.groups && p.groups.name) || null }]));

  return items.map(({ row, kind, at }) => {
    const a = { id: row.id, kind, targetId: row.target_id, ts: row.created_at, authorId: row.user_id,
      authorName: publicNameOf(row.profiles), own: own.has(row.target_id), ...plainSnippet(row.text) };
    if (at.kind === "group") { const g = postGroup.get(at.postId); return g ? { ...a, groupId: g.groupId, postId: at.postId, place: g.name } : null; }
    if (at.kind === "report") return { ...a, reportId: at.reportId, place: null };
    if (routeName.has(at.id)) return { ...a, routeId: at.id, sub: at.sub, place: routeName.get(at.id) };
    if (areaName.has(at.id)) return { ...a, areaId: at.id, place: areaName.get(at.id) };
    return null; // a thread on something this app no longer has, or cannot open
  }).filter(Boolean).sort((x, y) => (x.ts < y.ts ? 1 : -1)).slice(0, 30);
}

/** The bell's reply / mention / thread alerts for the signed-in climber (see fetchCommentAlerts). */
export function useCommentAlerts(uid, me) {
  const friendKey = ((me && me.friendIds) || []).map(String).sort().join(",");
  return useQuery({
    queryKey: ["comment-alerts", uid, me && me.username, me && me.showName && me.name, friendKey],
    enabled: !!supabase && !!uid,
    queryFn: () => fetchCommentAlerts(uid, me),
    staleTime: 60000,
    // Every 5 minutes while the app is in front (react-query does not poll a hidden tab), and on focus: replies are
    // not chat, and each run is a handful of reads, one an unanchored ILIKE.
    refetchInterval: 300000,
  });
}

/* WHERE ONE COMMENT LIVES, for a phone push (0595: '?push=comment&id=<comment id>'): the same places the bell's alerts open
   (commentThreadOf), resolved for one id. null when the comment is gone or the reader may not see it (RLS). */
export async function fetchCommentPlace(commentId) {
  if (!supabase || !commentId) return null;
  const { data, error } = await supabase.from("comments").select("id,target_id").eq("id", commentId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const at = commentThreadOf(data.target_id);
  if (at.kind === "group") {
    const { data: p, error: e } = await supabase.from("group_posts").select("id,group_id").eq("id", at.postId).maybeSingle();
    if (e) throw e;
    return p ? { groupId: p.group_id, postId: p.id } : null;
  }
  if (at.kind === "report") return { reportId: at.reportId };
  const { data: r, error: re } = await supabase.from("routes").select("id").eq("id", at.id).maybeSingle();
  if (re) throw re;
  if (r) return { routeId: at.id, sub: at.sub, targetId: data.target_id };
  const { data: a, error: ae } = await supabase.from("areas").select("id").eq("id", at.id).maybeSingle();
  if (ae) throw ae;
  return a ? { areaId: at.id } : null;
}
