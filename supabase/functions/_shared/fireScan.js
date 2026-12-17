// FIRE TROUBLE AT A SAVED OBJECTIVE, as a PHONE PUSH (0592, 2026-12-09). The bell already shows it
// (fireAlertsFor in ./fireData.js, wired as _fireNotifs in the app); this is the same rule run on a
// schedule for climbers whose app is closed. send-push calls runFireScan on a signed { kind:
// "fire-scan" } call that pg_cron makes every hour (push_fire_scan in 0592).
//
// Every PERMISSION decision stays in SQL: push_fire_targets lists only climbers on the push
// allow-list, with a device, whose Objectives switch is on; push_fire_alert sends each alert id
// to each climber ONCE (push_fire_sent) and then goes through push_enqueue, which applies the
// blocks, the switch and the hourly cap again. This file only decides WHAT is happening where,
// with the app's own rule, and words it.
//
// Plain JavaScript with no imports but ./fireData.js, so check:fire runs it in Node with fakes.
import { firePlaces, fireAlertsFor, fmtContained } from "./fireData.js";

// One read per distinct PLACE across every climber, so a peak many people saved costs one pair of
// requests. Bounded: a run reads at most this many places, gently, one after another.
export const FIRE_SCAN_MAX_PLACES = 200;
export const FIRE_SCAN_CONCURRENCY = 8;

// The words on the phone. No times (the server does not know the climber's time zone or date
// setting) and the distance in both units (nor their unit setting); the route page has the rest.
export function firePushMessage(a) {
  const rs = a.place.routes, first = rs[0];
  const more = rs.length > 1 ? " and " + (rs.length - 1) + " more of your objectives" : "";
  if (a.kind === "rfw") {
    return {
      title: first.name,
      body: a.zone.label + " over it" + more + ". Weather in which a new fire starts easily and spreads fast.",
      url: "?route=" + first.id, tag: "fire-" + a.id,
    };
  }
  const mi = Math.round(a.fire.originMi), km = Math.round(a.fire.originMi * 1.609344);
  return {
    title: first.name,
    body: "Active fire near it" + more + ": " + a.fire.name + ", " + fmtContained(a.fire.contained) + ", " + mi + " mi (" + km + " km) from where it started.",
    url: "?route=" + first.id, tag: "fire-" + a.id,
  };
}

// targets: [{ user_id, route_id, route_name, lat, lng }] from push_fire_targets.
// fetchFires(lat, lng) -> { fires }, fetchWx(lat, lng) -> { zones }: the app's own readers.
// send(userId, alertId, message) -> Promise<boolean>: push_fire_alert (true when it was queued).
// A read that FAILS makes no alert for that place this hour; the next run asks again.
export async function runFireScan({ targets, fetchFires, fetchWx, send, now = Date.now(), maxPlaces = FIRE_SCAN_MAX_PLACES, concurrency = FIRE_SCAN_CONCURRENCY }) {
  const byUser = new Map();
  for (const t of targets || []) {
    // A missing coordinate is skipped, never read as 0: Number(null) is 0, which would put the
    // objective at 0°, 0° and read the fire feeds for the middle of the Atlantic (caught by check:fire).
    if (!t || !t.user_id || t.lat == null || t.lng == null || t.lat === "" || t.lng === "") continue;
    if (!byUser.has(t.user_id)) byUser.set(t.user_id, []);
    byUser.get(t.user_id).push({ id: t.route_id, name: t.route_name || "Your objective", lat: Number(t.lat), lng: Number(t.lng) });
  }
  const userPlaces = [...byUser].map(([u, objs]) => [u, firePlaces(objs)]);
  const places = new Map();
  // Places past the cap are COUNTED (`skippedPlaces`, in the summary and the function log), never dropped silently.
  const skipped = new Set();
  for (const [, ps] of userPlaces) for (const p of ps) if (!places.has(p.key)) { if (places.size < maxPlaces) places.set(p.key, p); else skipped.add(p.key); }
  const skippedPlaces = skipped.size; // distinct places, not one per climber who saved one
  const read = new Map();
  let failedReads = 0;
  // CONCURRENT reads, a few places at a time (review 2026-12-09): one after another took ~0.3 s a place
  // against the live feeds (15 places: 4.4 s), so 200 places would be about a minute — and every send
  // waits for every read. FIRE_SCAN_CONCURRENCY at once keeps a full run near 15 s and stays gentle on
  // the federal services.
  const queue = [...places.values()];
  const readOne = async (p) => {
    const [f, w] = await Promise.allSettled([fetchFires(p.lat, p.lng), fetchWx(p.lat, p.lng)]);
    if (f.status === "rejected") failedReads++;
    if (w.status === "rejected") failedReads++;
    read.set(p.key, { fires: f.status === "fulfilled" ? f.value.fires : null, zones: w.status === "fulfilled" ? w.value.zones : null });
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length) await readOne(queue.shift());
  }));
  let alerts = 0, sent = 0;
  for (const [u, ps] of userPlaces) {
    const results = ps.filter(p => read.has(p.key)).map(p => ({ place: p, ...read.get(p.key) }));
    for (const a of fireAlertsFor(results, now)) {
      alerts++;
      if (await send(u, a.id, firePushMessage(a))) sent++;
    }
  }
  return { climbers: byUser.size, places: places.size, skippedPlaces, failedReads, alerts, sent };
}
