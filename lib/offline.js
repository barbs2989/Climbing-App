// Real offline "download a state": pulls a state's full areas subtree + routes
// out of Supabase into IndexedDB, so the Climbs catalog keeps working with no
// signal. lib/db.js hooks fall back to these readers when the network fails.
// Rows are stored raw (snake_case, exactly as PostgREST returns them) so the
// existing dbRouteToCamel path applies unchanged at read time.
import { supabase } from "./supabase";
import { placeLine } from "./areaBrowserShared";
import { stateFromPath } from "./stateSections";
import { searchMatches, searchCanon, searchBare, searchTokens } from "./search";
import { removeRouteMapOffline, routeMapInfo } from "./offlineTiles";
import { routeGradeFits } from "./grade";

const DB_NAME = "climbmatch-offline", DB_VER = 4;
const PAGE = 500;
// Routes are paged BY AREA: AREA_BATCH area ids per request, ROUTE_PAGE routes per page. The old
// reader joined areas and filtered on the state's path, ordered by route id — Postgres walks the
// WHOLE routes table in id order to find one state's rows, and measured 2026-10-23 it hit the 3 s
// statement timeout on the first page for Delaware (76 routes) and Washington alike, every attempt.
// `area_id=in.(…)` uses the area_id index: ~0.1–0.5 s a page, Washington in ~90 requests.
const AREA_BATCH = 100, ROUTE_PAGE = 200;
let _dbPromise = null;

function openDb() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    // Idempotent per store rather than a switch on oldVersion. Installs in the wild are at
    // v1 (areas/routes/meta) and a fresh one starts at 0, so a bare createObjectStore for the
    // v1 set throws ConstraintError on the upgrade path -- which aborts the transaction, fails
    // the open, and takes the ALREADY-DOWNLOADED catalog offline for someone who is offline.
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("areas")) {
        const areas = db.createObjectStore("areas", { keyPath: "id" });
        areas.createIndex("parent_id", "parent_id");
        areas.createIndex("_state", "_state");
      }
      if (!db.objectStoreNames.contains("routes")) {
        const routes = db.createObjectStore("routes", { keyPath: "id" });
        routes.createIndex("area_id", "area_id");
        routes.createIndex("_state", "_state");
      }
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
      // v2: the trip pack. One row per route a climber asked for BY NAME, independent of any
      // state download -- so packing a single climb does not require pulling a whole catalog,
      // and deleting a state cannot take a packed route with it.
      if (!db.objectStoreNames.contains("pack")) db.createObjectStore("pack", { keyPath: "id" });
      // v3: what climbers have SAID about a downloaded state's routes — agreed corrections and the
      // latest shared trip reports, plus the reporters' public names. Tagged with `_state` like the
      // catalog rows, so removing the state removes them. `people` is keyed state+id, so two states
      // sharing a reporter each keep their own copy and deleting one cannot blank the other's names.
      for (const name of ["contribs", "reports"]) {
        if (!db.objectStoreNames.contains(name)) {
          const o = db.createObjectStore(name, { keyPath: "id" });
          o.createIndex("route_id", "route_id");
          o.createIndex("_state", "_state");
        }
      }
      if (!db.objectStoreNames.contains("people")) {
        const o = db.createObjectStore("people", { keyPath: "key" });
        o.createIndex("_state", "_state");
      }
      // v4: photos and topos a climber saved ONE AT A TIME. Deliberately not part of a state download
      // (owner decision 2026-10-07): images are the heavy part, so each is chosen by hand. Keyed by the
      // image URL, carrying the bytes AND the row needed to show it (a photo's credit and alt text, a
      // topo's drawn lines) — an image with no row could not be listed, and lines with no image could
      // not be drawn on anything.
      if (!db.objectStoreNames.contains("media")) {
        const o = db.createObjectStore("media", { keyPath: "url" });
        o.createIndex("routeId", "routeId");
        o.createIndex("areaId", "areaId");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { _dbPromise = null; reject(req.error); };
    // `blocked` fires when another tab still holds the database at an older version. Neither
    // onsuccess nor onerror follows it, so without this the promise never settles -- and because
    // _dbPromise is memoised, every later caller awaits that same dead promise for the life of
    // the page. Nothing reading offline data would ever resolve or reject: no data, no error,
    // no timeout. Clear the memo so a retry can succeed once the other tab closes.
    req.onblocked = () => { _dbPromise = null; reject(new Error("offline database is open in another tab at a different version")); };
  });
  return _dbPromise;
}

function p(idbRequest) {
  return new Promise((resolve, reject) => {
    idbRequest.onsuccess = () => resolve(idbRequest.result);
    idbRequest.onerror = () => reject(idbRequest.error);
  });
}

async function idbGet(store, key) { const db = await openDb(); return p(db.transaction(store).objectStore(store).get(key)); }
async function idbGetAll(store) { const db = await openDb(); return p(db.transaction(store).objectStore(store).getAll()); }
async function idbIndexAll(store, index, key) { const db = await openDb(); return p(db.transaction(store).objectStore(store).index(index).getAll(IDBKeyRange.only(key))); }
// Several keys of one index in ONE transaction, rows concatenated in key order.
async function idbIndexAllMany(store, index, keys) {
  const db = await openDb();
  const ix = db.transaction(store).objectStore(store).index(index);
  return (await Promise.all(keys.map((k) => p(ix.getAll(IDBKeyRange.only(k)))))).flat();
}

async function idbPutAll(store, rows) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, "readwrite");
    const s = t.objectStore(store);
    rows.forEach((r) => s.put(r));
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
}

async function idbDelete(store, key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, "readwrite");
    t.objectStore(store).delete(key);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
}

async function idbDeleteByState(store, stateId) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, "readwrite");
    const cur = t.objectStore(store).index("_state").openCursor(IDBKeyRange.only(stateId));
    cur.onsuccess = () => { const c = cur.result; if (c) { c.delete(); c.continue(); } };
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
}

// A REFRESH writes the new rows over the old ones (same keys) and only then calls this, which drops
// the rows of this state the new copy no longer has (a climb the catalog removed). Until then the
// old copy stays whole and stays marked complete, so a refresh that dies halfway (signal lost, the
// app closed, a 40,000-climb state on a phone) never costs the climber the state they had.
async function idbPruneState(store, stateId, keep, keyOf) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, "readwrite");
    const cur = t.objectStore(store).index("_state").openCursor(IDBKeyRange.only(stateId));
    cur.onsuccess = () => { const c = cur.result; if (c) { if (!keep.has(keyOf(c.value))) c.delete(); c.continue(); } };
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
}
// The finished copy of a state already on this device, or null.
async function completeMeta(stateId) {
  try { const m = await idbGet("meta", "state:" + stateId); return m && m.complete ? m : null; } catch (e) { return null; }
}
const byId = (r) => r.id, byKey = (r) => r.key;
const STATE_STORES = ["areas", "routes", "contribs", "reports", "people"];

// A cold page can exceed the anon role's 3s statement_timeout and come back 57014, which
// aborts the whole download and shows "Download failed". It is a cold-start effect, not a
// bad query: measured against production, the same request repeated is 9311ms (500), then
// 3662ms, then 589ms, and once warm it sits at ~600ms indefinitely. So retry the page rather
// than lose the download — the retry is the request that succeeds.
//
// Only 57014 is retried. Any other error (RLS, a bad filter, offline) is a real answer and
// must surface immediately; retrying those would just slow the failure down.
//
// The backoff is sized from the warming curve, not guessed. A first attempt at 400/800ms
// was measured at 2 of 3 downloads succeeding: retrying that fast just spends all the
// attempts inside the same cold window. Spacing them ~1s/2s/4s gives the statement ~7s to
// warm, which covers the observed 9.3s -> 3.7s -> 0.6s progression, and each failed attempt
// itself does warming work. Four attempts, then the error is real and the climber is told.
const TIMEOUT_CODE = "57014";
async function pageWithRetry(build) {
  let lastErr = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, error } = await build();
    if (!error) return data;
    if (error.code !== TIMEOUT_CODE) throw error;
    lastErr = error;
    await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
  }
  throw lastErr;
}

// Ask the browser to keep this store. Without it the origin's storage is "best-effort", and Safari
// clears script-written storage after ~7 days without a visit — a climber who downloads Washington on
// Monday can open the app at the trailhead on the following Tuesday to an empty catalog. Called at the
// moment someone deliberately puts something on the device, never on load. The browser decides (an
// installed app is usually granted, a tab may not be); a refusal changes nothing, so it is not surfaced.
async function requestPersistentStorage() {
  try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (e) { /* best effort */ }
}

// Keyset-pages a reader that takes the last id seen and returns up to 1000 rows ordered by id.
async function pageAll(read) {
  const out = []; let after = null;
  for (;;) {
    const rows = await pageWithRetry(() => read(after));
    out.push(...rows);
    if (rows.length < 1000) return out;
    after = rows[rows.length - 1].id;
  }
}

// The network readers for what climbers have said (corrections, reports, reporter names) live in
// lib/db.js, which owns their column lists and fallbacks; it hands them in here at load rather than
// this file importing db.js, which imports this one. Absent (no backend), a download carries routes only.
let _stateExtras = null;
export function registerStateExtras(fns) { _stateExtras = fns; }
const REPORTS_PER_ROUTE = 5;

