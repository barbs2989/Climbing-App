// lib/useOfflineStates.js — the states a climber keeps for offline use, and everything that keeps them in step.
//
// TWO FACTS, kept apart on purpose (migration 0187):
//   downloadedStates  what is on THIS DEVICE (IndexedDB, lib/offline.js). It outlives the page, so it is read back.
//   pinnedStates      what is pinned to the ACCOUNT (profiles.pinned_states). null = not read yet, or never set.
// "Pinned states" used to BE the download list, so a climber who pinned Washington and signed in on another browser
// found nothing there. Pinning a state IS downloading it (owner, 2026-10-07): pin = download, then pin on success;
// unpin = delete the download, then unpin. So no pin ever claims a state this device cannot open offline.
//
// This was ~30 declarations spread over 450 lines of App (ClimbMatch.jsx). It is the first piece of state moved out
// of App into its own hook (2026-12-26); the code is the same, laid out to be read. The guards still read it as
// App's own text: it is registered in MOVED in scripts/lib/guard-sources.mjs, which is why this file has exactly one
// `export default function` and every import on one line.
import { useCallback, useEffect, useRef, useState } from "react";
import { USE_DB } from "./supabase";
import { savePinnedStates } from "./db";
import { downloadStateOffline, offlineDownloads, removeStateOffline, refreshDownloadedStates } from "./offline";
import { askConfirm } from "./ConfirmSheet.jsx";

/**
 * @param {{
 *   uid: string | null | undefined,
 *   dbStateByName: Record<string, { route_count?: number | null } | undefined>,
 *   regionWords: { one: string, many: string },
 *   showToast: (text: string, ms?: number) => void,
 *   save: (o: { send: () => Promise<unknown>, couldnt: string, done?: () => void, undo?: () => void }) => Promise<unknown>,
 * }} o  dbStateByName: the catalog's states by name (a pin with no climbs in the catalog has nothing to download).
 *   regionWords: "state" / "states" or "province" / "provinces", for the toasts. showToast and save are App's own.
 */
