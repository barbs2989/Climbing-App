// TARGET-DAY WRITES STILL IN FLIGHT. Since 0561 a signed-in climber's Target day is saved to the
// account; the screen shows it at once and the write lands later. Everything that writes a target day
// goes through runTargetWrite, which keeps three promises (reviews 2026-12-09, first and second):
//   - A refetch landing mid-write does not make the day just picked vanish: App's hydration lays the
//     in-flight writes over the account's copy (overlayPendingTargetDays).
//   - Writes of ONE climb reach the account in the order they were made: each waits for the one
//     before it. Two upserts racing used to let an older day land last, e.g. the first-sync upload of
//     a device's old day landing after the day the climber had just picked.
//   - A failed write is rolled back only when it is still the LATEST write of that climb, and to the
//     day the account last CONFIRMED (a successful write, or the account's own copy), never to the
//     day on screen before it, which may itself be a write that failed.
// Keyed by account AND climb, so a write still in flight when one account signs out is never laid
// over the next account's days. Module state, one per tab.
const pending = new Map();   // key -> { seq, day } : the newest write started for the climb
const chains = new Map();    // key -> the promise of the last write queued for the climb
const confirmed = new Map(); // key -> day | null   : what the account is known to hold
const readAccounts = new Set(); // uids whose own copy has been read: a climb it lacks is confirmed NONE
let seq = 0;
const keyOf = (uid, routeId) => uid + "|" + routeId;

/**
 * @typedef {{ ok: boolean, latest: boolean, rollbackTo: string | null | undefined, error: { code?: string, message?: string } | null }} TargetWriteResult
 * `rollbackTo` is undefined when nothing about the climb is confirmed yet (the caller keeps its own copy).
 */

/**
 * Queue a write of one climb's target day behind any earlier write of it, and run it.
 * Never rejects: the result says whether it saved and, when it failed, whether it is still the latest.
 * @param {string} uid
 * @param {string} routeId
 * @param {string | null} day YYYY-MM-DD, or null to clear
 * @param {() => Promise<unknown>} send performs the write
 * @returns {Promise<TargetWriteResult>}
 */
export function runTargetWrite(uid, routeId, day, send) {
  const k = keyOf(uid, routeId);
  const d = day || null;
  const n = ++seq;
  pending.set(k, { seq: n, day: d });
  const prev = chains.get(k) || Promise.resolve();
  const run = prev.then(() => send(), () => send());
  chains.set(k, run);
  const settle = () => {
    const latest = pending.get(k)?.seq === n;
    if (latest) pending.delete(k);
    if (chains.get(k) === run) chains.delete(k);
    return latest;
  };
  return run.then(
    () => { confirmed.set(k, d); return { ok: true, latest: settle(), rollbackTo: d, error: null }; },
    (e) => {
      const latest = settle();
      const error = e && typeof e === "object" ? /** @type {{ code?: string, message?: string }} */ (e) : { message: String(e) };
      const rollbackTo = confirmed.has(k) ? confirmed.get(k) : (readAccounts.has(uid) ? null : undefined);
      return { ok: false, latest, rollbackTo, error };
    });
}

/** True while a write of this climb, for this account, has not finished. */
export function hasPendingTargetWrite(uid, routeId) {
  return pending.has(keyOf(uid, routeId));
}

/**
 * The account's own copy has been read: it is what the account holds for every climb with no write
 * of this tab in flight.
 * @param {string} uid
 * @param {Record<string, string>} server
 */
export function noteAccountTargetDays(uid, server) {
  const prefix = uid + "|";
  readAccounts.add(uid);
  confirmed.forEach((_v, k) => { if (k.startsWith(prefix) && !pending.has(k)) confirmed.set(k, null); });
  // A climb with a write in flight keeps what is already confirmed (the read may predate a write that
  // has since landed); with nothing confirmed yet, the read is the best knowledge there is.
  Object.keys(server || {}).forEach((rid) => { const k = keyOf(uid, rid); if (!pending.has(k) || !confirmed.has(k)) confirmed.set(k, server[rid] || null); });
}

/**
 * The account's days with this account's in-flight writes laid over them.
 * @param {string} uid
 * @param {Record<string, string>} server
 * @returns {Record<string, string>}
 */
export function overlayPendingTargetDays(uid, server) {
  const out = Object.assign({}, server || {});
  const prefix = uid + "|";
  pending.forEach((p, k) => {
    if (!k.startsWith(prefix)) return;
    const rid = k.slice(prefix.length);
    if (p.day) out[rid] = p.day; else delete out[rid];
  });
  return out;
}
