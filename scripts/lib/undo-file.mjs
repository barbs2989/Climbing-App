// WHERE AN UNDO FILE GOES: records/undo/, one folder outside scripts/, named so no run can replace another's.
//
// Every job used to build its own path. 2,257 undo files ended up beside the scripts, and 18 jobs saved
// under a FIXED name, so running a finished repair a second time replaced the saved "before" values with
// nothing. The name here carries the time to the millisecond, and saveNew() refuses to write over a file.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const UNDO_DIR = "records/undo";

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** `records/undo/<job>-2026-12-24T18-03-22-417Z.json` (absolute). `dir` overrides the folder. */
export function undoPath(job, dir) {
  if (!slug(job)) throw new Error("undoPath: name the job, so its undo file can be found again");
  const folder = path.resolve(ROOT, dir || UNDO_DIR);
  fs.mkdirSync(folder, { recursive: true });
  return path.join(folder, `${slug(job)}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
}

/** Write a NEW file; throws rather than replace one that exists. */
export function saveNew(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 1) + "\n", { flag: "wx" });
}

/**
 * Ask the shared database gate (~/dev/db-throttle) whether the live app's reads are still quick.
 * False means stop now. A machine without the gate has nothing to ask, so it answers true.
 */
export function databaseIsQuick() {
  const gate = path.join(process.env.HOME || "", "dev/db-throttle/dbslot.mjs");
  if (!fs.existsSync(gate)) return true;
  try { execFileSync(process.execPath, [gate, "check"], { stdio: "ignore" }); return true; }
  catch (e) { return e.status !== 1; }
}
