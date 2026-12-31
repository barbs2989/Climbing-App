// TWO DATA-TEAM SESSIONS ON ONE MACHINE (owner, 2026-12-30: "figure out a way to set them up automatically"). They share
// the batch folder and the committed records, so what only one may do at a time waits for a lock:
//   database   planning, previewing, publishing: two batches never plan the same climbs and never publish at once, and
//              the team never takes more than one place at the database gate
//   files      the research log, scoreboard, queue and lessons: each is read, changed and written back whole
//   activity   the unsent rows for the dashboard
// A lock is a file holding its owner's process id. An owner that died no longer holds it.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { dir } from "./batch.mjs";

const held = new Map();   // name -> depth: a process that has a lock may ask for it again
const file = (name) => path.join(dir("locks"), name + ".lock");
export const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const ownerOf = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return null; } };

/** One attempt. True when this process now holds the lock. */
export function tryLock(name) {
  if (held.has(name)) { held.set(name, held.get(name) + 1); return true; }
  const f = file(name), mine = `${process.pid} ${crypto.randomUUID()}`, tmp = `${f}.${process.pid}`;
  // written aside and then linked into place: the lock never exists without its owner's name in it
  const take = () => { fs.writeFileSync(tmp, mine); try { fs.linkSync(tmp, f); return true; } catch (e) { if (e.code !== "EEXIST") throw e; return false; } finally { fs.rmSync(tmp, { force: true }); } };
  let got = take();
  if (!got) {
    const was = ownerOf(f);
    if (was && !alive(Number(was.split(" ")[0]))) {
      // Moved aside, not deleted: if another process replaced the dead owner first, its lock is put straight back.
      const aside = `${f}.stale.${process.pid}`;
      try { fs.renameSync(f, aside); } catch { return false; }
      if (ownerOf(aside) !== was) { try { fs.linkSync(aside, f); } catch { /* taken again already */ } fs.rmSync(aside, { force: true }); return false; }
      fs.rmSync(aside, { force: true });
      got = take();
    }
  }
  if (got) held.set(name, 1);
  return got;
}
export function unlock(name) {
  const n = held.get(name) || 0;
  if (n > 1) return void held.set(name, n - 1);
  if (n === 1) { held.delete(name); fs.rmSync(file(name), { force: true }); }
}
process.on("exit", () => { for (const name of held.keys()) fs.rmSync(file(name), { force: true }); });

function waitFor(name, maxMs) {
  const until = Date.now() + maxMs;
  let told = false;
  while (!tryLock(name)) {
    if (Date.now() > until) throw new Error(`another data-team session has held the ${name} lock for ${Math.round(maxMs / 60000)} minutes`);
    if (!told && name === "database") { console.error("another data-team session is using the database; waiting for it…"); told = true; }
    pause(name === "database" ? 2000 : 100);
  }
}
/** Run `fn` (plain or async) holding the lock; waits for it. */
export function withLock(name, fn, maxMs = name === "database" ? 3 * 3600e3 : 10 * 60e3) {
  waitFor(name, maxMs);
  let r;
  try { r = fn(); } catch (e) { unlock(name); throw e; }
  if (r && typeof r.then === "function") return r.finally(() => unlock(name));
  unlock(name);
  return r;
}