// ── download ────────────────────────────────────────────────────────────────
// stateName is the display name ("Washington") used by the Manage Areas list.
// Pages the subtree + its routes by keyset (ordered .gt on id) — offset paging
// over an unordered range silently skips/duplicates rows (see CLAUDE.md).
// ── the nightly state FILE, tried first ─────────────────────────────────────
// scripts/build-state-snapshots.mjs builds every state once a night into gzipped parts, shipped
// with the site under states/ (GitHub Pages). Downloading from there is one static fetch per part
// instead of ~3 database calls per 500 routes per climber — the scaling problem this exists for.
//
// Used only when it is FRESH (built within SNAPSHOT_MAX_AGE); an older or missing index means the
// nightly job or the deploys that ship it have stopped, and the live path below is the honest
// answer. The rows are the same raw PostgREST shapes the live path stores, so every reader is
// unchanged. Its `savedAt` is when the FILE was built, not when it was fetched, so every
// "downloaded N ago" line and the pack-vs-state freshness rule measure the data's real age.
//
// The file holds PUBLIC trip reports only (it is built with the anon key, and shared with
// everyone); crew-only reports reach a climber's device through the trip pack, not the state file.
const SNAPSHOT_MAX_AGE = 3 * 24 * 3600 * 1000;
function snapshotBase() {
  try { return (import.meta.env && import.meta.env.BASE_URL) || "/"; } catch (e) { return "/"; }
}
// GitHub Pages serves a .gz as bytes (no Content-Encoding), so it usually arrives still gzipped;
// a host that decodes it on the way gives plain JSON. Decide by the gzip magic number, not the URL.
async function parseJsonMaybeGzip(buf) {
  if (buf[0] === 0x1f && buf[1] === 0x8b) {
    if (typeof DecompressionStream === "undefined") throw new Error("no DecompressionStream");
    const text = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
    return JSON.parse(text);
  }
  return JSON.parse(new TextDecoder().decode(buf));
}
// The nightly index, or null when there is none or it is too old to trust.
async function fetchSnapshotIndex() {
  if (typeof fetch === "undefined") return null;
  try {
    const r = await fetch(snapshotBase() + "states/index.json", { cache: "no-cache" });
    if (!r.ok) return null;
    const index = await r.json();
    if (!index || index.v !== 1 || !index.states || !(Date.now() - (index.generatedAt || 0) < SNAPSHOT_MAX_AGE)) return null;
    return index;
  } catch (e) { return null; }
}
// Resolves { areaCount, routeCount } when the state came from the file, or null when the caller
// should use the live path. Never throws for a missing/old/unreadable file — only a full device does.
//
// TWO PHASES, because this also REFRESHES a state already on the device (refreshDownloadedStates).
// Phase 1 fetches every part and reads it through, touching nothing: a connection that drops or a
// part that will not decode leaves the climber's existing copy exactly as it was. Only once the
// whole file is in hand does phase 2 replace the old rows — deleting them first, so a route the
// catalog removed does not linger on the device. What can still fail in phase 2 is the device
// itself (quota), and that throws as it always did.
async function downloadStateFromSnapshot(stateName, onProgress, index0) {
  const index = index0 || await fetchSnapshotIndex();
  const entry = index && index.states[stateName];
  if (!entry || !entry.parts || !entry.parts.length) return null;
  const base = snapshotBase(), stateId = entry.id;
  const bufs = [];
  try {
    let seen = 0;
    for (const part of entry.parts) {
      const r = await fetch(base + "states/" + part.file);
      if (!r.ok) throw new Error("state file part " + part.file + " -> " + r.status);
      const buf = new Uint8Array(await r.arrayBuffer());
      seen += ((await parseJsonMaybeGzip(buf)).routes || []).length; // read through once; held as bytes, not rows
      bufs.push(buf);
      if (onProgress) onProgress({ phase: "routes", count: seen });
    }
    if (seen !== entry.routeCount) throw new Error("state file held " + seen + " routes, its index says " + entry.routeCount);
  } catch (e) { return null; }

  requestPersistentStorage();
  // A REFRESH of a finished copy keeps that copy readable throughout: the new rows are written over
  // the old (same keys) and the leftovers pruned at the end. It used to mark the state incomplete and
  // delete it first, so closing the app mid-refresh left the climber with nothing: the next launch
  // read the state as never downloaded, and Home offered "Download" for a state they had.
  const prior = await completeMeta(stateId);
  if (!prior) await idbPutAll("meta", [{ key: "state:" + stateId, name: stateName, complete: false, areaCount: 0, routeCount: 0, savedAt: Date.now() }]);
  try {
    if (!prior) for (const name of STATE_STORES) await idbDeleteByState(name, stateId);
    const seen = { areas: new Set(), routes: new Set(), contribs: new Set(), reports: new Set(), people: new Set() };
    let areaCount = 0, routeCount = 0;
    for (const buf of bufs) {
      const body = await parseJsonMaybeGzip(buf);
      const tag = (store, rows) => (rows || []).map((x) => { seen[store].add(x.id); return { ...x, _state: stateId }; });
      if (body.areas) { await idbPutAll("areas", tag("areas", body.areas)); areaCount += body.areas.length; }
      await idbPutAll("routes", tag("routes", body.routes));
      if (body.contribs && body.contribs.length) await idbPutAll("contribs", tag("contribs", body.contribs));
      if (body.reports && body.reports.length) await idbPutAll("reports", tag("reports", body.reports));
      if (body.people && body.people.length) await idbPutAll("people", body.people.map((x) => { const key = stateId + ":" + x.id; seen.people.add(key); return { ...x, key, _state: stateId }; }));
      routeCount += (body.routes || []).length;
    }
    if (prior) for (const name of STATE_STORES) await idbPruneState(name, stateId, seen[name], name === "people" ? byKey : byId);
    await idbPutAll("meta", [{ key: "state:" + stateId, name: stateName, complete: true, areaCount, routeCount, extras: true, source: "file", savedAt: index.generatedAt }]);
    return { areaCount, routeCount };
  } catch (err) {
    // A failed REFRESH leaves the earlier copy marked complete: every row it had is still there (some
    // already replaced by newer ones), so it stays usable instead of being thrown away.
    if (!prior) { try { await removeStateOffline(stateName); } catch (e) { /* best effort */ } }
    if (err && (err.name === "QuotaExceededError" || /quota/i.test(err.message || ""))) {
      throw new Error("Not enough device storage for " + stateName + " — free some space and try again");
    }
    return null; // an unreadable file is not the climber's problem — the live path still works
  }
}

export async function downloadStateOffline(stateName, onProgress) {
  const fromFile = await downloadStateFromSnapshot(stateName, onProgress);
  if (fromFile) return fromFile;
  return downloadStateLive(stateName, onProgress);
}

// Brings every downloaded state up to the newest nightly file, quietly, from static files only —
// no database call. A pinned state is read FROM THE DEVICE first (isFreshLocalArea), so without
// this a pin would age past the freshness limit and fall back to the database within days.
// Resolves [{ name, savedAt }] for each state refreshed and [{ name, removed: true }] for one the
// device lost in phase 2 (quota); the caller drops that from its list and the pin re-downloads it.
//
// Every other night, not every night: a copy is refreshed once the file is REFRESH_AFTER newer than
// it, which keeps it inside the 3-day device-first window at half the data (Washington is ~10 MB),
// and never when the phone has asked to save data.
const REFRESH_AFTER = 36 * 3600 * 1000;
export async function refreshDownloadedStates() {
  if (typeof navigator !== "undefined" && (navigator.onLine === false || (navigator.connection && navigator.connection.saveData))) return [];
  const index = await fetchSnapshotIndex();
  if (!index) return [];
  let metas = [];
  try { metas = (await idbGetAll("meta")).filter((m) => m.complete && String(m.key).startsWith("state:")); } catch (e) { return []; }
  const out = [];
  for (const m of metas) {
    // A live download made after the file was built is NEWER than the file; leave it alone.
    if (!index.states[m.name] || !(index.generatedAt - (m.savedAt || 0) >= REFRESH_AFTER)) continue;
    try {
      const r = await downloadStateFromSnapshot(m.name, null, index);
      if (r) { out.push({ name: m.name, savedAt: index.generatedAt }); continue; }
    } catch (e) { /* quota — handled by the presence check below */ }
    if (!(await idbGet("meta", m.key))) out.push({ name: m.name, removed: true });
  }
  return out;
}

// A downloaded state answers the Climbs tab FROM THE DEVICE, before the database, while it is
// fresh — the reason a pin scales: browsing a pinned state costs the database nothing. True when
// `areaId` sits in a completely downloaded state saved within SNAPSHOT_MAX_AGE (the same window the
// nightly file itself is trusted for). An older copy goes back to network-first, so nobody browses
// a weeks-old catalog while online just because they pinned it once.
export async function isFreshLocalArea(areaId) {
  if (!areaId) return false;
  try {
    const area = await idbGet("areas", areaId);
    if (!area || !area._state) return false;
    const meta = await idbGet("meta", "state:" + area._state);
    return !!(meta && meta.complete && Date.now() - (meta.savedAt || 0) < SNAPSHOT_MAX_AGE);
  } catch (e) { return false; }
}

// How many climbs sit under a downloaded area (its stored route_count, a subtree total), or null.
export async function localSubtreeRouteCount(areaId) {
  try { const a = await idbGet("areas", areaId); return a && a.route_count != null ? Number(a.route_count) : null; }
  catch (e) { return null; }
}

// The live path: page the state straight out of Supabase. The fallback when no fresh file exists.
async function downloadStateLive(stateName, onProgress) {
  if (!supabase) throw new Error("Catalog backend not configured");
  const { data: st, error: stErr } = await supabase.from("areas").select("id,path").eq("area_type", "state").eq("name", stateName).maybeSingle();
  if (stErr) throw stErr;
  if (!st || !st.path) throw new Error("No catalog data for " + stateName + " yet");

  // Mark INCOMPLETE up front. Each page below commits in its own IndexedDB
  // transaction, so a download that dies partway — quota exceeded, connection
  // dropped, tab closed — leaves real rows behind. Without a marker written
  // first, the readers cannot tell a half-downloaded state from a finished one
  // and would serve a silently truncated catalog to someone who is offline and
  // has no way to notice. readers below ignore any state not marked complete.
  requestPersistentStorage();
  // A REFRESH of a finished copy (the nightly file is missing or too old) keeps it complete and
  // readable while the new rows are written over it, and prunes what the catalog dropped only at the
  // end, as the file path does: a live refresh of a big state takes minutes, and dying partway used
  // to delete the state the climber already had.
  const prior = await completeMeta(st.id);
  const seen = { areas: new Set(), routes: new Set(), contribs: new Set(), reports: new Set(), people: new Set() };
  if (!prior) await idbPutAll("meta", [{ key: "state:" + st.id, name: stateName, complete: false, areaCount: 0, routeCount: 0, savedAt: Date.now() }]);

  try {
    let areaCount = 0, last = "";
    const areaIds = [];
    for (;;) {
      const data = await pageWithRetry(() => supabase.from("areas").select("*").filter("path", "cd", st.path).order("id").gt("id", last).limit(PAGE));
      if (!data.length) break;
      await idbPutAll("areas", data.map((a) => { seen.areas.add(a.id); return { ...a, _state: st.id }; }));
      areaIds.push(...data.map((a) => a.id));
      areaCount += data.length; last = data[data.length - 1].id;
      if (onProgress) onProgress({ phase: "areas", count: areaCount });
      if (data.length < PAGE) break;
    }

    let routeCount = 0; last = "";
    // Corrections and reports ride along per window of routes. They are what the route page shows
    // BESIDE the catalog, so a failure here must not cost the climber the catalog: it stops the
    // extras, the meta row records `extras: false`, and the readers then answer "nothing stored"
    // for this state — the page keeps its honest "couldn't load" — rather than "nobody reported".
    let extrasOk = !!_stateExtras;
    const reporters = new Set();
    for (let b = 0; b < areaIds.length; b += AREA_BATCH) {
      const batch = areaIds.slice(b, b + AREA_BATCH);
      last = "";
      for (;;) {
        const data = await pageWithRetry(() => supabase.from("routes").select("*").in("area_id", batch).order("id").gt("id", last).limit(ROUTE_PAGE));
        if (!data.length) break;
        await idbPutAll("routes", data.map((r) => { seen.routes.add(r.id); return { ...r, _state: st.id }; }));
        routeCount += data.length;
        const from = data[0].id; last = data[data.length - 1].id;
        if (extrasOk) {
          try {
            // The id window also spans other states' routes (ids sort across states), so corrections
            // are kept only for routes in THIS page; the reports function scopes by area itself.
            const inPage = new Set(data.map((r) => r.id));
            const contribs = (await pageAll((after) => _stateExtras.contribsInWindow(from, last, after))).filter((c) => inPage.has(c.route_id) && c.kind !== "photo");
            // Two batches' id windows can overlap, so reports are kept to this page's routes too.
            const reports = (await pageAll((after) => _stateExtras.reportsInWindow(st.id, from, last, REPORTS_PER_ROUTE, after))).filter((r) => inPage.has(r.route_id));
            reports.forEach((r) => { if (r.user_id) reporters.add(r.user_id); });
            if (contribs.length) await idbPutAll("contribs", contribs.map((c) => { seen.contribs.add(c.id); return { ...c, _state: st.id }; }));
            if (reports.length) await idbPutAll("reports", reports.map((r) => { seen.reports.add(r.id); return { ...r, _state: st.id }; }));
          } catch (e) { extrasOk = false; }
        }
        if (onProgress) onProgress({ phase: "routes", count: routeCount });
        if (data.length < ROUTE_PAGE) break;
      }
    }
    if (extrasOk && reporters.size) {
      try {
        const ids = [...reporters];
        for (let i = 0; i < ids.length; i += 100) {
          const people = await _stateExtras.profiles(ids.slice(i, i + 100));
          await idbPutAll("people", (people || []).map((p) => { const key = st.id + ":" + p.id; seen.people.add(key); return { ...p, key, _state: st.id }; }));
        }
      } catch (e) { extrasOk = false; }
    }

    // A refresh drops what the catalog no longer has; corrections and reports only when they were
    // read in full, so a failed extras read keeps the old ones rather than emptying them.
    if (prior) for (const name of extrasOk ? STATE_STORES : ["areas", "routes"]) await idbPruneState(name, st.id, seen[name], name === "people" ? byKey : byId);
    // Only now is the state safe to read offline.
    await idbPutAll("meta", [{ key: "state:" + st.id, name: stateName, complete: true, areaCount, routeCount, extras: extrasOk || !!(prior && prior.extras), savedAt: Date.now() }]);
    return { areaCount, routeCount };
  } catch (err) {
    // A failed REFRESH keeps the copy the climber had: still marked complete, every row still there.
    if (prior) throw err;
    // Bin the partial rows rather than leave them unreadable-but-present, so a
    // retry starts clean and storage isn't held by data nothing will ever serve.
    try { await removeStateOffline(stateName); } catch (e) { /* best effort */ }
    if (err && (err.name === "QuotaExceededError" || /quota/i.test(err.message || ""))) {
      throw new Error("Not enough device storage for " + stateName + " — free some space and try again");
    }
    throw err;
  }
}