export default function useOfflineStates(o) {
  const { uid, dbStateByName, regionWords, showToast, save } = o;

  const [downloadedStates, setDownloadedStates] = useState(/** @type {string[]} */ ([]));
  const [pinnedStates, setPinnedStates] = useState(/** @type {string[] | null} */ (null));
  const [pinsFor, setPinsFor] = useState(/** @type {string | null} */ (null)); /* the uid the pins were read for */
  /* dlLoaded: the device list has been read. Until then nothing may claim a state is, or is not, on the device. */
  const [dlLoaded, setDlLoaded] = useState(false);
  const [dlBusy, setDlBusy] = useState(/** @type {string | null} */ (null)); /* the state being written now */
  const [dlAll, setDlAll] = useState(/** @type {{ i: number, n: number } | null} */ (null)); /* Update all's progress */
  const [dlTimes, setDlTimes] = useState(/** @type {Record<string, number>} */ ({})); /* state -> when it was saved */

  /* Signed out there is no account, so the device list is the answer. Signed in and never set (null), the device
     list stands in until the one-time seed below writes it up. */
  const myPins = uid ? (pinnedStates != null ? pinnedStates : downloadedStates) : downloadedStates;
  /* Keyed on the uid, never on "the profile has loaded", which survives an account switch and would let the
     previous account's list be written over the new one. */
  const pinsWritable = !!(uid && pinsFor === uid);
  /* Handlers read the LATEST list through this ref: a download that pins on success resolves a minute after the
     tap, and a list captured then would drop any pin made in between. */
  const pinsRef = useRef({ list: /** @type {string[]} */ ([]), writable: false });
  pinsRef.current = { list: myPins, writable: pinsWritable };

  /* The device list is read back once, on mount. offlineDownloads() returns finished states only. */
  useEffect(function () {
    var live = true;
    offlineDownloads().then(function (rows) {
      if (live) setDlLoaded(true);
      if (!live || !rows.length) return;
      setDownloadedStates(function (s) { var out = s.slice(); rows.forEach(function (r) { if (r.name && out.indexOf(r.name) < 0) out.push(r.name); }); return out; });
      setDlTimes(function (m) { var n = Object.assign({}, m); rows.forEach(function (r) { if (r.name && r.savedAt) n[r.name] = r.savedAt; }); return n; });
    }).catch(function () {});
    return function () { live = false; };
  }, []);

  /* ONE QUEUE for every write to the offline store: a download, a Refresh, Update all, a removal and the quiet
     once-a-session refresh all run through runDl, one after another. Two of them on the same state at once used
     to interleave their deletes and writes (a Refresh tapped while the background refresh was rewriting
     Colorado), which could leave the state marked unfinished, so the next launch offered "Download" for it. */
  const dlChainRef = useRef(Promise.resolve());
  const runDl = function (fn) { var p = dlChainRef.current.then(fn, fn); dlChainRef.current = p.catch(function () {}); return p; };

  /* Writes the account's pin list. Reverts on a refused write so the chip never claims a pin the account does
     not hold. */
  const setPinned = function (nm, on) {
    var cur = pinsRef.current;
    if (!cur.writable) { showToast(uid ? "Couldn’t load your pins yet — try again in a moment" : "Sign in to pin a " + regionWords.one + " to your account"); return; }
    var prev = cur.list, has = prev.indexOf(nm) >= 0;
    if (on === has) return;
    var next = on ? prev.concat(nm) : prev.filter(function (x) { return x !== nm; });
    var was = pinnedStates;
    setPinnedStates(next);
    pinsRef.current = { list: next, writable: true };
    save({ send: () => savePinnedStates(uid, next), couldnt: "save your pin", undo: () => { setPinnedStates(was); } });
  };

  /* Downloads one state and, once it is on the device (never before), pins it. Not queued: callers queue it. */
  const fetchStateNow = function (id) {
    setDlBusy(id);
    return downloadStateOffline(id).then(function (r) {
      if (pinsRef.current.writable) setPinned(id, true);
      setDownloadedStates(function (s) { return s.indexOf(id) >= 0 ? s : s.concat(id); });
      setDlTimes(function (m) { var n = Object.assign({}, m); n[id] = Date.now(); return n; });
      return r;
    }).finally(function () { setDlBusy(null); });
  };
  const downloadState = function (id) {
    return runDl(function () {
      return fetchStateNow(id).then(function (r) {
        showToast("Saved for offline — " + r.routeCount.toLocaleString() + " climbs across " + r.areaCount.toLocaleString() + " areas" + (pinsRef.current.writable ? " · pinned to your account" : ""));
      }).catch(function (e) { showToast("Download failed — " + ((e && e.message) || "check your connection")); });
    });
  };
  const updateState = function (id) {
    return runDl(function () {
      return fetchStateNow(id).then(function (r) {
        showToast("Updated " + id + " — " + r.routeCount.toLocaleString() + " climbs saved");
      }).catch(function (e) { showToast("Couldn’t update " + id + " — " + ((e && e.message) || "check your connection") + ". Your saved copy is still on this device."); });
    });
  };
  /* UPDATE ALL (owner, 2026-11-25): every state on this device, then every pinned state not on it yet, one at a
     time through the same queue, with ONE toast at the end. A state that fails keeps its saved copy
     (lib/offline.js refreshes in place), and the toast names it. */
  const updateAllStates = function () {
    if (dlAll) return;
    var here = downloadedStates.slice();
    var missing = myPins.filter(function (x) { var d = dbStateByName[x]; return here.indexOf(x) < 0 && (!USE_DB || (d && (d.route_count || 0) > 0)); });
    var list = here.concat(missing);
    if (!list.length) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) { showToast("You’re offline — your saved " + regionWords.many + " still open. Update all when you have signal."); return; }
    var failed = [];
    setDlAll({ i: 0, n: list.length });
    list.reduce(function (chain, nm, i) {
      return chain.then(function () {
        return runDl(function () { setDlAll({ i: i + 1, n: list.length }); return fetchStateNow(nm).catch(function () { failed.push(nm); }); });
      });
    }, Promise.resolve()).then(function () {
      setDlAll(null);
      var ok = list.length - failed.length;
      showToast(failed.length ? ("Updated " + ok + " of " + list.length + " — couldn’t update " + failed.join(", ") + ". Saved copies are still on this device.") : (list.length === 1 ? ("Updated " + list[0]) : ("All " + list.length + " " + regionWords.many + " updated")), failed.length ? 6000 : undefined);
    });
  };
  /* Removing clears the store too, not just the label, or the rows stay on the device forever. And it takes the
     pin off: pinned is downloaded. */
  const removeState = function (id) {
    return runDl(function () {
      setDlBusy(id);
      return save({
        send: () => removeStateOffline(id),
        couldnt: "remove that state",
        done: function () {
          setDownloadedStates(function (s) { return s.filter(function (x) { return x !== id; }); });
          setDlTimes(function (m) { var n = Object.assign({}, m); delete n[id]; return n; });
          if (pinsRef.current.writable) setPinned(id, false);
          showToast("Unpinned " + id + " — removed from this device");
        },
      }).finally(function () { setDlBusy(null); });
    });
  };
  /* The one control a screen calls: pin (download, then pin) or unpin (confirm, delete, unpin). */
  const pinState = function (nm, on) {
    if (uid && !pinsRef.current.writable) { showToast("Couldn’t load your pins yet — try again in a moment"); return; }
    if (on) { downloadState(nm); return; }
    askConfirm({ title: "Unpin " + nm + "?", body: "Its offline catalog is deleted from this device and the pin comes off your account. You can pin it again later.", confirmLabel: "Unpin and remove" }).then(function (ok) {
      if (!ok) return;
      if (downloadedStates.indexOf(nm) >= 0) removeState(nm); else setPinned(nm, false);
    });
  };

  /* Every downloaded state catches up to the newest nightly file once a session, quietly and from static files
     only. A pinned state answers the Climbs tab from the device first, so it has to stay fresh. The old copy
     stays until the new file is fully in hand; one the device lost mid-refresh (storage full) leaves the list,
     and the pin sync below downloads it again. */
  const dlRefreshTried = useRef(false);
  useEffect(function () {
    if (!dlLoaded || dlRefreshTried.current || !downloadedStates.length) return;
    dlRefreshTried.current = true;
    runDl(function () { return refreshDownloadedStates(); }).then(function (rows) {
      if (!rows || !rows.length) return;
      var gone = rows.filter(function (r) { return r.removed; }).map(function (r) { return r.name; });
      setDlTimes(function (m) { var n = Object.assign({}, m); rows.forEach(function (r) { if (r.removed) delete n[r.name]; else n[r.name] = r.savedAt; }); return n; });
      if (gone.length) setDownloadedStates(function (s) { return s.filter(function (x) { return gone.indexOf(x) < 0; }); });
    }).catch(function () {});
  }, [dlLoaded, downloadedStates]);

  /* A state pinned on ANOTHER device downloads here once the account's pins and this device's downloads are both
     read. One at a time (dlBusy), each tried ONCE per session so a failure toasts once instead of looping, and
     never while offline (that is not a failure, so it stays untried). Only states the catalog actually has. */
  const pinSyncTried = useRef(new Set());
  useEffect(function () {
    if (!pinsWritable || !dlLoaded || dlBusy || pinnedStates == null) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    var nm = pinnedStates.find(function (x) { var d = dbStateByName[x]; return downloadedStates.indexOf(x) < 0 && !pinSyncTried.current.has(x) && d && (d.route_count || 0) > 0; });
    if (!nm) return;
    pinSyncTried.current.add(nm);
    downloadState(nm);
  }, [pinsWritable, dlLoaded, dlBusy, pinnedStates, downloadedStates, dbStateByName]); // eslint-disable-line react-hooks/exhaustive-deps -- downloadState is rebuilt every render; this effect fires on the pin/download inputs only

  /* ONE-TIME SEED: an account whose pin list has never been set inherits what this browser already downloaded,
     so pins made before 0187 are not lost. Once per uid, and only after BOTH reads. */
  const pinSeedRef = useRef(/** @type {string | null | undefined} */ (null));
  useEffect(function () {
    if (!pinsWritable || pinnedStates != null || !dlLoaded || !downloadedStates.length || pinSeedRef.current === uid) return;
    pinSeedRef.current = uid;
    var seed = downloadedStates.slice();
    setPinnedStates(seed);
    savePinnedStates(uid, seed).catch(function () { setPinnedStates(null); });
  }, [pinsWritable, pinnedStates, dlLoaded, downloadedStates, uid]);

  /* App tells the hook what the account holds: after the profile is read (the list, or null when never set, and
     the uid it was read for), and with (null, null) when the signed-in account changes. */
  const setAccountPins = useCallback(function (list, forUid) { setPinnedStates(list); setPinsFor(forUid); }, []);

  return { downloadedStates, pinnedStates, pinsFor, myPins, dlLoaded, dlBusy, dlAll, dlTimes, downloadState, updateState, updateAllStates, removeState, pinState, setAccountPins };
}
