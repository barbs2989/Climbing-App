// A trip time one section of a route page gave differently from another: each difference was read, then
// researched online, and audits/trip-time-mentions/plan.json holds the writes with their evidence
// (README.md there has the method). Kinds of write, each only if the live row still holds what the plan saw:
//   timing / itinerary / approach_variants / gain_ft / loss_ft   the whole column, compare-and-set;
//   text_edits   one small local edit, only if the live text holds `find` exactly once.
//   node scripts/oneoff/trip-time-mentions-2026-12-25.mjs            (dry run)
//   node scripts/oneoff/trip-time-mentions-2026-12-25.mjs --apply
import fs from "fs";
import { requireServiceKey, patchRow, selectAllIn } from "../lib/supabase-env.mjs";
import { hasPitchList } from "../../lib/pitchListInProse.js";
import { itineraryShapeErrors } from "../../lib/itineraryShape.js";

const DIR = new URL("../../audits/trip-time-mentions/", import.meta.url);
const plan = JSON.parse(fs.readFileSync(new URL("plan.json", DIR), "utf8"));
const apply = process.argv.includes("--apply");
const key = requireServiceKey();
const RB = new URL("rollback.json", DIR), DONE = new URL("result.json", DIR);
const rollback = fs.existsSync(RB) ? JSON.parse(fs.readFileSync(RB, "utf8")) : [];
const result = fs.existsSync(DONE) ? JSON.parse(fs.readFileSync(DONE, "utf8")) : { written: [], skipped: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// jsonb reorders keys and drops nothing: compare with sorted keys, and read a missing key as null.
const norm = (v) => v == null ? null : Array.isArray(v) ? v.map(norm) : typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] != null).map((k) => [k, norm(v[k])])) : v;
const eq = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
const TEXT = ["overview", "description", "beta", "approach", "descent_text", "descent", "bivy", "turnaround", "pro_tips", "commitment", "crux", "bail", "approach_logistics"];
const cols = [...new Set(["id", "area_id", "timing", "itinerary", "approach_variants", "gain_ft", "loss_ft", ...TEXT, ...plan.flatMap((p) => Object.keys(p.set))])].join(",");
const read = async () => new Map((await selectAllIn("routes", cols, "id", [...new Set(plan.map((p) => p.id))], { key })).map((r) => [r.id, r]));
const want = (p, r) => {
  const body = {}; const notes = [];
  for (const k of Object.keys(p.set)) {
    if (eq(r[k], p.set[k])) continue;
    if (!eq(r[k], p.seen[k])) { notes.push(`${k} changed since the plan`); continue; }
    if (k === "itinerary") { const e = itineraryShapeErrors(p.set[k], { complete: true }); if (e.length) { notes.push("plan shape: " + e[0]); continue; } }
    body[k] = p.set[k];
  }
  for (const e of p.text_edits || []) {
    const t = body[e.col] ?? r[e.col];
    if (typeof t !== "string") { notes.push(`${e.col} is not text`); continue; }
    if (t.includes(e.replace) && !t.includes(e.find)) continue;
    if (t.split(e.find).length !== 2) { notes.push(`${e.col}: the sentence is no longer there as the plan saw it`); continue; }
    const next = t.replace(e.find, e.replace);
    if (hasPitchList(next) && !hasPitchList(t)) { notes.push(`${e.col}: edit would add a pitch list`); continue; }
    body[e.col] = next;
  }
  return { body, notes };
};
if (!process.argv.includes("--slow-ok")) { const t0 = Date.now(); await selectAllIn("routes", "id", "id", [plan[0].id], { key }); if (Date.now() - t0 > 8000) { console.log("a keyed read took", Date.now() - t0, "ms: the database is slow, stopping"); process.exit(2); } }
const live = await read();
let n = 0;
for (const p of plan) {
  const r = live.get(p.id);
  if (!r) { result.skipped[p.id] = "row not found"; continue; }
  if (r.area_id !== p.area_id) { result.skipped[p.id] = "area changed"; continue; }
  const { body, notes } = want(p, r);
  if (notes.length) result.skipped[p.id] = notes.join("; "); else delete result.skipped[p.id];
  if (!Object.keys(body).length) continue;
  n++;
  if (!apply) { console.log("would write", p.id, Object.keys(body).join(",")); continue; }
  rollback.push({ id: p.id, area_id: p.area_id, ...Object.fromEntries(Object.keys(body).map((k) => [k, r[k]])) });
  fs.writeFileSync(RB, JSON.stringify(rollback, null, 1));
  const t0 = Date.now();
  await patchRow("routes", p.id, body, { filter: `area_id=eq.${p.area_id}` });
  if (Date.now() - t0 > 10000) { console.log("a write took", Date.now() - t0, "ms: stopping; re-run later, written rows are skipped"); p._wrote = body; result.written.push(p.id); break; }
  p._wrote = body; if (!result.written.includes(p.id)) result.written.push(p.id);
  await sleep(1100);
}
if (apply) fs.writeFileSync(DONE, JSON.stringify(result, null, 1));
console.log(apply ? "applied" : "dry run", { toWrite: n, skipped: result.skipped });
if (apply) {
  const after = await read(); let wrong = 0, checked = 0;
  for (const p of plan) { if (!p._wrote) continue; checked++; for (const k of Object.keys(p._wrote)) if (!eq(after.get(p.id)?.[k], p._wrote[k])) { wrong++; console.log("MISMATCH", p.id, k); } }
  console.log("re-read:", checked, "rows written,", wrong, "mismatched");
}
