// A PLACE AT THE DATABASE GATE (~/dev/db-throttle/dbslot.mjs), under the name data-team-<process id>.
//
// The wait runs INSIDE this process. It used to be a child running `dbslot.mjs acquire`: when a data-team command was
// killed while it waited, the child lived on, was given the place, and nobody ever released it. On 2026-12-30 that held
// one of the two places for over two hours, and three finished batches stood behind it.
//
// A command killed while it HOLDS a place still leaves it behind, so each wait first gives back the places whose
// process has died. Only names of our own form are touched: every other session's place is its own.
import { alive } from "./lock.mjs";

export const slotName = (pid = process.pid) => "data-team-" + pid;
/** The places to give back: ours by name, with no such process any more. */
export const deadSlots = (slots, isAlive = alive) => slots.map((s) => s.name).filter((n) => { const m = /^data-team-(\d+)$/.exec(n || ""); return !!m && !isAlive(Number(m[1])); });

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** Waits for a place. `gate` is the dbslot.mjs module. */
export async function takePlace(gate, id, { maxMs = 6 * 3600e3, everyMs = 30_000, isAlive = alive, wait = sleep, say = (s) => console.error(s) } = {}) {
  const until = Date.now() + maxMs;
  for (;;) {
    for (const name of deadSlots(gate.slots(), isAlive)) { gate.release(name); say(`gave back the database place of ${name}, which is no longer running`); }
    const r = await gate.tryAcquire(id);
    if (r.granted) return;
    if (Date.now() > until) throw new Error("the database gate did not grant a place: " + r.why);
    await wait(everyMs);
  }
}
