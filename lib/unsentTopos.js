// lib/unsentTopos.js — A TOPO PHOTO ADDED WHILE LOGGING IS KEPT ON THIS DEVICE UNTIL THE CLIMB HAS IT.
//
// The log form hands its topo photo over when the climber presses Done, and climbs are logged where there is no
// signal: the log itself was kept (lib/unsentLogs.js) and the photo drawn on beside it was lost with a "couldn't add"
// (audit, 2026-12-25). It is now written here BEFORE it is sent and taken out once the climb has it, so a send that
// finds no way through leaves it to be sent later (lib/useUnsentTopos.js). Kept per account.
//
// One record per photo, keyed by the id its topos row will have. The id is made on this device, so a send whose
// answer was lost is not a second photo: the database refuses the same id twice and that reads as "it landed".
// Its own database, not a second store in the logs one: adding a store means a version change, which waits on
// every other open tab of the app.
import { isConnectionFailure } from "./save.js";
import { newRowId } from "./unsentLogs.js";
import { uploadTopoPhoto, submitTopoLine, deleteTopoPhoto } from "./db";

const DB = "climbmatch-unsent-topos", STORE = "topos";

/**
 * @typedef {{ id: string, uid: string, routeId: string, areaId: string, at: number, file: File, photoDone?: boolean,
 *   storagePath?: string | null, points: any[], pins: any[], label: string | null, variants: any[], variantLabels: any[] }} UnsentTopo
 */

/** @type {Promise<IDBDatabase> | null} */
let opened = null;
function open() {
  if (!opened) {
    opened = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") { reject(new Error("no IndexedDB")); return; }
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: "id" }); };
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

/**
 * Keep this topo until it is sent. `kept` resolves false when the device would not store it (a private window, a
 * full disk); the record is returned either way, so it can still be sent once.
 * @param {{ uid: string, routeId: string, areaId: string, file: File, points?: any[], pins?: any[], label?: string | null, variants?: any[], variantLabels?: any[] }} o
 * @returns {{ record: UnsentTopo, kept: Promise<boolean> }}
 */
export function keepUnsentTopo(o) {
  /** @type {UnsentTopo} */
  const record = { id: newRowId(), uid: o.uid, routeId: o.routeId, areaId: o.areaId, at: Date.now(), file: o.file,
    points: o.points || [], pins: o.pins || [], label: o.label || null, variants: o.variants || [], variantLabels: o.variantLabels || [] };
  return { record, kept: run("readwrite", (s) => s.put(record)).then(() => true, () => false) };
}

/** @param {string} id */
function drop(id) { return run("readwrite", (s) => s.delete(id)).catch(() => {}); }

/** This account's topo photos still waiting, oldest first. @param {string} uid @returns {Promise<UnsentTopo[]>} */
export function listUnsentTopos(uid) {
  return run("readonly", (s) => s.getAll()).then((all) => /** @type {UnsentTopo[]} */ (all).filter((r) => r.uid === uid).sort((a, b) => a.at - b.at), () => []);
}

/* ONE SEND PER PHOTO AT A TIME: Done sends it, and the signal coming back a second later would send it again
   beside the first. The second caller gets the first one's answer. */
/** @type {Map<string, Promise<void>>} */
const sending = new Map();

/**
 * Send one kept topo: the photo, then the line drawn on it. Resolves when the climb has it (and it is taken out
 * of the device). Rejects with the error when it did not go: on a connection failure it is STILL KEPT, to be
 * sent again; when it was turned down for what it is, it is taken out, since sending it again cannot help.
 * @param {UnsentTopo} rec
 * @returns {Promise<void>}
 */
export function sendKeptTopo(rec) {
  const going = sending.get(rec.id);
  if (going) return going;
  const p = (async () => {
    let path = rec.storagePath || null;
    if (!rec.photoDone) {
      try {
        const row = await uploadTopoPhoto(rec.areaId, rec.routeId, rec.file, undefined, undefined, rec.id);
        path = (row && row.storage_path) || null;
      } catch (e) {
        /* this id is already a topo: an earlier send landed and its answer never came back */
        if (!(e && /** @type {{ code?: string }} */ (e).code === "23505")) { if (!isConnectionFailure(e)) await drop(rec.id); throw e; }
      }
      rec.photoDone = true; rec.storagePath = path;
      await run("readwrite", (s) => s.put(rec)).catch(() => {});
    }
    /* A photo added with nothing drawn on it (it already shows its line) stores no line. */
    if (rec.points.length >= 2 || rec.pins.length || rec.variants.length) {
      try { await submitTopoLine(rec.id, rec.routeId, rec.points, rec.pins, rec.label, rec.variants, rec.variantLabels); } catch (e) {
        if (isConnectionFailure(e)) throw e; /* the photo is up; the line goes on the next try */
        /* The line was turned down: the photo comes back down too, so the climb is not left a lineless photo
           under a message saying it was not added. */
        await deleteTopoPhoto(rec.id, path).catch(() => {});
        await drop(rec.id);
        throw e;
      }
    }
    await drop(rec.id);
  })();
  sending.set(rec.id, p);
  const done = () => { sending.delete(rec.id); };
  p.then(done, done);
  return p;
}