export async function removeStateOffline(stateName) {
  const metas = await idbGetAll("meta");
  const meta = metas.find((m) => m.name === stateName);
  if (!meta) return;
  const stateId = meta.key.slice("state:".length);
  await idbDeleteByState("areas", stateId);
  await idbDeleteByState("routes", stateId);
  for (const name of ["contribs", "reports", "people"]) await idbDeleteByState(name, stateId);
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const t = db.transaction("meta", "readwrite");
    t.objectStore("meta").delete(meta.key);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });
}

// ── readers (mirror the row shapes lib/db.js queryFns return) ───────────────
// Every reader is gated on the state being marked complete. Serving rows from a
// half-finished download would show a truncated catalog as if it were the whole
// thing, and the only time these readers run is when the network is down — so
// the user has no way to cross-check. Read fresh each time rather than caching:
// meta is a handful of rows, and a stale cache here would reintroduce the bug.
// A MAP of state id -> when its download COMPLETED (savedAt on the complete meta row). Every
// reader but one only asks `.has`; offlineRoutesByIds also reads the time, to decide whether a
// packed copy or a later state download is the fresher answer for one route.
async function completeStates() {
  try {
    const metas = await idbGetAll("meta");
    return new Map(metas.filter((m) => m.complete && String(m.key).startsWith("state:")).map((m) => [m.key.slice("state:".length), m.savedAt || 0]));
  } catch (e) { return new Map(); }
}

// The season_months of up to `n` more ancestors, nested the way ROUTE_AREA_EMBED's
// parent:parent_id(season_months, parent:…) embed returns them (lib/seasonText.js reads the nearest).
async function ancestorSeasons(id, n) {
  if (!id || n <= 0) return null;
  const a = await idbGet("areas", id);
  return a ? { season_months: a.season_months ?? null, parent: await ancestorSeasons(a.parent_id, n - 1) } : null;
}

async function areaEmbed(areaId) {
  if (!areaId) return null;
  const area = await idbGet("areas", areaId);
  if (!area) return null;
  const parent = area.parent_id ? await idbGet("areas", area.parent_id) : null;
  // Every field ROUTE_AREA_EMBED selects, read off the full area row already on the device. This
  // listed only the first nine, so a downloaded crag route silently lost its walk-in (`approach`,
  // `approach_min`) and rock type (`rock`, `rock_basis`) with no signal — the rows held them all along.
  return { path: area.path, name: area.name, area_type: area.area_type, region: area.region, lat: area.lat, lng: area.lng, elevation_ft: area.elevation_ft, prominence_ft: area.prominence_ft, avy_zone: area.avy_zone, blurb: area.blurb, approach: area.approach, approach_min: area.approach_min, rock: area.rock, rock_basis: area.rock_basis, aspect: area.aspect, parking_lat: area.parking_lat, parking_lng: area.parking_lng, parking_name: area.parking_name, parking_note: area.parking_note, parent: parent ? { name: parent.name, season_months: parent.season_months ?? null, parent: await ancestorSeasons(parent.parent_id, 3) } : null };
}

export async function offlineAreaChildren(parentId) {
  const ok = await completeStates();
  const rows = parentId ? await idbIndexAll("areas", "parent_id", parentId) : (await idbGetAll("areas")).filter((a) => a.parent_id == null);
  return rows.filter((a) => ok.has(a._state))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base", numeric: true })); // A -> Z, as useAreaChildren
}

export async function offlineArea(id) {
  const area = await idbGet("areas", id);
  if (!area) return null;
  const ok = await completeStates();
  return ok.has(area._state) ? area : null;
}

export async function offlineAreaRoutes(areaId) {
  const ok = await completeStates();
  const rows = (await idbIndexAll("routes", "area_id", areaId)).filter((r) => ok.has(r._state));
  if (!rows.length) return [];
  const embed = await areaEmbed(areaId);
  return rows
    .map((r) => ({ ...r, areas: embed }))
    .sort((a, b) => (((a.sort_order ?? 1e9) - (b.sort_order ?? 1e9)) || String(a.name).localeCompare(String(b.name))));
}

