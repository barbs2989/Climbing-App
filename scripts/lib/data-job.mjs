// THE SKELETON OF A DATA JOB: hand it a plan, and it does the careful part the same way every time.
//
//   import { runDataJob } from "../lib/data-job.mjs";
//   await runDataJob({
//     job: "fix-sahale-pins",                       // names the undo file
//     table: "routes",                              // default
//     plan: [{ id: "wa_...", expect: { name: "Sahale Arm", area_id: "wa_sahale" }, set: { season: "Jul-Sep" } }],
//   });
//
//   node my-job.mjs            prints every change and stops: nothing is written
//   node my-job.mjs --apply    writes
//
// In order:
//   1. The WHOLE plan is checked against the live rows: the id exists, `expect` matches (~91% of ids are
//      name-shaped, and a name is not evidence of which climb you are on), a trip plan clears
//      lib/itineraryShape.js, a pin list clears scripts/lib/pins.mjs (`dropPins: ["name"]` on a row says
//      which pins it means to remove). ONE refusal stops the job before any write.
//   2. The old values go to records/undo/<job>-<time>.json, all of them, before the first write.
//   3. One row at a time, through patchRow's one-a-second limit. A row somebody changed since step 1 is
//      left alone and reported.
//   4. Every row is read again and compared with the plan. Any difference, or a re-read that fails, fails
//      the job (exit 1): a 200 is not evidence the data changed.
//
// It UPDATES rows. To merge or delete a climb or area use scripts/pipeline/merge-or-delete.mjs.
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { patchRow, requireServiceKey, selectAllIn } from "./supabase-env.mjs";
import { undoPath, saveNew, databaseIsQuick, ROOT } from "./undo-file.mjs";
import { pinErrors } from "./pins.mjs";
import { itineraryShapeErrors } from "../../lib/itineraryShape.js";

const liveDb = {
  // wide columns (waypoints, gpx) run past the read limit at 1,000 rows a page
  read: (table, columns, ids) => selectAllIn(table, columns.join(","), "id", ids, { key: requireServiceKey(), pageSize: 200 }),
  write: (table, id, set) => patchRow(table, id, set),
  quick: databaseIsQuick,
};
const eq = (a, b) => isDeepStrictEqual(a ?? null, b ?? null);
const show = (v) => { const s = JSON.stringify(v ?? null); return s.length > 160 ? s.slice(0, 157) + "..." : s; };

function shapeErrors(plan) {
  if (!Array.isArray(plan) || !plan.length) return ["the plan is empty or not a list"];
  const out = [], seen = new Set();
  plan.forEach((p, i) => {
    const at = `row ${i + 1} (${(p && p.id) || "no id"})`;
    if (!p || typeof p.id !== "string" || !p.id) { out.push(`${at}: no id`); return; }
    if (seen.has(p.id)) out.push(`${at}: planned twice; put its columns in one entry`);
    seen.add(p.id);
    if (!p.expect || !Object.keys(p.expect).length) out.push(`${at}: no \`expect\`, so nothing proves this is the row you mean`);
    if (!p.set || !Object.keys(p.set).length) out.push(`${at}: nothing to set`);
    else if ("id" in p.set) out.push(`${at}: an id is never rewritten`);
    else for (const [k, v] of Object.entries(p.set)) if (v === undefined) out.push(`${at}: ${k} is undefined; write null to clear it`);
    if (p.dropPins && !(p.set && "waypoints" in p.set)) out.push(`${at}: dropPins without waypoints`);
  });
  return out;
}

/**
 * Run a job. Resolves to { applied, written, unchanged, refused, failed, undoFile } and sets process.exitCode to 1
 * when anything was refused or failed.
 * `apply` defaults to the --apply flag. `db` and `undoDir` exist for check:data-job.
 * @param {{ job: string, plan: any[], table?: string, apply?: boolean, db?: any, undoDir?: string, print?: (line: string) => void }} opts
 */
