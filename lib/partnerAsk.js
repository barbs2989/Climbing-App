// lib/partnerAsk.js — what Home's Get started card knows about your partners, so it asks only for what you have none of.
//
// null: ask nothing (a read failed: an outage is not "you have none"). "loading": a first read is still out, and the
// whole card waits for it, so its rows do not pop in one by one. lib/crewAsk.js is the same for crews.
//
// Pure: reads in, an answer out. Moved out of App (ClimbMatch.jsx) on 2026-12-26 (MOVED in scripts/lib/guard-sources.mjs).

const REQUEST_LASTS_MS = 90 * 86400000; // a friend request nobody answered expires (0267)

/**
 * @param {{ connectionsQ: any, blocksQ: any, restrictedQ: any, blockedIds: any[], restrictedIds: Set<string>, now: number }} o
 *   blockedIds: the climbers blocked on screen; the read's own are added, as the screen's are filled a render later.
 * @returns {null | "loading" | { has: boolean, inN: number }}
 *   has: a partner, or a request you sent. One that was declined still counts: Friends shows it as Requested.
 *   inN: requests waiting on you. A failed read of who you restricted can only over-count them, so it does not hide the row.
 */
export default function partnerAsk(o) {
  const out = function (q) { return !!(q && q.isPending); };
  if (out(o.connectionsQ) || out(o.blocksQ) || out(o.restrictedQ)) return "loading";
  if (!o.connectionsQ.isSuccess || (o.blocksQ && !o.blocksQ.isSuccess)) return null;
  const blocked = new Set(o.blockedIds.map(String).concat(((o.blocksQ && o.blocksQ.data) || []).map(function (b) { return String(b.blockedId); })));
  const expired = function (r) { return r.status === "pending" && !!r.createdAt && o.now - Date.parse(r.createdAt) > REQUEST_LASTS_MS; };
  const rows = (o.connectionsQ.data || []).filter(function (r) { return !blocked.has(String(r.otherId)) && !expired(r); });
  return {
    has: rows.some(function (r) { return r.status === "accepted" || (r.direction === "out" && (r.status === "pending" || r.status === "declined")); }),
    inN: rows.filter(function (r) { return r.status === "pending" && r.direction === "in" && !o.restrictedIds.has(String(r.otherId)); }).length,
  };
}