export async function offlineStates() {
  const ok = await completeStates();
  return (await idbGetAll("areas")).filter((a) => a.area_type === "state" && ok.has(a._state)).sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

// Downloaded states that finished, for rehydrating the Manage Areas list on load.
// Partial/aborted rows are excluded for the same reason the readers exclude them.
export async function offlineDownloads() {
  try {
    const metas = await idbGetAll("meta");
    return metas.filter((m) => m.complete && String(m.key).startsWith("state:"));
  } catch (e) { return []; }
}

// ── the trip pack: ONE ROUTE, on the device, on purpose ─────────────────────
// A state download is the right tool for "I am going to Washington"; it is the wrong tool for
// "I am climbing this one route on Saturday", which is what the pack button on a route page
// asks. Before this the pack was a list of ids in React state: nothing was written, the list
// did not survive a reload, and the copy beside it had to say so in five places.
//
// The row is stored RAW, exactly as PostgREST returns it, with the same `areas` embed
// useRoutesByIds asks for — so `dbRouteToCamel` applies unchanged at read time and a packed
// route is the same object the network path would have produced. That embed shape is exported
// and imported by lib/db.js rather than written twice: a pack carrying fewer area fields than
// the network select would render "undefined" where the peak name goes, which is a defect this
// repo has already shipped once from exactly that kind of drift.
export const ROUTE_AREA_EMBED = "*, areas(path,name,area_type,region,lat,lng,elevation_ft,prominence_ft,avy_zone,blurb,approach,approach_min,rock,rock_basis,aspect,parking_lat,parking_lng,parking_name,parking_note,season_months,parent:parent_id(id,name,area_type,season_months,approach,approach_min,parking_lat,parking_lng,parking_name,parking_note,parent:parent_id(id,name,area_type,season_months,approach,approach_min,parking_lat,parking_lng,parking_name,parking_note,parent:parent_id(id,name,area_type,season_months,approach,approach_min,parking_lat,parking_lng,parking_name,parking_note,parent:parent_id(id,name,area_type,season_months,approach,approach_min,parking_lat,parking_lng,parking_name,parking_note)))))";

// A seed route ships inside the JS bundle, so it is on the device whenever the app is. There
// is nothing to fetch and nothing to store but the id — recorded so the LIST survives a reload
// like every other entry, rather than being a second kind of pack entry every reader has to
// know about. `seed:true` rows are excluded from offlineRoutesByIds for that reason.
//
// A REPACK IS A REFRESH, not a new pack: `packedAt` (when the climber chose it) and the
// snapshot riding along with the row (`_snap` — see below) survives it, and `refreshedAt`
// records when this copy of the route was last read from the catalog. The screen shows that age,
// because a copy served with no signal and no date is one the climber cannot weigh.
export async function packRouteOffline(routeId, opts) {
  requestPersistentStorage();
  let prev = null;
  try { prev = await idbGet("pack", routeId); } catch (e) { prev = null; }
  const now = Date.now();
  const keep = { packedAt: (prev && prev.packedAt) || now, refreshedAt: now };
  if (prev && prev._snap) keep._snap = prev._snap;
  if (opts && opts.seed) {
    await idbPutAll("pack", [{ id: routeId, seed: true, ...keep }]);
    return { seed: true };
  }
  if (!supabase) throw new Error("Catalog backend not configured");
  const { data, error } = await supabase.from("routes").select(ROUTE_AREA_EMBED).eq("id", routeId).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("That climb is no longer in the catalog");
  await idbPutAll("pack", [{ ...data, ...keep }]);
  // The row goes back to the caller so the trip pack's MAP can be cut from its own points
  // (lib/offlineTiles.js) without a second read.
  return { seed: false, row: data };
}

// ── what rides along with a packed route ─────────────────────────────────────
// The route row alone left a packed climb missing things the page shows ONLINE, two of them
// silently: other climbers' AGREED CORRECTIONS (the page fell back to the raw catalog value with no
// notice) and — via the itinerary cache further down — the climber's own plan. Plus the latest TRIP
// REPORTS with who wrote them. Each is stored with the time it was read, and each
// reader that falls back to it gets that time too, so the page can say "saved with your trip pack
// N ago" instead of passing an old copy off as live.
//
// `_snap` = { at, contribs, reports, profiles }. Photos are NOT in `contribs`: a photo row is a URL
// to storage that needs a signal anyway, and serving the row without the image would render a
// broken tile (or, filtered out, an empty gallery that reads as "no photos").
// No FORECAST is saved (owner, 2026-10-21): it is stale within hours. Rows packed before then may still
// carry `_wx` (a saved forecast); nothing reads it, and offlineRoutesByIds strips it with `_snap`.
async function patchPackRow(routeId, patch) {
  const row = await idbGet("pack", routeId);
  if (!row) return false; // unpacked meanwhile — never resurrect it
  await idbPutAll("pack", [{ ...row, ...patch }]);
  return true;
}
export async function savePackSnapshot(routeId, snap) { return patchPackRow(routeId, { _snap: { ...snap, at: Date.now() } }); }

async function packRow(routeId) { try { return (await idbGet("pack", routeId)) || null; } catch (e) { return null; } }

// Arrays come back STAMPED with `_packedAt` (the snapshot time). The hooks serving them turn off
// react-query's structural sharing so the stamp survives to the screen — it is how the page knows
// it is showing a saved copy. `undefined` (not []) when nothing was saved: orOfflineExact then
// rethrows the network error and the page keeps its honest "couldn't load" branch.
// `_savedFrom` says WHICH copy it is ("pack" or "state", plus `_savedState`, the state's name), so
// the page can say "saved with your trip pack" or "saved when you downloaded Washington" truthfully.
const stamp = (arr, at, from, stateName) => {
  const a = arr.slice();
  Object.defineProperty(a, "_packedAt", { value: at, enumerable: false });
  Object.defineProperty(a, "_savedFrom", { value: from || "pack", enumerable: false });
  if (stateName) Object.defineProperty(a, "_savedState", { value: stateName, enumerable: false });
  return a;
};

// The downloaded state holding this route, when its download COMPLETED WITH its extras. A state
// downloaded before corrections and reports rode along (or whose extras failed) answers null: it
// never asked, so it cannot say "no reports", and the reader must not either.
async function routeStateExtras(routeId) {
  try {
    const row = await idbGet("routes", routeId);
    if (!row || !row._state) return null;
    const meta = await idbGet("meta", "state:" + row._state);
    return meta && meta.complete && meta.extras ? { stateId: row._state, at: meta.savedAt || 0, name: meta.name } : null;
  } catch (e) { return null; }
}

// Pack snapshot vs state download: THE FRESHER ONE WINS, for the reason offlineRoutesByIds gives —
// a June pack must not hide a September state download. Ties keep the pack (fetched on purpose).
async function savedForRoute(routeId, packKey, store) {
  const r = await packRow(routeId);
  const pack = r && r._snap && Array.isArray(r._snap[packKey]) ? r._snap : null;
  const st = await routeStateExtras(routeId);
  if (st && !(pack && pack.at >= st.at)) {
    let rows = [];
    try { rows = (await idbIndexAll(store, "route_id", routeId)).filter((x) => x._state === st.stateId).map(({ _state, ...x }) => x); } catch (e) { rows = null; }
    if (rows) return stamp(rows, st.at, "state", st.name);
  }
  return pack ? stamp(pack[packKey], pack.at, "pack") : undefined;
}
const byDateDesc = (a, b) => String(b.date_climbed || "").localeCompare(String(a.date_climbed || "")) || String(b.created_at || "").localeCompare(String(a.created_at || ""));
const byCreatedAsc = (a, b) => String(a.created_at || "").localeCompare(String(b.created_at || ""));
// Same ORDER as the network readers (contributions oldest first, reports newest first): an index
// read comes back in key order, and consensus code that assumes chronology would misread it.
export async function offlinePackContribs(routeId) {
  const a = await savedForRoute(routeId, "contribs", "contribs");
  if (a && a._savedFrom === "state") a.sort(byCreatedAsc);
  return a;
}
export async function offlinePackReports(routeId) {
  const a = await savedForRoute(routeId, "reports", "reports");
  if (a && a._savedFrom === "state") a.sort(byDateDesc);
  return a;
}
/* WHAT ELSE THE ROUTE PAGE DRAWS, saved with the climb (owner, 2026-11-19: a saved climb opens "that
   route page" with no service). `_snap` also carries, each ONLY when its read succeeded, so a reader
   handed nothing keeps its honest "couldn't load" branch:
     tracks   — the recorded tracks climbers shared on this route (the CLIMBERS' TRACKS list and map
                overlay), as useRouteTracks reads them;
     area     — the route's own area row, whole (`select *`), so a crag climb keeps the crag's walk-in
                line (areas.walkin_gpx, 0397) that only useArea reads;
     siblings — the thin list rows of that area's climbs (useAreaRoutes' select), so "next door" and
                the peak's other routes are named. They are stamped `_thin`: opening one that is not
                itself saved fails its own row read and says so. */
export async function offlinePackTracks(routeId) {
  const r = await packRow(routeId);
  return r && r._snap && Array.isArray(r._snap.tracks) ? stamp(r._snap.tracks, r._snap.at, "pack") : undefined;
}
// The freshest saved copy of one area among the saved climbs filed there; null when none carries it.
async function packSnapForArea(areaId, key) {
  let best = null;
  try {
    for (const row of await idbGetAll("pack")) {
      const s = row && !row.seed && row.area_id === areaId ? row._snap : null;
      if (s && s[key] && (!best || (s.at || 0) > (best.at || 0))) best = s;
    }
  } catch (e) { return null; }
  return best;
}
export async function offlinePackArea(areaId) {
  const s = areaId ? await packSnapForArea(areaId, "area") : null;
  return s && s.area && s.area.id === areaId ? s.area : null;
}
export async function offlinePackSiblings(areaId) {
  const s = areaId ? await packSnapForArea(areaId, "siblings") : null;
  return s && Array.isArray(s.siblings) ? stamp(s.siblings, s.at, "pack") : undefined;
}
// The area facts the ROUTE page reads for one saved climb: its row's own `areas` embed, as stored.
export async function offlinePackRouteAreaRow(routeId) {
  const r = await packRow(routeId);
  return r && !r.seed && r.areas ? { area_id: r.area_id, areas: r.areas } : null;
}

// Reporter names for the saved reports. Public profile fields only (the columns useProfilesByIds
// reads), gathered across every packed route.
export async function offlinePackProfiles(ids) {
  const want = new Set(ids || []);
  if (!want.size) return undefined;
  const byId = {};
  try {
    for (const row of await idbGetAll("pack")) {
      ((row._snap && row._snap.profiles) || []).forEach((p) => { if (p && want.has(p.id)) byId[p.id] = p; });
    }
  } catch (e) { /* the pack is unreadable — downloaded states may still name them */ }
  try {
    for (const p of await idbGetAll("people")) {
      if (p && want.has(p.id) && !byId[p.id]) { const { key: _k, _state: _s, ...row } = p; byId[p.id] = row; }
    }
  } catch (e) { /* no downloaded names either */ }
  const out = Object.values(byId);
  return out.length ? out : undefined;
}
// How old a saved copy is, in words — ONE wording for every "saved with your trip pack N ago" line.
export function savedAgo(t) { if (!t) return "a while ago"; const m = Math.max(0, Math.round((Date.now() - t) / 60000)); if (m < 2) return "just now"; if (m < 60) return m + " min ago"; const h = Math.round(m / 60); if (h < 48) return h + " hr ago"; return Math.round(h / 24) + " days ago"; }

// Ages for the screen: when each packed route was chosen, last refreshed, and what rides with it.
export async function packMeta() { try { return await packMetaStrict(); } catch (e) { return []; } }
// The same list, but a device read that FAILS throws: the Saved offline list must not draw
// "nothing saved yet" over a store it could not open (Logbook › Saved › Offline).
export async function packMetaStrict() {
  const maps = await routeMapInfo();
  // The images on the device for each climb, whoever saved them: what the Photos tab will show offline.
  const med = {};
  (await savedMediaList()).forEach((m) => { if (!m.routeId) return; const o = med[m.routeId] || (med[m.routeId] = { photos: 0, topos: 0, bytes: 0 }); if (m.kind === "topo") o.topos++; else o.photos++; o.bytes += m.bytes || 0; });
  return (await idbGetAll("pack")).map((r) => ({
      photos: med[r.id] ? med[r.id].photos : 0, topos: med[r.id] ? med[r.id].topos : 0, mediaBytes: med[r.id] ? med[r.id].bytes : 0,
      id: r.id, seed: !!r.seed, packedAt: r.packedAt || null, refreshedAt: r.refreshedAt || r.packedAt || null,
      snapAt: (r._snap && r._snap.at) || null, reports: r._snap && r._snap.reports ? r._snap.reports.length : null,
      corrections: r._snap && r._snap.contribs ? r._snap.contribs.filter((c) => c && c.kind === "field").length : null,
      // The map: how many tiles are on the device, of how many the route's corridor needs.
      mapTiles: maps[r.id] ? maps[r.id].tiles : 0, mapTotal: maps[r.id] ? maps[r.id].total : 0, mapAt: maps[r.id] ? maps[r.id].at : null, mapMissing: maps[r.id] ? maps[r.id].missing : 0,
      // "Updated N ago" is the age of the OLDEST part: a refresh whose snapshot failed rewrites the
      // row but not the reports, and a card reading "just now" over three-day-old reports over-claims.
      updatedAt: r._snap && r._snap.at ? Math.min(r.refreshedAt || r.packedAt || 0, r._snap.at) : (r.refreshedAt || r.packedAt || null),
  }));
}

// The map goes with it -- only the tiles no other packed climb still needs.
// ...and the photos and topos the SAVE put on the device (`pack: true`). One the climber saved by
// hand, with the chip on the image, was their own choice and stays until they remove it there.
export async function unpackRouteOffline(routeId) {
  await idbDelete("pack", routeId);
  try { await removeRouteMapOffline(routeId); } catch (e) { /* the row is gone; stray tiles are reclaimed by the next unpack */ }
  try { for (const m of await savedMediaList()) if (m.pack && m.routeId === routeId) await removeMediaOffline(m.url); } catch (e) { /* images left behind are still listed, and removable, on the image itself */ }
}

// Ids only, for rehydrating the pack list on load. Cheap enough to read on every mount: the
// pack is a handful of routes a person chose by hand, not a catalog.
export async function packedRouteIds() {
  try { return (await idbGetAll("pack")).map((r) => r.id); } catch (e) { return []; }
}

// The fallback behind useRoutesByIds. Two sources, and THE FRESHER ONE WINS. It used to be the
// pack, unconditionally — right when the pack was newer (it was fetched for that route on
// purpose), wrong when a climber packed a route in June and downloaded the whole state in
// September: the older copy hid the newer one, with no way to tell from a trailhead. So a
// packed row is compared, by the time it was last read from the catalog (refreshedAt, else
// packedAt), against the time its state's download COMPLETED; ties and unknown times keep the
// pack. Only the route ROW is chosen here — the pack's snapshot (reports, corrections)
// is served by its own readers either way.
//
// Rows from a state are gated on that state being marked COMPLETE, for the reason every other
// reader here is — a truncated catalog served to somebody with no signal is one they have no way
// to cross-check.
export async function offlineRoutesByIds(ids) {
  const want = new Set(ids || []);
  if (!want.size) return [];
  const packed = new Map();
  try {
    for (const row of await idbGetAll("pack")) {
      if (!want.has(row.id) || row.seed) continue;
      const { packedAt, refreshedAt, _snap: _d3, _wx: _d4, ...r } = row;
      packed.set(row.id, { row: r, at: refreshedAt || packedAt || 0 });
    }
  } catch (e) { /* pack unreadable — the state store may still answer */ }
  const ok = await completeStates();
  const out = [];
  for (const id of want) {
    const p = packed.get(id);
    let row = null;
    if (ok.size) { try { row = await idbGet("routes", id); } catch (e) { row = null; } }
    const stateAt = row && ok.has(row._state) ? ok.get(row._state) : null;
    if (p && !(stateAt != null && stateAt > p.at)) { out.push(p.row); continue; }
    if (stateAt != null) out.push({ ...row, areas: await areaEmbed(row.area_id) });
  }
  return out;
}

// ── saved areas ─────────────────────────────────────────────────────────────
// Bookmarks were a useState seeded with two seed-catalog ids, cleared on sign-in and written
// nowhere — so Home's "Saved areas · N areas" tile read 0 after every reload and the Profile
// list was empty for a real account however many areas it had saved. Device-local and keyed by
// account, so signing out does not hand the next person your list and signing back in restores
// it. Not a `profiles` column: that is a schema change and a sync story, and this is the same
// device the catalog those areas point at is downloaded to.
const BOOKMARK_KEY = (who) => "bookmarks:" + (who || "anon");

// null means "nothing has ever been stored for this account", which is NOT the same as an
// empty list — the caller keeps its seed default in the first case and honours a deliberate
// empty list in the second. Collapsing the two would resurrect a bookmark you had removed.
export async function savedAreaIds(who) {
  try { const row = await idbGet("meta", BOOKMARK_KEY(who)); return row && Array.isArray(row.ids) ? row.ids : null; }
  catch (e) { return null; }
}

// Since 0322 the account's `saved_areas` rows decide, and this list is their OFFLINE MIRROR.
// `synced` records that this device's list has been merged into the account once: before that, a
// device-only save is uploaded rather than lost; after it, the account wins, so an area unsaved on
// another device is not resurrected from this one.
export async function saveAreaIds(who, ids, synced) {
  let was = false;
  if (synced === undefined) { try { const row = await idbGet("meta", BOOKMARK_KEY(who)); was = !!(row && row.synced); } catch (e) { was = false; } }
  await idbPutAll("meta", [{ key: BOOKMARK_KEY(who), ids: (ids || []).slice(), savedAt: Date.now(), synced: synced === undefined ? was : !!synced }]);
}

export async function savedAreasSynced(who) {
  try { const row = await idbGet("meta", BOOKMARK_KEY(who)); return !!(row && row.synced); }
  catch (e) { return false; }
}

// ── objective Target days ────────────────────────────────────────────────────
// Logbook › Objectives lets you set a Target day per saved climb, and it was a plain useState: gone
// on every reload, which Help had to admit ("it lasts for this session"). Device-local and keyed by
// account, like the bookmarks above, and for a privacy reason on top of the sync one: `objectives`
// is PUBLIC read (0031), and a date says when somebody plans to be away from home, so it does not
// belong beside it. Only YOUR date is ever read (partner search orders by it), so nothing needs it
// from another device's owner.
// Since 0561 a signed-in climber's days live on the ACCOUNT (objective_target_days, owner-only, so
// the privacy reason above still holds), and this is their offline mirror; a guest's stay here.
// `synced` works as the saved areas' flag does: false until this device's days have been offered
// to the account once, so days set before 0561 are uploaded and not dropped; after that the
// account wins, and a day cleared on another device stays cleared here.
const OBJDATES_KEY = (who) => "objdates:" + (who || "anon");

export async function savedObjDates(who) {
  try {
    const row = await idbGet("meta", OBJDATES_KEY(who));
    // An old-layout device carries `synced` on this row. Copy it into the flag row on the FIRST read
    // (App reads this at sign-in), before any date save rewrites the row without it (third review).
    if (row && row.synced && !(await idbGet("meta", OBJDATES_SYNCED_KEY(who)).catch(() => null))) await markObjDatesSynced(who).catch(() => {});
    return row && row.dates && typeof row.dates === "object" ? row.dates : null;
  }
  catch (e) { return null; }
}

// The `synced` flag lives in its OWN row (review 2026-12-09). It used to ride on the dates row, so a
// date save read the flag and wrote it back in a second step, and one that overlapped the first
// sync's "synced = true" wrote the stale false over it: the next load re-uploaded a day another device
// had cleared. Saving dates now never touches the flag, and the flag is only ever set true.
const OBJDATES_SYNCED_KEY = (who) => "objdates-synced:" + (who || "anon");

export async function saveObjDates(who, dates) {
  await idbPutAll("meta", [{ key: OBJDATES_KEY(who), dates: Object.assign({}, dates || {}), savedAt: Date.now() }]);
}

export async function objDatesSynced(who) {
  try {
    const flag = await idbGet("meta", OBJDATES_SYNCED_KEY(who));
    if (flag) return !!flag.synced;
    const old = await idbGet("meta", OBJDATES_KEY(who));   // a device synced before the flag moved
    // ...and copy that answer into the flag row NOW: saveObjDates rewrites the dates row without
    // `synced`, so a legacy answer read only from it is gone by the next load, and the device would
    // upload its old days again (second review 2026-12-09).
    if (old && old.synced) { await markObjDatesSynced(who).catch(() => {}); return true; }
    return false;
  } catch (e) { return false; }
}

// The device days still to SEND to the account (fifth review). Worked out ONCE, the first time a
// device is read against an account (days this device held that the account lacked), and only
// shrinks after that: a day leaves it when it reaches the account, when its climb is gone (23503),
// or when the climber writes that climb's day themselves. Re-deriving it from the whole device copy
// on every unsynced load re-sent days the device had only mirrored FROM the account, bringing back
// days another device had cleared. null = not worked out yet.
const OBJDATES_UNSENT_KEY = (who) => "objdates-unsent:" + (who || "anon");
export async function saveUnsentObjDates(who, days) {
  await idbPutAll("meta", [{ key: OBJDATES_UNSENT_KEY(who), days: Object.assign({}, days || {}), savedAt: Date.now() }]);
}
/** The device copy AND the to-send list in one read that REJECTS on a storage error (seventh review):
 *  savedObjDates answers null both for "none" and for "could not read", and the upload
 *  must not mistake a failed read for a first sync and rebuild the list from the whole device copy.
 *  Resolves { dates, unsent }: `unsent` null = never worked out. */
export async function deviceTargetDayState(who) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction("meta");
    const s = t.objectStore("meta");
    const out = { dates: {}, unsent: null };
    const a = s.get(OBJDATES_KEY(who));
    a.onsuccess = () => { const r = a.result; if (r && r.dates && typeof r.dates === "object") out.dates = r.dates; };
    const b = s.get(OBJDATES_UNSENT_KEY(who));
    b.onsuccess = () => { const r = b.result; if (r && r.days && typeof r.days === "object") out.unsent = r.days; };
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

/** Take climbs off the to-send list; resolves to how many are left (null when there is no list).
 *  The read and the write are ONE readwrite transaction: ObjectivesList (a saved write) and the
 *  upload (its end) both call this, and two read-then-write calls interleaving put a dropped climb
 *  back on the list (sixth review). */
export async function dropUnsentObjDates(who, routeIds) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction("meta", "readwrite");
    const s = t.objectStore("meta");
    let left = null;
    const req = s.get(OBJDATES_UNSENT_KEY(who));
    req.onsuccess = () => {
      const row = req.result;
      if (!row || !row.days || typeof row.days !== "object") return;
      const days = Object.assign({}, row.days);
      (routeIds || []).forEach((rid) => { delete days[rid]; });
      left = Object.keys(days).length;
      s.put({ key: OBJDATES_UNSENT_KEY(who), days, savedAt: Date.now() });
    };
    t.oncomplete = () => resolve(left);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export async function markObjDatesSynced(who) {
  await idbPutAll("meta", [{ key: OBJDATES_SYNCED_KEY(who), synced: true, savedAt: Date.now() }]);
}

// ── the float plan ──────────────────────────────────────────────────────────
// The eleven-field form (vehicle, parking, depart, HARD RETURN, comms, emergency
// contact) was a plain `useState` at BOTH call sites and reached no storage at all, so a safety
// document a climber filled in at the trailhead was gone on the next load. #1577/#1581 fixed the
// TAB-SWITCH unmount — surviving a sub-tab switch is not surviving a reload, and nothing had
// asked the second question.
//
// A DIFFERENT, SMALLER OBJECT is what `crews.float_plan` holds ({filedAt, contact, returnBy},
// filed by another control), so this is not that column and must not be confused with it.
//
// Device-local and KEYED BY ACCOUNT, exactly like the bookmarks above and for a sharper reason:
// this form holds somebody's emergency contact, so signing out must not hand it to the next
// person on the same phone. Not a `profiles` column — that is a schema change and a sync story,
// and the plan is for the phone you are carrying.
const FLOATPLAN_KEY = (who, scope) => "floatplan:" + (who || "anon") + ":" + scope;

// null means "nothing has ever been stored for this account and scope", which the caller keeps
// distinct from a plan that was stored and then emptied.
export async function savedFloatPlan(who, scope) {
  if (!scope) return null;
  try {
    const row = await idbGet("meta", FLOATPLAN_KEY(who, scope));
    return row && row.form && typeof row.form === "object" ? { form: row.form, saved: !!row.saved } : null;
  } catch (e) { return null; }
}

// `checkedIn` is DELIBERATELY NOT STORED, and the asymmetry is the reason. It is a claim about
// one trip's OUTCOME ("✓ Checked in safe"), so reviving it for a later trip on the same route
// would state a safety fact that has not happened — over-claiming. Losing it across a reload
// under-claims instead, which costs a tap. Those two are not equally bad, so the safe branch is
// not the one that preserves more.
export async function saveFloatPlan(who, scope, st) {
  if (!scope) return;
  await idbPutAll("meta", [{ key: FLOATPLAN_KEY(who, scope), form: (st && st.form) || {}, saved: !!(st && st.saved), savedAt: Date.now() }]);
}

// Every plan this account has on this phone, newest first — what Crews › Float plans lists.
// Scopes are `crew:<id>`, `trip:<ms>` (a plan with no crew) and `route:<id>`, the last being what
// the route page's own form used to save, so plans filed there before it moved are still listed.
// Rejects rather than returning [] on a broken store: an empty list would read as "you have none".
export async function listFloatPlans(who) {
  const pre = FLOATPLAN_KEY(who, "");
  const rows = await idbGetAll("meta");
  return (rows || [])
    .filter((r) => r && typeof r.key === "string" && r.key.startsWith(pre) && r.form && typeof r.form === "object")
    .map((r) => ({ scope: r.key.slice(pre.length), form: r.form, saved: !!r.saved, savedAt: r.savedAt || 0 }))
    .sort((a, b) => b.savedAt - a.savedAt);
}

export async function deleteFloatPlan(who, scope) {
  if (!scope) return;
  await idbDelete("meta", FLOATPLAN_KEY(who, scope));
}

// ── my itineraries, on this device ─────────────────────────────────────────
// `user_itineraries` (0199) is owner-only and network-only, so a climber who packed a route and
// planned it lost their OWN plan at the trailhead — the Plan tab simply had none, with no notice.
// Every successful read is mirrored here, KEYED BY ACCOUNT for the float plan's reason: signing
// out must not hand one climber's plans to the next person on the same phone.
const ITIN_KEY = (who) => "itineraries:" + (who || "anon");
export async function cacheItineraries(who, map) {
  if (!who) return;
  await idbPutAll("meta", [{ key: ITIN_KEY(who), map: map || {}, savedAt: Date.now() }]);
}
// undefined = never cached for this account (the read's error stands); a stored {} is a real answer.
export async function cachedItineraries(who) {
  if (!who) return undefined;
  try { const row = await idbGet("meta", ITIN_KEY(who)); return row && row.map && typeof row.map === "object" ? row.map : undefined; }
  catch (e) { return undefined; }
}

// ── searching a downloaded state, with no signal ─────────────────────────────
// The BROWSE chain has worked offline since the state download shipped: states, an area's
// children, an area's own routes. SEARCH did not. "View all N", the in-area route finder and
// the area filter box all go through RPCs, so with no signal you could drill down and never
// look anything up — on the one screen whose entire purpose is a catalog you took with you.
//
// These mirror routes_in_subtree / routes_in_subtree_count / areas_in_subtree (migrations
// 0015, 0018, 0019, 0074, 0147). They ARE a second implementation of those functions, and that
// is stated rather than hidden: an offline reader cannot call a stored procedure, so the choice
// is between mirroring one and having no search at all. What they must not do is DISAGREE — a
// filter that admits different rows offline is a catalog that changes when the signal drops —
// so the SQL's own null semantics are reproduced exactly, including the two that are easy to
// get wrong:
//
//   * a NULL grade_num or length_m FAILS a min/max filter. `null >= 5` is NULL in SQL, not
//     true; in JS `Number(null) >= 5` is `0 >= 5`, which is false for a minimum and TRUE for a
//     maximum. Written naively, every ungraded route would flood a "5.9 and under" search.
//   * `pitches` 0 means "unknown" for a roped route and "no pitches" for a boulder problem.
//     0074 exists for exactly that: coalesce(nullif(pitches,0), bouldering ? 0 : 1).
//
// NO SCHEMA CHANGE, which is the reason this could be done at all: `areas` rows are stored with
// their ltree `path`, so a subtree is a prefix test over rows already on the device, and routes
// carry `area_id`. Existing downloads gain search without being re-downloaded.
const numOrNull = (v) => { if (v === null || v === undefined || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

// Descendant-or-self, the way `path <@ root.path` reads. The "." guard is what stops
// `wa_index` matching `wa_index_town_wall` — a label boundary, not a bare prefix.
async function subtreeScope(rootId) {
  if (!rootId) return null;
  let root = null;
  try { root = await idbGet("areas", rootId); } catch (e) { return null; }
  if (!root || !root.path) return null;
  const ok = await completeStates();
  if (!ok.has(root._state)) return null;
  const prefix = root.path + ".";
  // The root's own state, by index — this read every downloaded state's areas and filtered them.
  const areas = await idbIndexAll("areas", "_state", root._state);
  const ids = new Set(), nameById = new Map(), areaById = new Map();
  for (const a of areas) {
    nameById.set(a.id, a.name);
    areaById.set(a.id, a);
    if (a.id === rootId || (typeof a.path === "string" && a.path.startsWith(prefix))) ids.add(a.id);
  }
  return { root, areas, ids, nameById, areaById, stateId: root._state };
}

// `q is null or q = ''` in the SQL — an empty filter is no filter, not a filter for "".
function normFilters(o) {
  const f = o || {};
  return {
    q: String(f.q || "").trim().toLowerCase(),
    disc: f.disc || "",
    gradeSys: f.gradeSys || "",
    minGrade: numOrNull(f.minGrade), maxGrade: numOrNull(f.maxGrade),
    // 0550: one range per scale ({ yds: [7, 9.9], snow: [null, 1] }); when present it replaces the one-range fields.
    gradeRanges: f.gradeRanges && typeof f.gradeRanges === "object" && Object.keys(f.gradeRanges).length ? f.gradeRanges : null,
    minStars: numOrNull(f.minStars), minPitches: numOrNull(f.minPitches),
    minLengthM: numOrNull(f.minLengthM), maxLengthM: numOrNull(f.maxLengthM),
    minGainFt: numOrNull(f.minGainFt), maxGainFt: numOrNull(f.maxGainFt),
    minTripKm: numOrNull(f.minTripKm), maxTripKm: numOrNull(f.maxTripKm),
    minElevFt: numOrNull(f.minElevFt), minPromFt: numOrNull(f.minPromFt),
    nearLat: numOrNull(f.nearLat), nearLng: numOrNull(f.nearLng), withinKm: numOrNull(f.withinKm),
    sortBy: f.sortBy || "name",
    page: Number(f.page) || 0,
    pageSize: Number(f.pageSize) || 40,
  };
}

/* The scale a row's grade_num is on — `r.grade_system = grade_sys` in routes_in_subtree (0196).
   A state downloaded BEFORE 0196 stores the old labels (ice/mixed/aid rows graded "5.9" said 'wi',
   'm' or 'aid'), so the migration's own relabel rule is applied here too: without it an old
   download would drop every 5.x aid route from a 5.x range that the same search online returns. */
const RELABELLED = { ice: 1, mixed: 1, aid: 1 };
const RX_YDS_LEAD = /^5\.\d/, RX_CLASS_LEAD = /^((class\s*\d)|((easy |low )?\d(st|nd|rd|th)( class)?))/i;
export function rowGradeSystem(r) {
  if (RELABELLED[r.discipline] && typeof r.grade === "string") {
    if (RX_YDS_LEAD.test(r.grade)) return "yds";
    if (RX_CLASS_LEAD.test(r.grade)) return "class";
  }
  return r.grade_system || null;
}

// 0369's helpers, line for line: km_between, route_gain_ft, route_trip_km. A null is a failed
// filter, as in the SQL, so a climb with no recorded gain is out of every gain range.
export function kmBetween(lat1, lng1, lat2, lng2) {
  const rad = Math.PI / 180, s1 = Math.sin((lat2 - lat1) * rad / 2), s2 = Math.sin((lng2 - lng1) * rad / 2);
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * s2 * s2)));
}
const itinDays = (r) => { const d = r && r.itinerary && r.itinerary.days; return Array.isArray(d) ? d : null; };
export function routeGainFt(r) {
  const g = numOrNull(r.gain_ft);
  if (g != null && g > 0) return g;
  const days = itinDays(r);
  if (!days) return null;
  const sum = days.reduce((a, d) => a + (typeof (d && d.gainFt) === "number" ? d.gainFt : 0), 0);
  return sum || null;
}
export function routeTripKm(r) {
  const days = itinDays(r);
  if (days && days.length && days.filter((d) => typeof (d && d.miles) === "number").length * 2 >= days.length) {
    const mi = days.reduce((a, d) => a + (typeof (d && d.miles) === "number" ? d.miles : 0), 0);
    if (mi) return mi * 1.60934;
  }
  const km = numOrNull(r.dist_km);
  if (km == null || !(km > 0)) return null;
  return r.outing_shape === "loop" || r.outing_shape === "point" ? km : km * 2;
}
const areaKm = (a, f) => (a && a.lat != null && a.lng != null && f.nearLat != null && f.nearLng != null ? kmBetween(f.nearLat, f.nearLng, Number(a.lat), Number(a.lng)) : null);
function areaMatches(a, f) {
  if (f.minElevFt != null) { const e = numOrNull(a && a.elevation_ft); if (e == null || e < f.minElevFt) return false; }
  if (f.minPromFt != null) { const p = numOrNull(a && a.prominence_ft); if (p == null || p < f.minPromFt) return false; }
  if (f.withinKm != null && f.nearLat != null && f.nearLng != null) { const k = areaKm(a, f); if (k == null || k > f.withinKm) return false; }
  return true;
}

