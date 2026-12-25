// Owner's note, 2026-12-25 (Pervertical Sanctuary): "The description has a pitch by pitch breakdown there. We
// need to move that to the route breakdown section ... Audit the whole app ... Make that standing rule."
//
// The plan (audits/pitch-lists-out-of-descriptions/plan.json) was built from the catalog snapshot: every route
// whose `overview` or `description` held a numbered pitch list (P1 and P2 at least). Each text was SORTED, not
// rewritten: `keep` is the original words minus the list, and `rows` are the list's own words as breakdown rows
// (BRIEF.md beside the plan; every result was checked word for word against its source before it got here).
//   - a route that already has a breakdown with at least as many rows: only the description loses the list;
//   - a route with no breakdown: the rows become its pitch_detail;
//   - a route whose breakdown has FEWER rows than the text lists: left alone and reported.
// A row is written only if the live text still equals the text the plan was built from.
//   node scripts/oneoff/move-pitch-lists-out-of-descriptions-2026-12-25.mjs            (dry run)
//   node scripts/oneoff/move-pitch-lists-out-of-descriptions-2026-12-25.mjs --apply
import fs from "fs";
import { requireServiceKey, patchRow, selectAllIn } from "../lib/supabase-env.mjs";

const DIR = new URL("../../audits/pitch-lists-out-of-descriptions/", import.meta.url);
const plan = JSON.parse(fs.readFileSync(new URL("plan.json", DIR), "utf8"));
const apply = process.argv.includes("--apply");
const key = requireServiceKey();
const RB = new URL("rollback.json", DIR), DONE = new URL("result.json", DIR);
const rollback = fs.existsSync(RB) ? JSON.parse(fs.readFileSync(RB, "utf8")) : {};
const result = fs.existsSync(DONE) ? JSON.parse(fs.readFileSync(DONE, "utf8")) : { written: [], skipped: {} };
const done = new Set(result.written);

const live = new Map((await selectAllIn("routes", "id,area_id,overview,description,pitch_detail", "id", plan.map((p) => p.id), { key })).map((r) => [r.id, r]));
const FT = 0.3048;
const toRow = (p) => {
  const o = { pitch: String(p.pitch) };
  if (p.grade) o.grade = String(p.grade);
  if (p.lengthM != null) o.lengthM = Math.round(p.lengthM); else if (p.lengthFt != null) o.lengthM = Math.round(p.lengthFt * FT);
  if (p.notes) o.notes = String(p.notes).trim();
  return o;
};
const skip = (id, why) => { result.skipped[id] = why; };
let n = 0, withRows = 0;
for (const p of plan) {
  if (done.has(p.id)) continue;
  const r = live.get(p.id);
  if (!r) { skip(p.id, "row not found"); continue; }
  if (r.area_id !== p.area_id) { skip(p.id, "area changed"); continue; }
  if (r[p.col] !== p.was) { skip(p.id, "text changed since the plan"); continue; }
  const pd = r.pitch_detail, hasPd = Array.isArray(pd) && pd.length > 0;
  const body = { [p.col]: p.keep ? p.keep : null };
  if (p.rows.length) {
    if (hasPd) { skip(p.id, `breakdown has ${pd.length} rows, the text lists ${p.rows.length}: left for a hand merge`); continue; }
    body.pitch_detail = p.rows.map(toRow); withRows++;
  } else if (!hasPd) { skip(p.id, "no breakdown on file and no rows in the plan"); continue; }
  n++;
  if (!apply) continue;
  rollback[p.id] = { [p.col]: r[p.col], ...(body.pitch_detail ? { pitch_detail: pd ?? null } : {}) };
  fs.writeFileSync(RB, JSON.stringify(rollback, null, 1));
  await patchRow("routes", p.id, body, { filter: `area_id=eq.${p.area_id}` });
  result.written.push(p.id); delete result.skipped[p.id];
  if (result.written.length % 25 === 0) { fs.writeFileSync(DONE, JSON.stringify(result, null, 1)); console.log("written", result.written.length); }
}
if (apply) fs.writeFileSync(DONE, JSON.stringify(result, null, 1));
console.log(apply ? "applied" : "dry run", { toWrite: n, withNewBreakdown: withRows, alreadyDone: done.size, skipped: Object.keys(result.skipped).length });
if (apply) {
  // Re-read and reconcile: a 200 is not evidence the data changed.
  const after = new Map((await selectAllIn("routes", "id,overview,description,pitch_detail", "id", result.written, { key })).map((r) => [r.id, r]));
  let wrong = 0;
  for (const p of plan) { if (!result.written.includes(p.id)) continue; const a = after.get(p.id); if (!a || (a[p.col] ?? "") !== (p.keep || "") || (p.rows.length && (!Array.isArray(a.pitch_detail) || a.pitch_detail.length !== p.rows.length))) { wrong++; console.log("MISMATCH", p.id); } }
  console.log("re-read:", result.written.length, "written,", wrong, "mismatched");
}
