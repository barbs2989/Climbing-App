// ONE BATCH, ONE FILE: it moves forward a stage at a time and every stage signs what it produced.
//
//   plan → research → evidence → review → write → copycheck → publish
//
// A stage's stamp is a fingerprint of the part of the file that stage produced. publish recomputes every one and
// refuses a batch with a missing stamp or a part that changed after it was checked. So a batch cannot skip a check,
// and nothing can be edited to get through one (owner, 2026-12-26: "the workflow would be clean").
// This is integrity, not security: it catches a skipped step or a hand edit, not a forger.
//
// The file lives OUTSIDE the repo (DATA_TEAM_HOME, default ~/dev/data-team), beside the saved copies of the pages
// the facts came from: a job's tmp folder is deleted with the job, and other sites' page text is not ours to commit.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

export const STAGES = ["plan", "research", "evidence", "review", "write", "copycheck", "publish"];
export const home = () => process.env.DATA_TEAM_HOME || path.join(os.homedir(), "dev", "data-team");
export const dir = (name) => { const d = path.join(home(), name); fs.mkdirSync(d, { recursive: true }); return d; };
export const batchPath = (id) => path.join(dir("batches"), id + ".json");

export function loadBatch(idOrPath) {
  const p = fs.existsSync(idOrPath) ? idOrPath : batchPath(idOrPath);
  if (!fs.existsSync(p)) throw new Error(`no such batch: ${idOrPath} (looked in ${path.dirname(batchPath("x"))})`);
  return JSON.parse(fs.readFileSync(p, "utf8"));
}
export function saveBatch(b) {
  const p = batchPath(b.id), tmp = p + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(b, null, 1));
  fs.renameSync(tmp, p);
  return p;
}

const sha = (v) => crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 24);
const ev = (e) => [e.url, e.quote, e.fact];
/** What each stage vouches for. Each covers only what that stage wrote, which no later stage may change. */
const PART = {
  plan: (b) => (b.targets || []).map((t) => [t.kind, t.id, t.area_id, t.wanted]),
  research: (b) => [(b.facts || []).map((f) => [f.id, f.target, f.field, f.value, (f.evidence || []).map(ev)]), b.dry || []],
  evidence: (b) => (b.facts || []).map((f) => [f.id, f.level, f.method, f.pre, f.needs_review || null, (f.evidence || []).map((e) => [e.found ?? null, e.group || null, !!e.official])]),
  review: (b) => (b.facts || []).map((f) => [f.id, f.verdict ? [f.verdict.decision, !!f.verdict.page_shows] : null, f.final || null]),
  write: (b) => (b.texts || []).map((t) => [t.target, t.field, t.value, t.facts_used, t.round]),
  copycheck: (b) => (b.texts || []).map((t) => [t.target, t.field, t.copy || null]),
  publish: (b) => b.published || null,
};
export const digest = (b, stage) => sha(PART[stage](b));

/** Sign a stage. Signing one clears every later stamp: what came after was checked against the old content. */
export function stamp(b, stage, extra = {}) {
  b.stages = b.stages || {};
  for (const s of STAGES.slice(STAGES.indexOf(stage) + 1)) delete b.stages[s];
  // A preview describes the batch as it was: once an earlier step runs again, it has to be made and read again.
  if (STAGES.indexOf(stage) < STAGES.indexOf("publish")) delete b.published;
  b.stages[stage] = { at: new Date().toISOString(), sha: digest(b, stage), ...extra };
  return b;
}

/** Missing or stale stamps for every stage up to and including `upTo`. Empty = the batch may go on. */
export function stampErrors(b, upTo) {
  const out = [];
  for (const s of STAGES.slice(0, STAGES.indexOf(upTo) + 1)) {
    const st = b.stages && b.stages[s];
    if (!st) { out.push(`${s}: not done`); continue; }
    if (st.sha !== digest(b, s)) out.push(`${s}: the batch changed after this step checked it`);
  }
  return out;
}

/** The stage a batch is waiting for. */
export const nextStage = (b) => STAGES.find((s) => !(b.stages && b.stages[s])) || null;

export const targetOf = (b, id) => (b.targets || []).find((t) => t.id === id) || null;
export const newBatchId = (line, now = new Date()) => {
  const d = now.toISOString().slice(0, 10), have = Math.max(0, ...fs.readdirSync(dir("batches")).filter((f) => f.startsWith(`dt-${d}-`)).map((f) => Number((f.match(/-(\d+)\.json$/) || [])[1]) || 0));
  return `dt-${d}-${line}-${String(have + 1).padStart(3, "0")}`;
};