// The finder's filters over rows already in hand: the area page's own climb list (owner note,
// 2026-11-25: its Filters had to offer what the Route finder offers) runs the test the offline
// finder runs, so one filter means one thing on both screens. `opts` is finderArgs' shape.
export function finderRowFilter(opts) { const f = normFilters(opts); return (r) => routeMatches(r, f); }
function routeMatches(r, f) {
  // Same rule as routes_in_subtree (0190): every typed word, in any spelling, in any order.
  // Derived from the NAME, never the packed `name_search`: a pack keeps the spelling rule it was
  // saved under, so a pack from before 0201 would not know "dir" is "direct".
  if (f.q && !searchMatches(f.q, r.name)) return false;
  // A comma-separated list since 0334 ("sport,trad"); one discipline is a one-item list.
  if (f.disc && !f.disc.split(",").includes(r.discipline)) return false;
  // WI / M / A-C ranges read that scale's own column (0206), since a route can carry several grades
  // at once; a row downloaded before 0206 has no such column, so it falls back to its primary grade
  // when that grade is on the requested scale. Any other scale is 0196's rule.
  // Snow (0246) reads snow_grade_num, as the SQL's fourth branch does; it was missing here, so an
  // offline Snow range dropped every route. Each column is read by name (check:list-row-columns).
  if (f.gradeRanges) { if (!routeGradeFits(r, f.gradeRanges)) return false; } else if (!legacyGradeFits(r, f)) return false;
  // 0334: a climb RATED below the minimum is out; one nobody has rated (null or 0) stays in.
  if (f.minStars != null) { const s = numOrNull(r.stars) ?? 0; if (s !== 0 && s < f.minStars) return false; }
  if (f.minPitches != null) {
    const raw = numOrNull(r.pitches);
    const p = raw ? raw : (r.discipline === "bouldering" ? 0 : 1);
    if (p < f.minPitches) return false;
  }
  const lm = numOrNull(r.length_m);
  if (f.minLengthM != null && (lm == null || lm < f.minLengthM)) return false;
  if (f.maxLengthM != null && (lm == null || lm > f.maxLengthM)) return false;
  if (f.minGainFt != null || f.maxGainFt != null) {
    const g = routeGainFt(r);
    if (g == null || (f.minGainFt != null && g < f.minGainFt) || (f.maxGainFt != null && g > f.maxGainFt)) return false;
  }
  if (f.minTripKm != null || f.maxTripKm != null) {
    const t = routeTripKm(r);
    if (t == null || (f.minTripKm != null && t < f.minTripKm) || (f.maxTripKm != null && t > f.maxTripKm)) return false;
  }
  return true;
}
// The one-range form (grade_sys + min_grade + max_grade) a caller other than the finder still sends.
function legacyGradeFits(r, f) {
  const perScale = f.gradeSys === "wi" ? r.ice_grade_num : f.gradeSys === "m" ? r.mixed_grade_num : f.gradeSys === "aid" ? r.aid_grade_num : f.gradeSys === "snow" ? r.snow_grade_num : undefined;
  let gn;
  if (f.gradeSys === "wi" || f.gradeSys === "m" || f.gradeSys === "aid" || f.gradeSys === "snow") {
    gn = numOrNull(perScale);
    if (gn == null && rowGradeSystem(r) === f.gradeSys) gn = numOrNull(r.grade_num);
    if (gn == null) return false;
  } else {
    if (f.gradeSys && rowGradeSystem(r) !== f.gradeSys) return false;
    gn = numOrNull(r.grade_num);
  }
  if (f.minGrade != null && (gn == null || gn < f.minGrade)) return false;
  if (f.maxGrade != null && (gn == null || gn > f.maxGrade)) return false;
  return true;
}