export async function runDataJob({ job, plan, table = "routes", apply = process.argv.includes("--apply"), db = liveDb, undoDir, print = console.log }) {
  if (!job) throw new Error("runDataJob: name the job");
  const result = { applied: apply, written: [], unchanged: [], refused: shapeErrors(plan), failed: [], undoFile: null };
  const end = (line) => { print(line); if (result.refused.length || result.failed.length) process.exitCode = 1; return result; };
  const refuse = () => { result.refused.forEach((e) => print(`  refused  ${e}`)); return end(`${job}: ${result.refused.length} problem(s). Nothing was written.`); };
  if (result.refused.length) return refuse();

  const columns = [...new Set(["id", ...plan.flatMap((p) => [...Object.keys(p.expect), ...Object.keys(p.set)])])];
  const readAll = async (ids) => new Map((await db.read(table, columns, ids)).map((r) => [r.id, r]));
  const before = await readAll(plan.map((p) => p.id));
  for (const p of plan) {
    const row = before.get(p.id);
    if (!row) { result.refused.push(`${p.id}: no such row in ${table}`); continue; }
    for (const [k, v] of Object.entries(p.expect)) if (!eq(row[k], v)) result.refused.push(`${p.id}: ${k} is ${show(row[k])}, the plan expects ${show(v)}`);
    if (table !== "routes") continue;
    if (p.set.itinerary != null) for (const e of itineraryShapeErrors(p.set.itinerary, { complete: true })) result.refused.push(`${p.id}: ${e}`);
    if ("waypoints" in p.set) for (const e of pinErrors(row.waypoints, p.set.waypoints, { drop: p.dropPins })) result.refused.push(`${p.id}: ${e}`);
  }
  if (result.refused.length) return refuse();

  const todo = [];
  for (const p of plan) {
    const row = before.get(p.id), set = Object.fromEntries(Object.entries(p.set).filter(([k, v]) => !eq(row[k], v)));
    if (!Object.keys(set).length) { result.unchanged.push(p.id); continue; }
    todo.push({ id: p.id, set, was: Object.fromEntries(Object.keys(set).map((k) => [k, row[k] ?? null])) });
    for (const k of Object.keys(set)) print(`  ${p.id}.${k}: ${show(row[k])} -> ${show(set[k])}`);
  }
  if (!apply) return end(`${job}: ${todo.length} row(s) would change, ${result.unchanged.length} already right. Nothing was written; add --apply to write.`);
  if (!todo.length) return end(`${job}: nothing to write, all ${result.unchanged.length} row(s) are already right.`);

  result.undoFile = undoPath(job, undoDir);
  saveNew(result.undoFile, { job, table, at: new Date().toISOString(), rows: todo.map(({ id, was, set }) => ({ id, before: was, wrote: set })) });
  const undoAt = path.relative(ROOT, result.undoFile);
  print(`  undo file: ${undoAt}`);
  try {
    for (const [i, t] of todo.entries()) {
      if (i && i % 50 === 0 && !(await db.quick())) { todo.slice(i).forEach((x) => result.failed.push(`${x.id}: not written, the database turned slow`)); break; }
      const now = (await readAll([t.id])).get(t.id), moved = Object.keys(t.was).filter((k) => !now || !eq(now[k], t.was[k]));
      if (moved.length) { result.failed.push(`${t.id}: ${moved.join(", ")} changed since the plan was checked; left alone`); continue; }
      await db.write(table, t.id, t.set);
      result.written.push(t.id);
    }
    const after = await readAll(result.written);
    for (const t of todo) if (result.written.includes(t.id))
      for (const k of Object.keys(t.set)) if (!after.has(t.id) || !eq(after.get(t.id)[k], t.set[k])) result.failed.push(`${t.id}: ${k} reads back as ${show(after.get(t.id) && after.get(t.id)[k])}, not what was written`);
  } catch (e) {
    result.failed.push(`stopped after ${result.written.length} of ${todo.length} row(s), and the result was NOT verified: ${e.message}`);
  }
  result.failed.forEach((e) => print(`  FAILED  ${e}`));
  return end(`${job}: ${result.written.length} written, ${result.unchanged.length} already right, ${result.failed.length} failed. Undo file: ${undoAt}`);
}
