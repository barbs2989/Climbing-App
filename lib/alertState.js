// THE NOTIFICATION LIST DOES NOT FLICKER (owner note, 2026-12-24: "It feels so random. Sometimes it will show up
// and sometimes it doesn't"). Pure rules, no imports, driven by check:notifications-steady:
//   1. what one device has read, archived or cleared is MERGED with what the account holds, never written over it;
//   2. the list is in time order, newest first, whichever read each row came from.

/** The table keeps 300 ids per list (0346); a full list has dropped its oldest, which nobody un-archived. */
export const ALERT_STATE_MAX = 300;

/** @typedef {{ seen: string[], dismissed: string[], deleted: string[], prefs: Record<string, boolean> }} AlertState */

/** Three-way merge of one id list: `local` (this device now), `base` (the account's copy this device last agreed
 * with) and `server` (the account's copy now). An id either side added stays; an id either side took out since
 * `base` goes. Returns `local` itself when nothing changes, so React does not render again.
 * @param {string[]} local @param {string[]} base @param {string[]} server @param {boolean} [growOnly] @returns {string[]} */
export function mergeIds(local, base, server, growOnly) {
  const L = new Set(local), B = new Set(base), S = new Set(server);
  const capped = server.length >= ALERT_STATE_MAX;
  const goneHere = (id) => !growOnly && B.has(id) && !L.has(id);
  const goneThere = (id) => !growOnly && !capped && B.has(id) && !S.has(id);
  const out = [...S].filter((id) => !goneHere(id)).concat([...L].filter((id) => !S.has(id) && !goneThere(id)));
  if (out.length === L.size && out.every((id) => L.has(id))) return local;
  return out;
}

/** A switch changed on this device since `base` keeps this device's answer; every other one takes the account's.
 * @param {Record<string, boolean>} local @param {Record<string, boolean>} base @param {Record<string, unknown>} server */
export function mergePrefs(local, base, server) {
  const out = {};
  let changed = false;
  Object.keys(local).forEach((k) => {
    out[k] = local[k] !== base[k] || !server || server[k] === undefined ? local[k] : server[k] !== false;
    if (out[k] !== local[k]) changed = true;
  });
  return changed ? out : local;
}

/** @param {AlertState} local @param {AlertState} base @param {AlertState} server @returns {AlertState} */
export function mergeAlertState(local, base, server) {
  return {
    // Nothing un-reads a notification, so `seen` only ever grows.
    seen: mergeIds(local.seen, base.seen, server.seen, true),
    dismissed: mergeIds(local.dismissed, base.dismissed, server.dismissed),
    deleted: mergeIds(local.deleted, base.deleted, server.deleted),
    prefs: mergePrefs(local.prefs, base.prefs, server.prefs),
  };
}

/** The new `base` once this device has taken in `server`: a full list keeps what it used to hold, so its dropped
 * ids are not sent back up for ever. @param {AlertState} base @param {AlertState} server @returns {AlertState} */
export function agreedState(base, server) {
  const keep = (b, s) => (s.length >= ALERT_STATE_MAX ? Array.from(new Set(s.concat(b))) : s);
  return { seen: keep(base.seen, server.seen), dismissed: keep(base.dismissed, server.dismissed), deleted: keep(base.deleted, server.deleted),
    prefs: Object.fromEntries(Object.keys(base.prefs).map((k) => [k, !server.prefs || server.prefs[k] === undefined ? base.prefs[k] : server.prefs[k] !== false])) };
}

/** Does this device hold anything the account has not been told? @param {AlertState} local @param {AlertState} base */
export function alertStateDirty(local, base) {
  const differs = (a, b, growOnly) => { const A = new Set(a), B = new Set(b); return a.some((x) => !B.has(x)) || (!growOnly && b.some((x) => !A.has(x))); };
  return differs(local.seen, base.seen, true) || differs(local.dismissed, base.dismissed) || differs(local.deleted, base.deleted)
    || Object.keys(local.prefs).some((k) => local.prefs[k] !== base.prefs[k]);
}

/** The ids to store when there are more than fit: the ones still ON the list are kept over ones long gone from it
 * (dropping by age alone brought an old notification back as NEW). @param {string[]} ids @param {ReadonlySet<string>} live */
export function fitIds(ids, live) {
  if (ids.length <= ALERT_STATE_MAX) return ids;
  return ids.filter((id) => !live.has(id)).concat(ids.filter((id) => live.has(id))).slice(-ALERT_STATE_MAX);
}

/** A moment as milliseconds, 0 when there is none. A bare date is that LOCAL day. @param {unknown} v @returns {number} */
export function alertTime(v) {
  if (v == null || v === "") return 0;
  if (typeof v === "number") return isFinite(v) ? v : 0;
  const s = String(v);
  const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + "T00:00:00" : s);
  return isNaN(t) ? 0 : t;
}

/** Newest first. `ts` is when it happened (shown on the row); `due` places a reminder that has no such moment (never
 * shown). Neither: last. A row dated ahead counts as now; equal rows keep their order.
 * @template {{ ts?: unknown, due?: unknown }} T @param {ReadonlyArray<T>} list @param {number} [now] @returns {T[]} */
export function newestFirst(list, now = Date.now()) {
  const at = list.map((n) => Math.min(now, alertTime(n.ts) || alertTime(n.due)));
  return list.map((_, i) => i).sort((a, b) => at[b] - at[a] || a - b).map((i) => list[i]);
}