// `nulls last` on BOTH directions, because that is what the SQL says and it is not the
// database's default for `desc` — Postgres puts nulls first there unless told otherwise. Get
// that wrong and every route with no stars leads a "best first" list.
function cmpNullsLast(a, b, desc) {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return desc ? (b < a ? -1 : b > a ? 1 : 0) : (a < b ? -1 : a > b ? 1 : 0);
}

function subtreeComparer(sortBy, nameOf, kmOf) {
  const byName = (a, b) => String(a.name || "").localeCompare(String(b.name || ""));
  // 0369: nearest area first, then that area's climbs as the wall sort lays them out.
  if (sortBy === "near") return (a, b) => cmpNullsLast(kmOf(a.area_id), kmOf(b.area_id), false) || cmpNullsLast(nameOf(a.area_id), nameOf(b.area_id), false) || cmpNullsLast(a.area_id, b.area_id, false) || cmpNullsLast(numOrNull(a.sort_order), numOrNull(b.sort_order), false) || byName(a, b);
  if (sortBy === "area") return (a, b) => cmpNullsLast(nameOf(a.area_id), nameOf(b.area_id), false) || cmpNullsLast(a.area_id, b.area_id, false) || byName(a, b);
  // Left/right (0332): by wall, then the wall's left-to-right position; no position comes last, by name.
  if (sortBy === "lr" || sortBy === "rl") return (a, b) => cmpNullsLast(nameOf(a.area_id), nameOf(b.area_id), false) || cmpNullsLast(a.area_id, b.area_id, false) || cmpNullsLast(numOrNull(a.sort_order), numOrNull(b.sort_order), sortBy === "rl") || byName(a, b);
  if (sortBy === "grade_asc") return (a, b) => cmpNullsLast(numOrNull(a.grade_num), numOrNull(b.grade_num), false) || byName(a, b);
  if (sortBy === "grade_desc") return (a, b) => cmpNullsLast(numOrNull(a.grade_num), numOrNull(b.grade_num), true) || byName(a, b);
  if (sortBy === "stars_desc") return (a, b) => cmpNullsLast(numOrNull(a.stars), numOrNull(b.stars), true) || byName(a, b);
  if (sortBy === "name_desc") return (a, b) => -byName(a, b);
  // 0538's sorts, line for line: a missing figure (or a 0 pitch count) always sorts LAST, either direction.
  if (sortBy === "len_desc" || sortBy === "len_asc") return (a, b) => cmpNullsLast(numOrNull(a.length_m), numOrNull(b.length_m), sortBy === "len_desc") || byName(a, b);
  if (sortBy === "pitches_desc") return (a, b) => cmpNullsLast(numOrNull(a.pitches) || null, numOrNull(b.pitches) || null, true) || byName(a, b);
  if (sortBy === "gain_desc" || sortBy === "gain_asc") return (a, b) => cmpNullsLast(routeGainFt(a), routeGainFt(b), sortBy === "gain_desc") || byName(a, b);
  if (sortBy === "classic") return (a, b) => (b.classic ? 1 : 0) - (a.classic ? 1 : 0) || cmpNullsLast(numOrNull(a.classic_score), numOrNull(b.classic_score), true) || cmpNullsLast(numOrNull(a.stars), numOrNull(b.stars), true) || byName(a, b);
  return byName;
}

