// merge-or-delete.mjs — the ONE command that merges or deletes a climb or an area. A job that finds a
// duplicate, or a row that should not exist, writes a plan and runs this; it never types its own list of
// tables to check. The rules, and what it can and cannot see, are in scripts/lib/merge-or-delete.mjs.
//
//   node scripts/pipeline/merge-or-delete.mjs --plan plan.json            preview: reads only
//   node scripts/pipeline/merge-or-delete.mjs --plan plan.json --apply    [--batch 8] [--pause-ms 15000]
//
// plan.json is a list of steps, each READ and decided beforehand (`why` says how):
//   { "op": "merge", "kind": "route", "keep": id, "keepName": "...", "keepIn": area id,
//     "drop": id, "dropName": "...", "dropIn": area id, "why": "..." }
//   { "op": "merge", "kind": "area", ...the same, `keepIn`/`dropIn` being parent ids...,
//     "climbs": 3, "subAreas": 0 }         what the twin holds; both move to the keeper
//   { "op": "delete", "kind": "route" | "area", "drop": id, "dropName": "...", "dropIn": id, "why": "..." }
// "moveRefs": true on a merge also moves every climber's row from the twin to the keeper. Without it, a twin
// that anything points at is SKIPPED and reported. A delete is always skipped while anything points at the row.
//
// Before a write, the full catalog rows and the KEYS of every row pointing at them go to records/undo/.
import { readFileSync, writeFileSync, appendFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { requireServiceKey, selectAllIn } from "../lib/supabase-env.mjs";
import { undoPath, saveNew, databaseIsQuick } from "../lib/undo-file.mjs";
import { KINDS, planErrors, refsSql, pointingSql, stepSql } from "../lib/merge-or-delete.mjs";

const arg = (k) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : null; };
const PLAN = arg("plan"), APPLY = process.argv.includes("--apply"), BATCH = +(arg("batch") || 8), PAUSE = +(arg("pause-ms") || 15000);
if (!PLAN) { console.error("usage: --plan plan.json [--apply]"); process.exit(2); }
const plan = JSON.parse(readFileSync(PLAN, "utf8"));
const bad = planErrors(plan);
if (bad.length) { console.error("plan refused, nothing read or written:\n  " + bad.join("\n  ")); process.exit(2); }

