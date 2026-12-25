// lib/unsentLogs.js — A LOG THAT HAS NOT REACHED THE ACCOUNT IS KEPT ON THIS DEVICE.
//
// Climbs are logged where there is no signal. A save that failed used to live only in the open page: closing the app
// lost the climb (audit, 2026-12-25). Every signed-in save now writes the log here BEFORE it is sent and takes it out
// once the account has it, so a save that fails, or an app closed half-way through one, leaves the log here to be sent
// later (lib/useUnsentLogs.js). Kept per account, so signing out neither loses it nor shows it to the next climber.
//
// One record per climb_logs row, keyed by the row's id. The id is made on this device (newRowId), so sending the same
// log twice writes one row: a save that timed out here may still have landed there.
import { isConnectionFailure } from "./save.js";

const DB = "climbmatch-unsent", STORE = "logs";

/**
 * @typedef {{ rowId: string, uid: string, lid: string, seq: number, at: number, isCond: boolean, saved: boolean,
 *   refused?: boolean, entry: any, photos: Array<{ url: string, blob: Blob }> }} UnsentLog
 */

/** A row id made on this device. randomUUID needs a secure page, which the phone app's own address may not count as. */
export function newRowId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
}

/**
 * Did the database turn this log down for what is IN it (a value out of range, a future date)? Sending it again cannot
 * help until the climber changes it. No signal, a timeout, a busy server or an expired session is not a refusal.
 * @param {any} e
 */
export function isRefusal(e) {
  return !isConnectionFailure(e) && /^(22|23|P0)/.test(String((e && e.code) || ""));
}

/** @type {Promise<IDBDatabase> | null} */
let opened = null;
function open() {
  if (!opened) {
    opened = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: "rowId" }); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    opened.catch(() => { opened = null; });
  }
  return opened;
}
/** @template T @param {IDBTransactionMode} mode @param {(s: IDBObjectStore) => IDBRequest<T>} f @returns {Promise<T>} */
async function run(mode, f) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode), req = f(t.objectStore(STORE));
    t.oncomplete = () => resolve(req.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

/* ONE AT A TIME, in the order asked: a slow write of an older copy must not land after a newer one, or after the drop. */
/** @type {Promise<unknown>} */
let queue = Promise.resolve();
/** @template T @param {() => Promise<T>} f @returns {Promise<T>} */
function next(f) {
  const p = queue.then(f, f);
  queue = p.catch(() => {});
  return p;
}

let seq = 0;
/* Photos are kept as bytes, since a blob: address dies with the page. The addresses still good on this page, so one
   photo is not given a new address (and uploaded again) each time the log is read back. */
/** @type {Map<string, string>} */
const alive = new Map();

/**
 * Keep this log until it is sent. `kept` resolves false when the device would not store it (a private window, a full disk).
 * @param {{ rowId: string, uid: string, lid: string, isCond: boolean, saved: boolean, entry: any }} o
 */
export function keepUnsent(o) {
  const mine = Date.now() * 1000 + (seq = (seq + 1) % 1000);
  const kept = next(async () => {
    const urls = (o.entry.photos || []).filter((/** @type {unknown} */ u) => typeof u === "string" && u.startsWith("blob:"));
    /** @type {Array<{ url: string, blob: Blob }>} */
    const photos = [];
    for (const url of urls) {
      try { photos.push({ url, blob: await (await fetch(url)).blob() }); alive.set(url, url); } catch { /* the photo is gone from the page: keep the rest of the log */ }
    }
    await run("readwrite", (s) => s.put({ ...o, seq: mine, at: Date.now(), entry: { ...o.entry }, photos }));
    return true;
  }).catch(() => false);
  return { seq: mine, kept };
}

/** Take a log out. With a seq, only if no newer save of it has been kept since. @param {string} rowId @param {number} [ofSeq] */
export function dropUnsent(rowId, ofSeq) {
  return next(async () => {
    if (ofSeq != null) {
      const r = await run("readonly", (s) => s.get(rowId));
      if (!r || r.seq !== ofSeq) return;
    }
    await run("readwrite", (s) => s.delete(rowId));
  }).catch(() => {});
}

/** The database turned this copy down: keep it, but stop sending it until it is edited. @param {string} rowId @param {number} ofSeq */
export function markRefused(rowId, ofSeq) {
  return next(async () => {
    const r = await run("readonly", (s) => s.get(rowId));
    if (r && r.seq === ofSeq) await run("readwrite", (s) => s.put({ ...r, refused: true }));
  }).catch(() => {});
}

/** This account's unsent logs, oldest first, their photos given addresses that work on this page. @param {string} uid @returns {Promise<UnsentLog[]>} */
export function listUnsent(uid) {
  return next(async () => {
    /** @type {UnsentLog[]} */
    const all = await run("readonly", (s) => s.getAll());
    return all.filter((r) => r.uid === uid).sort((a, b) => a.seq - b.seq).map((r) => {
      /** @type {Record<string, string>} */
      const now = {};
      for (const p of r.photos) {
        if (!alive.has(p.url)) { const u = URL.createObjectURL(p.blob); alive.set(p.url, u); alive.set(u, u); }
        now[p.url] = /** @type {string} */ (alive.get(p.url));
      }
      const alts = r.entry.photoAlts;
      return { ...r, entry: { ...r.entry,
        photos: (r.entry.photos || []).map((/** @type {string} */ u) => now[u] || u).filter((/** @type {string} */ u) => !u.startsWith("blob:") || alive.has(u)),
        photoAlts: alts ? Object.fromEntries(Object.entries(alts).map(([u, a]) => [now[u] || u, a])) : alts } };
    });
  }).catch(() => []);
}