// A crag inside a pinned state used to read EVERY route of the state (Washington: 14,270 full rows,
// 26 MB) to answer for its own few dozen, so the Route finder on any pinned crag cost what the whole
// state costs. A subtree under half the state reads its own areas through the area_id index; the
// state itself, or most of it, still takes the one sweep over the state index.
async function matchingRoutes(scope, f) {
  const rows = scope.ids.size * 2 < scope.areas.length
    ? await idbIndexAllMany("routes", "area_id", [...scope.ids])
    : await idbIndexAll("routes", "_state", scope.stateId);
  return rows.filter((r) => r._state === scope.stateId && scope.ids.has(r.area_id) && areaMatches(scope.areaById.get(r.area_id), f) && routeMatches(r, f));
}

// UNDEFINED means "nothing is stored for this query", which is NOT the same as "no route
// matched" — see orOfflineExact in lib/db.js. Collapsing the two would show a filter that
// legitimately matches nothing as a failed read, which is a false claim of its own kind.
export async function offlineSubtreeRoutes(rootId, opts) {
  const scope = await subtreeScope(rootId);
  if (!scope) return undefined;
  const f = normFilters(opts);
  const rows = await matchingRoutes(scope, f);
  rows.sort(subtreeComparer(f.sortBy, (id) => scope.nameById.get(id) ?? null, (id) => areaKm(scope.areaById.get(id), f)));
  const off = f.page * f.pageSize;
  // The RPC returns `setof routes` — bare rows with no `areas` embed — so the caller's own
  // backfill runs exactly as it does online. Adding an embed here would make an offline hit a
  // different shape from a network one, which is the drift ROUTE_AREA_EMBED exists to prevent.
  return rows.slice(off, off + f.pageSize);
}

export async function offlineSubtreeRouteCount(rootId, opts) {
  const scope = await subtreeScope(rootId);
  if (!scope) return undefined;
  return (await matchingRoutes(scope, normFilters(opts))).length;
}

// The relevance ladder from 0147, which that migration wrote to mirror routeSearchScore in
// lib/db.js — so this is the third copy of one ranking, and the same argument applies: the two
// search boxes in this app should not disagree about what a good match is, and neither should
// the same box with and without a signal. `bare` drops the honorific so "baker" scores against
// "Mount Baker" as an exact match rather than as a mid-word hit. Compared on CANONICAL forms
// (0190), so "mt" and "mount" are one honorific.
const deHonorific = searchBare;
function areaScore(lname, bname, raw, bare) {
  if (lname === raw) return 100;
  if (bare !== "" && (bname === raw || lname === bare || bname === bare)) return 90;
  if (lname.startsWith(raw)) return 80;
  if (bare !== "" && (bname.startsWith(raw) || lname.startsWith(bare))) return 70;
  if (lname.includes(" " + raw)) return 60;
  return 10;
}

export async function offlineAreaSearch(rootId, q, lim) {
  if (!String(q || "").trim()) return undefined;
  const raw = searchCanon(q);
  const scope = await subtreeScope(rootId);
  if (!scope) return undefined;
  const bare = deHonorific(raw);
  const hits = scope.areas.filter((a) => a.id !== rootId && scope.ids.has(a.id)
    && searchMatches(q, a.name));
  // `total` is the match count BEFORE the limit, and it is the same number on every row — a
  // window function in the SQL. Without it a truncated offline search reads as the whole
  // answer, which is the silent alphabetical cut 0147 exists to have fixed.
  const total = hits.length;
  const scored = hits.map((a) => {
    const lname = searchCanon(a.name);
    return { a, score: areaScore(lname, deHonorific(lname), raw, bare) };
  });
  scored.sort((x, y) => (y.score - x.score)
    || cmpNullsLast(numOrNull(x.a.route_count), numOrNull(y.a.route_count), true)
    || String(x.a.name || "").localeCompare(String(y.a.name || "")));
  return scored.slice(0, Number(lim) || 40).map(({ a }) => ({
    id: a.id, name: a.name, area_type: a.area_type, route_count: a.route_count,
    parent_id: a.parent_id, parent_name: a.parent_id ? (scope.nameById.get(a.parent_id) ?? null) : null,
    total,
  }));
}

// ── opening a search hit, with no signal ─────────────────────────────────────
// The area filter box became searchable offline before the thing you do with a hit did,
// and that combination is worse than no search at all: `areas_in_subtree` returns a NARROW
// projection with no ltree `path`, so `jumpToArea` hydrates the full row and then builds a
// breadcrumb from it. Offline both of those threw, the breadcrumb came back empty, and the
// handler bailed AFTER it had already switched screens — a tap that visibly goes somewhere
// and lands on an area with no ancestors and no panels.
//
// Every row needed is already on the device: `path` is stored on the area row, and its
// labels ARE the ancestor ids. The one label that is never stored is the leading ROOT
// COUNTRY — `downloadStateOffline` keeps only descendants of the state — and that is the
// exact label `fetchAreaBreadcrumb` drops before it looks anything up, because the
// breadcrumb does not show the country. So the ids that survive are all present.
export async function offlineAreasByIds(ids) {
  const want = (ids || []).filter(Boolean);
  if (!want.length) return [];
  const ok = await completeStates();
  const out = [];
  for (const id of want) {
    let row = null;
    try { row = await idbGet("areas", id); } catch (e) { row = null; }
    if (row && ok.has(row._state)) out.push(row);
  }
  return out;
}

// A MAP rather than rows, mirroring useAreaNamesByIds — and `undefined` rather than `{}`
// when nothing resolved, because an empty map is truthy and would let orOffline substitute
// it for a failed read: the names would silently degrade to their placeholder as though
// they had been looked up. A PARTIAL map is a real answer and is kept.
export async function offlineAreaNamesByIds(ids) {
  const rows = await offlineAreasByIds(ids);
  if (!rows.length) return undefined;
  const map = {};
  for (const a of rows) map[a.id] = a.name;
  return map;
}

// The device's answer for useAreaTrailsByIds: each area's ancestors between the state and itself, as
// [{id, name}]. Ancestors below the state are stored with a downloaded state, so the line resolves.
export async function offlineAreaTrailsByIds(ids) {
  const rows = await offlineAreasByIds(ids);
  if (!rows.length) return undefined;
  const between = (path) => String(path || "").split(".").filter(Boolean).slice(2, -1);
  // The state leads, marked, as useAreaTrailsByIds' own answer does.
  const stateOf = (path) => { const p = String(path || "").split(".").filter(Boolean); return p.length > 2 ? p[1] : null; };
  const anc = await offlineAreasByIds([...new Set(rows.flatMap(a => between(a.path).concat(stateOf(a.path) || [])))]);
  const nameOf = Object.fromEntries(anc.map(a => [a.id, a.name]));
  const map = {};
  for (const a of rows) { const st = stateOf(a.path); map[a.id] = (st ? [{ id: st, name: nameOf[st], state: true }] : []).concat(between(a.path).map(id => ({ id, name: nameOf[id] }))).filter(c => c.name); }
  return map;
}

// ── photos and topos, saved one at a time ───────────────────────────────────
// `entry` = { url, kind: "photo" | "topo", routeId?, areaId?, row } — `row` is what the screen needs
// to list it with no signal. The bytes are fetched here (Supabase storage answers with
// Access-Control-Allow-Origin: *), so a save that resolves is an image that IS on the device.
const _mediaSrc = new Map(); // url -> object URL, one per image for the life of the page
export async function saveMediaOffline(entry) {
  if (!entry || !entry.url || !/^https?:/.test(entry.url)) throw new Error("This image can't be saved");
  requestPersistentStorage();
  const res = await fetch(entry.url, { mode: "cors" });
  if (!res.ok) throw new Error("Couldn't download the image (" + res.status + ")");
  const blob = await res.blob();
  try {
    await idbPutAll("media", [{ url: entry.url, kind: entry.kind, routeId: entry.routeId || null, areaId: entry.areaId || null, row: entry.row || {}, blob, bytes: blob.size, savedAt: Date.now(), pack: !!entry.pack }]);
  } catch (err) {
    if (err && (err.name === "QuotaExceededError" || /quota/i.test(err.message || ""))) throw new Error("Not enough device storage — free some space and try again");
    // Downloaded, and the browser would not keep it: a private window (Safari's Private Browsing refuses
    // image Blobs). A rejected IndexedDB transaction can reject with no error object at all.
    const refused = new Error("This browser won’t keep images — a private window doesn’t store them");
    refused.code = "no_write";
    throw refused;
  }
}
export async function removeMediaOffline(url) {
  await idbDelete("media", url);
  const u = _mediaSrc.get(url);
  if (u) { try { URL.revokeObjectURL(u); } catch (e) { /* ignore */ } _mediaSrc.delete(url); }
}
// Everything saved, WITHOUT the bytes — for the saved-state of the buttons and the storage line.
export async function savedMediaList() {
  try { return (await idbGetAll("media")).map(({ blob: _b, ...m }) => m); } catch (e) { return []; }
}
// An object URL for a saved image, or null. Cached so a list of tiles does not mint one per render.
export async function mediaObjectUrl(url) {
  if (!url) return null;
  if (_mediaSrc.has(url)) return _mediaSrc.get(url);
  let m = null;
  try { m = await idbGet("media", url); } catch (e) { return null; }
  if (!m || !m.blob) return null;
  const u = URL.createObjectURL(m.blob);
  _mediaSrc.set(url, u);
  return u;
}
// Saved topo rows for one route, newest first, in the shape useRouteTopos returns. Media is indexed
// by area, so the route's own rows are picked out of it: a topo belongs to the route page it was
// posted from (0364), or carries a line drawn for it (0578). `undefined` when none are saved, so
// orOfflineExact keeps the network error (and its "couldn't load" copy).
export async function offlineSavedTopos(areaId, routeId) {
  if (!areaId || !routeId) return undefined;
  let rows = [];
  try { rows = await idbIndexAll("media", "areaId", areaId); } catch (e) { return undefined; }
  rows = rows.filter((m) => m.kind === "topo" && m.row && (m.row.route_id === routeId || (Array.isArray(m.row.topo_lines) && m.row.topo_lines.some((l) => l && l.route_id === routeId))));
  const topos = rows.map((m) => m.row)
    .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  return topos.length ? stamp(topos, Math.min(...rows.filter((m) => m.kind === "topo").map((m) => m.savedAt || 0)), "media") : undefined;
}

