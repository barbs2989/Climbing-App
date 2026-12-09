// TARGET-DAY WRITES STILL IN FLIGHT (review 2026-12-09). Since 0561 a signed-in climber's Target day
// is saved to the account; the screen shows it at once and the write lands later. Two readers needed
// to know about that gap and did not:
//   - App's hydration replaced objDates with the account's copy on every refetch, so a refetch landing
//     mid-write made the day the climber just picked vanish until its own write landed. It now lays
//     the in-flight writes over the account's copy (overlayPendingTargetDays).
//   - ObjectivesList rolled a failed write back to the day it replaced, even when a LATER write of
//     the same climb had since succeeded, wiping the newer day. It now rolls back only the latest
//     write of that climb (isLatestTargetWrite).
// Module state, one per tab: the writes this tab started, keyed by route id.
const pending = new Map();
let seq = 0;

/** Record a write about to start; returns its sequence number. `day` is YYYY-MM-DD or null (cleared). */
export function beginTargetWrite(routeId, day) {
  seq += 1;
  pending.set(routeId, { seq, day: day || null });
  return seq;
}

/** True while `n` is the newest write this tab started for the climb. */
export function isLatestTargetWrite(routeId, n) {
  const p = pending.get(routeId);
  return !!p && p.seq === n;
}

/** The write `n` has finished (either way); forget it unless a newer one has replaced it. */
export function endTargetWrite(routeId, n) {
  if (isLatestTargetWrite(routeId, n)) pending.delete(routeId);
}

/** The account's days with this tab's in-flight writes laid over them. */
export function overlayPendingTargetDays(server) {
  if (!pending.size) return server;
  const out = Object.assign({}, server || {});
  pending.forEach((p, rid) => { if (p.day) out[rid] = p.day; else delete out[rid]; });
  return out;
}