const key = requireServiceKey();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = path.join(mkdtempSync(path.join(process.env.CLAUDE_JOB_DIR ? path.join(process.env.CLAUDE_JOB_DIR, "tmp") : os.tmpdir(), "merge-or-delete-")), "q.sql");
// Reads name CLI 3, the only one with --read-only. A write goes through the installed CLI, which may ask
// for confirmation: that is the owner's to give (SUPABASE_YES), so it is never passed from here.
function sql(text, write) {
  writeFileSync(tmp, text);
  const cli = write ? ["supabase", "db", "query"] : ["--yes", "supabase@3", "db", "query", "--read-only"];
  for (let t = 0; ; t++) {
    try {
      const out = execFileSync(NPX, [...NPX_PRE, ...cli, "--linked", "--output-format", "json", "-f", tmp], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
      const at = out.indexOf("{"), j = at >= 0 ? JSON.parse(out.slice(at)) : null;
      if (j && j._tag === "Error") throw Object.assign(new Error("cli error"), { stdout: out, stderr: "" }); // the CLI can print an Error on stdout
      if (!write && !Array.isArray(j && j.rows)) throw new Error(`unreadable answer: ${out.slice(0, 200)}`);
      return j;
    } catch (e) {
      const msg = [e.stdout, e.stderr, e.message].filter(Boolean).map(String).join(" ").replace(/Initialising login role\.\.\.\s*/g, "");
      if (/SKIP /.test(msg) || t >= 1 || !/timeout|57014|HTTP 5\d\d|status 5\d\d|ECONN|terminated/i.test(msg)) throw new Error(msg.slice(0, 900));
      execFileSync("sleep", ["60"]);
    }
  }
}

const refs = {};
for (const kind of new Set(plan.map((s) => s.kind))) {
  refs[kind] = sql(refsSql(kind)).rows;
  if (refs[kind].length < 10) throw new Error(`only ${refs[kind].length} columns found pointing at ${KINDS[kind].table}: the lookup broke, nothing written`);
  console.log(`${refs[kind].length} columns can point at a row of ${KINDS[kind].table}`);
}

const undo = { job: "merge-or-delete", plan: PLAN, steps: [] };
const undoFile = APPLY ? undoPath(`merge-or-delete-${path.basename(PLAN, ".json")}`) : null;
const LOG = PLAN.replace(/\.json$/, "") + ".log.jsonl";
const log = (o) => appendFileSync(LOG, JSON.stringify(o) + "\n");
if (undoFile) saveNew(undoFile, undo);
const present = async (part) => {
  const m = new Map();
  for (const kind of new Set(part.map((s) => s.kind)))
    for (const row of await selectAllIn(KINDS[kind].table, "*", "id", new Set(part.filter((s) => s.kind === kind).flatMap((s) => [s.keep, s.drop].filter(Boolean))), { key, pageSize: 200 })) m.set(`${kind} ${row.id}`, row);
  return m;
};

let done = 0, skipped = 0;
for (let i = 0; i < plan.length; i += BATCH) {
  const part = plan.slice(i, i + BATCH), rows = await present(part), pointing = {};
  for (const kind of new Set(part.map((s) => s.kind))) pointing[kind] = sql(pointingSql(refs[kind], [...new Set(part.filter((s) => s.kind === kind).map((s) => s.drop))])).rows;
  const status = new Map();
  for (const s of part) {
    const at = pointing[s.kind].filter((p) => p.id === s.drop), counts = {};
    for (const p of at) counts[`${p.tbl}.${p.col}`] = (counts[`${p.tbl}.${p.col}`] || 0) + 1;
    const line = `${s.op} ${s.kind} ${s.drop}${s.keep ? " -> " + s.keep : ""}`, what = Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(" ") || "nothing";
    if (!APPLY) {
      const [k, d] = [rows.get(`${s.kind} ${s.keep}`), rows.get(`${s.kind} ${s.drop}`)], col = KINDS[s.kind].parent;
      const moved = [!d || d.name !== s.dropName || d[col] !== s.dropIn ? s.drop : null, s.keep && (!k || k.name !== s.keepName || k[col] !== s.keepIn) ? s.keep : null].filter(Boolean);
      console.log(`${line}\n    pointing at it: ${what}${moved.length ? `\n    WOULD SKIP: ${moved.join(" and ")} not where the plan read it` : ""}`);
      continue;
    }
    undo.steps.push({ step: s, before: { keep: rows.get(`${s.kind} ${s.keep}`) || null, drop: rows.get(`${s.kind} ${s.drop}`) || null }, pointing: at });
    writeFileSync(undoFile, JSON.stringify(undo, null, 1) + "\n");
    try { sql(stepSql(s), true); done++; status.set(s, "done"); log({ ...s, status: "done" }); console.log(`done    ${line}`); }
    catch (e) {
      const at = e.message.indexOf("SKIP "), why = at < 0 ? null : e.message.slice(at).split(/\n|\\n/)[0].replace(/\\/g, "").slice(0, 400);
      if (!why) { log({ ...s, status: "failed", why: e.message }); console.error(`UNEXPECTED FAILURE on ${line}, stopping: ${e.message}\n${done} done; undo file ${undoFile}`); process.exit(1); }
      skipped++; status.set(s, "skipped"); log({ ...s, status: "skipped", reason: why }); console.log(`skipped ${line}: ${why}`);
    }
    await sleep(1500);
  }
  if (!APPLY) continue;
  // a success message is not evidence: re-read what should be there and what should not
  const back = await present(part);
  for (const s of part) {
    const keeperGone = s.keep && status.get(s) === "done" && !back.has(`${s.kind} ${s.keep}`), dropThere = back.has(`${s.kind} ${s.drop}`), was = rows.has(`${s.kind} ${s.drop}`);
    if (keeperGone || (status.get(s) === "done" ? dropThere : was && !dropThere)) { console.error("RE-READ DOES NOT MATCH, stopping:", JSON.stringify(s), "undo file", undoFile); process.exit(1); }
  }
  if (i + BATCH < plan.length) {
    await sleep(PAUSE);
    if (!databaseIsQuick()) { console.error(`database slow: stopped after ${done} done. Re-run the same plan later; finished steps are skipped as "not where the plan read it".`); process.exit(3); }
  }
}
console.log(APPLY ? `${done} done, ${skipped} skipped; undo file ${path.relative(process.cwd(), undoFile)}` : `preview of ${plan.length} step(s), nothing written; add --apply to run it`);
if (skipped) process.exitCode = 1;
