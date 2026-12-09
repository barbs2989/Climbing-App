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
const unsynced = new Map();  // key -> day : a device day the first-sync upload kept on screen after failing to send it
let activeUid = null;        // who is signed in now: a write that ends after a sign-out must not touch the next account
let seq = 0;
const keyOf = (uid, routeId) => uid + "|" + routeId;
// A STALE READ is one that started before a write saved and landed after it (fifth review): the
// first-sync upload's rows do not refetch, so nothing cancels such a read. Every read is stamped
// with this clock when it STARTS (useMyTargetDays) and every saved write when it lands; a climb
// saved after a read started keeps its saved day whatever that read says.
let clock = 0;
const confirmedAt = new Map(); // key -> clock tick when a write of the climb saved
const climberSaved = new Set(); // keys the CLIMBER saved a write of this session (not the upload)
const climberInFlight = new Map(); // key -> how many of the CLIMBER's writes of the climb have not finished
let syncLockUid = null; // the account whose first-sync upload holds the Target day control locked

/** A tick of the read/write clock. useMyTargetDays takes one as each read starts. */
export function targetClock() {
  clock += 1;
  return clock;
}
/** True when the climb saved a write after a read stamped `startedAt` began. */
const savedSince = (k, startedAt) => typeof startedAt === "number" && (confirmedAt.get(k) || 0) > startedAt;

/**
 * @typedef {{ ok: boolean, latest: boolean, current: boolean, rollbackTo: string | null | undefined, error: { code?: string, message?: string } | null }} TargetWriteResult
 * `rollbackTo` is undefined when nothing about the climb is confirmed yet (the caller keeps its own copy).
 * `current` is false once the account that wrote has signed out: the caller must not touch the screen.
 */

/** App tells the module who is signed in (null when nobody is).
 * @param {string | null | undefined} uid
 */
export function setTargetDayAccount(uid) {
  activeUid = uid || null;
}

/**
 * The first-sync upload could not send this device day and kept it on screen: it is what a failed
 * later write of the climb rolls back to, not "none" (the account lacks it only because it never landed).
 * @param {string} uid
 * @param {string} routeId
 * @param {string} day
 */
export function keepUnsyncedTargetDay(uid, routeId, day) {
  unsynced.set(keyOf(uid, routeId), day);
}

/**
 * Queue a write of one climb's target day behind any earlier write of it, and run it.
 * Never rejects: the result says whether it saved and, when it failed, whether it is still the latest.
 * @param {string} uid
 * @param {string} routeId
 * @param {string | null} day YYYY-MM-DD, or null to clear
 * @param {() => Promise<unknown>} send performs the write
 * @param {{ byClimber?: boolean }} [opts] byClimber: the climber picked it (not the first-sync upload)
 * @returns {Promise<TargetWriteResult>}
 */
export function runTargetWrite(uid, routeId, day, send, opts) {
  const k = keyOf(uid, routeId);
  const d = day || null;
  const n = ++seq;
  pending.set(k, { seq: n, day: d });
  const byClimber = !!(opts && opts.byClimber);
  if (byClimber) climberInFlight.set(k, (climberInFlight.get(k) || 0) + 1);
  const prev = chains.get(k) || Promise.resolve();
  const run = prev.then(() => send(), () => send());
  chains.set(k, run);
  const settle = () => {
    const latest = pending.get(k)?.seq === n;
    if (latest) pending.delete(k);
    if (chains.get(k) === run) chains.delete(k);
    if (byClimber) { const c = (climberInFlight.get(k) || 1) - 1; if (c > 0) climberInFlight.set(k, c); else climberInFlight.delete(k); }
    return latest;
  };
  return run.then(
    () => { confirmed.set(k, d); confirmedAt.set(k, targetClock()); if (opts && opts.byClimber) climberSaved.add(k); unsynced.delete(k); /* any saved write of the climb replaces the device day */ return { ok: true, latest: settle(), current: activeUid === uid, rollbackTo: d, error: null }; },
    (e) => {
      const latest = settle();
      const error = e && typeof e === "object" ? /** @type {{ code?: string, message?: string }} */ (e) : { message: String(e) };
      const rollbackTo = unsynced.has(k) ? unsynced.get(k) : confirmed.has(k) ? confirmed.get(k) : (readAccounts.has(uid) ? null : undefined);
      return { ok: false, latest, current: activeUid === uid, rollbackTo, error };
    });
}