// ── SEARCH EVERYTHING ON THIS DEVICE (owner 2026-11-18) ──────────────────────
// The phone's Climbs tab searches only what the climber DOWNLOADED ("the normal app will only allow
// users to view areas and routes that they have downloaded"): every completed state download, plus
// single climbs saved to the trip pack. IndexedDB has no name index, and a whole-state scan costs
// seconds on Washington (14k rows, see deviceFirstScan in lib/db.js), so the names are read ONCE into
// a thin in-memory index — id, name, its canonical spelling, area, state — and every keystroke filters
// that. The index is keyed by which states completed and when, so a new download, an update or a
// removal rebuilds it; the full row is read back by id only for the hits that are shown.
let _deviceIndex = null; // { key, promise }
async function deviceIndexKey() {
  const ok = await completeStates();
  let packN = 0;
  try { packN = (await idbGetAll("pack")).length; } catch (e) { packN = 0; }
  return { ok, key: [...ok.entries()].map(([k, v]) => k + ":" + v).sort().join("|") + "#" + packN };
}
async function buildDeviceIndex(ok) {
  const areas = [], routes = [], stateName = new Map(), stateRows = [];
  for (const st of ok.keys()) {
    const as = await idbIndexAll("areas", "_state", st);
    for (const a of as) {
      if (a.area_type === "state") { stateName.set(st, a.name); stateRows.push({ id: a.id, name: a.name, area_type: "state" }); }
      areas.push({ id: a.id, name: a.name, lname: searchCanon(a.name), area_type: a.area_type, route_count: a.route_count, parent_id: a.parent_id, path: a.path, _state: st });
    }
    const rs = await idbIndexAll("routes", "_state", st);
    for (const r of rs) routes.push({ id: r.id, name: r.name, lname: searchCanon(r.name), area_id: r.area_id, stars: numOrNull(r.stars), _state: st });
  }
  const areaById = new Map(areas.map((a) => [a.id, a]));
  // A packed climb is searchable too, unless its state is downloaded (that copy is already indexed).
  const packed = [];
  try {
    const have = new Set(routes.map((r) => r.id));
    for (const p of await idbGetAll("pack")) if (!p.seed && p.name && !have.has(p.id)) packed.push({ id: p.id, name: p.name, lname: searchCanon(p.name), area_id: p.area_id, stars: numOrNull(p.stars), _state: null, _pack: true, _areaName: p.areas ? p.areas.name : null });
  } catch (e) { /* no pack store yet: nothing packed */ }
  return { areas, routes: routes.concat(packed), areaById, stateName, stateRows: stateRows.sort((a, b) => a.name.localeCompare(b.name)), states: [...stateName.values()].sort((a, b) => a.localeCompare(b)), packs: packed.length };
}
async function deviceIndex() {
  const { ok, key } = await deviceIndexKey();
  if (!_deviceIndex || _deviceIndex.key !== key) {
    const promise = buildDeviceIndex(ok);
    _deviceIndex = { key, promise };
    promise.catch(() => { if (_deviceIndex && _deviceIndex.promise === promise) _deviceIndex = null; });
  }
  return _deviceIndex.promise;
}
// Build the index ahead of the first keystroke (the Climbs tab calls it on mount). Never throws.
export function warmDeviceSearch() { deviceIndex().catch(() => {}); }

// What the device can search: the downloaded states by name, and how many single climbs are packed.
export async function deviceSearchScope() {
  const ix = await deviceIndex();
  return { states: ix.states, stateRows: ix.stateRows, packs: ix.packs };
}

const placeWhere = (ix, a) => {
  const parent = a.parent_id ? ix.areaById.get(a.parent_id) : null;
  const st = a._state ? ix.stateName.get(a._state) : null;
  return [parent && parent.area_type !== "state" ? parent.name : null, st && st !== a.name ? st : null].filter(Boolean).join(", ");
};

// Areas on the device whose name matches every typed word (any spelling), ranked by the same
// relevance ladder as areas_in_subtree, then by climbs. `total` is the count before the limit.
export async function deviceAreaSearch(q, lim) {
  const qq = String(q || "").trim();
  const ix = await deviceIndex();
  // No letter or digit ("%", "'") is no search: searchMatches would pass every name, listing the whole device.
  if (!qq || !searchTokens(qq).length) return { rows: [], total: 0, states: ix.states };
  const raw = searchCanon(qq), bare = deHonorific(raw);
  const hits = ix.areas.filter((a) => a.area_type !== "state" && searchMatches(qq, a.name));
  hits.sort((x, y) => (areaScore(y.lname, deHonorific(y.lname), raw, bare) - areaScore(x.lname, deHonorific(x.lname), raw, bare))
    || cmpNullsLast(numOrNull(x.route_count), numOrNull(y.route_count), true)
    || String(x.name || "").localeCompare(String(y.name || "")));
  const rows = hits.slice(0, Number(lim) || 40).map((a) => ({ id: a.id, name: a.name, area_type: a.area_type, route_count: a.route_count, path: a.path, where: placeWhere(ix, a) }));
  return { rows, total: hits.length, states: ix.states };
}

// Climbs on the device whose name matches, ranked the same way, then by stars. Each shown hit is
// read back whole by id (a bare `routes` row, as routes_in_subtree returns one; a packed climb keeps
// its `areas` embed), with `areaName` naming where it is.
export async function deviceRouteSearch(q, lim) {
  const qq = String(q || "").trim();
  const ix = await deviceIndex();
  // No letter or digit ("%", "'") is no search: searchMatches would pass every name, listing the whole device.
  if (!qq || !searchTokens(qq).length) return { rows: [], total: 0, states: ix.states };
  const raw = searchCanon(qq), bare = deHonorific(raw);
  const hits = ix.routes.filter((r) => searchMatches(qq, r.name));
  hits.sort((x, y) => (areaScore(y.lname, deHonorific(y.lname), raw, bare) - areaScore(x.lname, deHonorific(x.lname), raw, bare))
    || cmpNullsLast(x.stars, y.stars, true)
    || String(x.name || "").localeCompare(String(y.name || "")));
  const rows = [];
  for (const h of hits.slice(0, Number(lim) || 40)) {
    let row = null;
    try { row = await idbGet(h._pack ? "pack" : "routes", h.id); } catch (e) { row = null; }
    if (!row) continue;
    // The device's own bookkeeping is stripped, so a hit is the catalog's row shape.
    const clean = { ...row };
    for (const k of ["_snap", "_wx", "_state", "packedAt", "refreshedAt"]) delete clean[k];
    const area = h.area_id ? ix.areaById.get(h.area_id) : null;
    // WHERE it is, the way every route search prints it: the area, up to two levels above it, then the
    // state (placeLine). A downloaded area walks its parents on the device; a packed climb reads its own
    // area embed. Many routes share a name (owner, 2026-11-24).
    const up = [];
    for (let c = area, g = 0; c && g < 12; c = c.parent_id ? ix.areaById.get(c.parent_id) : null, g++) {
      if (c.area_type === "state" || c.area_type === "country" || c.area_type === "world") break;
      up.unshift(c.name);
    }
    const emb = !area && row.areas ? row.areas : null;
    if (emb) for (let c = emb, g = 0; c && g < 8; c = c.parent, g++) {
      if (c.area_type === "state" || c.area_type === "country" || c.area_type === "world") break;
      up.unshift(c.name);
    }
    const st = area ? (area._state ? ix.stateName.get(area._state) : "") : emb ? stateFromPath(emb.path) : "";
    const areaName = placeLine(up, st || "") || h._areaName || null;
    rows.push({ ...clean, areaName });
  }
  return { rows, total: hits.length, states: ix.states };
}

// ── the log outbox ───────────────────────────────────────────────────────────
// A logged climb is the climber's own record first (owner, 2026-12-09), and the place it is most
// often written is a trailhead with no signal. Until this, a save that could not reach the account
// lived in React state alone: "try logging it again", and gone on the next reload.
//
// Every save of a signed-in climber's log is written here BEFORE it is sent, and taken out when the
// account has it. Whatever is still here is waiting: App lists it in Completed as "Waiting to send"
// and sends it again when the connection is back, on this visit or the next. Keyed by account, so a
// log waiting for one climber is never shown to, or sent as, the next person to use the phone.
//
// One meta row per account: { items: { [logId]: { entry, isCond, dbId, rowId, at } } }.
//   entry  the log as the form built it, less photos that exist only in this tab (a blob: URL is
//          dead after a reload; the count that could not be kept is on entry._photosNotKept)
//   dbId   the account row, when the log already had one
//   rowId  the id this log's FIRST insert asks for, so a retry of an insert whose answer was lost
//          asks for the same row and is recognised, not stored twice
//   at     a stamp of that save: a send that finishes drops only the copy it sent
const LOG_OUTBOX_KEY = (who) => "log-outbox:" + who;

/** Every log of this account still waiting to reach it, by log id. REJECTS on a storage error, so a failed read is never "nothing is waiting". */
export async function logOutbox(who) {
  const row = await idbGet("meta", LOG_OUTBOX_KEY(who));
  return row && row.items && typeof row.items === "object" ? row.items : {};
}
// read and write in ONE readwrite transaction: two saves a moment apart must not each write back the list the other read
async function logOutboxEdit(who, change) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction("meta", "readwrite");
    const s = t.objectStore("meta");
    const req = s.get(LOG_OUTBOX_KEY(who));
    req.onsuccess = () => { const items = Object.assign({}, req.result && req.result.items); change(items); s.put({ key: LOG_OUTBOX_KEY(who), items, savedAt: Date.now() }); };
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
/** Keep a log on the device until the account has it. */
export function logOutboxPut(who, id, item) { return logOutboxEdit(who, (items) => { items[id] = item; }); }
/** The account has it (or the climber deleted it). With `at`, the copy stamped so AND any older one: a save that
 *  landed makes every earlier copy of that log stale (one whose own write to the device had failed left its
 *  predecessor behind, to be sent later over the newer row). A newer copy written meanwhile stays. */
export function logOutboxDrop(who, id, at) { return logOutboxEdit(who, (items) => { if (items[id] && (at == null || items[id].at <= at)) delete items[id]; }); }