/** True when the CLIMBER saved a write of the climb this session (a day or a clear): they decided it.
 *  The first-sync upload's own rows do not count (seventh review). */
export function targetWrittenThisSession(uid, routeId) {
  return climberSaved.has(keyOf(uid, routeId));
}

/** True while a write of this climb, for this account, has not finished. */
export function hasPendingTargetWrite(uid, routeId) {
  return pending.has(keyOf(uid, routeId));
}

/** The day of the newest write of this climb still in flight (null for a clear), or undefined when none is. */
export function pendingTargetDay(uid, routeId) {
  const p = pending.get(keyOf(uid, routeId));
  return p ? p.day : undefined;
}

/** True while one of the CLIMBER's own writes of this climb has not finished (an upload run's send does not count; eleventh review). */
export function hasClimberWriteInFlight(uid, routeId) {
  return climberInFlight.has(keyOf(uid, routeId));
}

/** The first-sync upload of `uid` takes (or, with null, releases) the Target day lock. Checked synchronously by
 * the pick handler, so a pick in the moment before React re-renders the locked control is refused too.
 * @param {string | null} uid */
export function setTargetSyncLock(uid) {
  syncLockUid = uid || null;
}
/** @param {string | null | undefined} uid */
export function targetSyncLocked(uid) {
  return syncLockUid !== null && syncLockUid === uid;
}

/**
 * The account's own copy has been read: it is what the account holds for every climb with no write
 * of this tab in flight and no write SAVED since the read started.
 * @param {string} uid
 * @param {Record<string, string>} server
 * @param {number} [startedAt] the targetClock tick taken when the read started
 */
export function noteAccountTargetDays(uid, server, startedAt) {
  const prefix = uid + "|";
  const days = server || {};
  readAccounts.add(uid);
  // A climb saved after this read started is newer than the read: the read says nothing about it.
  const fresh = (k) => !savedSince(k, startedAt);
  // A device day kept after a failed upload stands only while the account has NO day of its own:
  // once the account holds one (set on another device), the account wins (fourth review).
  unsynced.forEach((_v, k) => { if (k.startsWith(prefix) && fresh(k) && days[k.slice(prefix.length)]) unsynced.delete(k); });
  confirmed.forEach((_v, k) => { if (k.startsWith(prefix) && !pending.has(k) && fresh(k)) confirmed.set(k, null); });
  // A climb with a write in flight keeps what is already confirmed (the read may predate a write that
  // has since landed); with nothing confirmed yet, the read is the best knowledge there is.
  Object.keys(days).forEach((rid) => { const k = keyOf(uid, rid); if (fresh(k) && (!pending.has(k) || !confirmed.has(k))) confirmed.set(k, days[rid] || null); });
}

/**
 * The account's days, with every climb SAVED since the read started showing its saved day, plus
 * this device's days that failed to upload (where the account has none), with this account's
 * in-flight writes laid over all of it.
 * @param {string} uid
 * @param {Record<string, string>} server
 * @param {number} [startedAt] the targetClock tick taken when the read started
 * @returns {Record<string, string>}
 */
export function overlayPendingTargetDays(uid, server, startedAt) {
  const out = Object.assign({}, server || {});
  const prefix = uid + "|";
  confirmedAt.forEach((_t, k) => {
    if (!k.startsWith(prefix) || !savedSince(k, startedAt)) return;
    const rid = k.slice(prefix.length); const d = confirmed.get(k);
    if (d) out[rid] = d; else delete out[rid];
  });
  unsynced.forEach((day, k) => { if (k.startsWith(prefix) && !out[k.slice(prefix.length)]) out[k.slice(prefix.length)] = day; });
  pending.forEach((p, k) => {
    if (!k.startsWith(prefix)) return;
    const rid = k.slice(prefix.length);
    if (p.day) out[rid] = p.day; else delete out[rid];
  });
  return out;
}
