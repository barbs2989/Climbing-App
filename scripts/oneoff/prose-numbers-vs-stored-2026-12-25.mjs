// Where a route's text states a whole-route figure (pitch count, gain) that its stat tile contradicts.
// Census on the catalog snapshot (542 pattern hits), read one by one (56 real candidates), each researched
// against the route's published page(s): audits/prose-numbers-vs-stored/ (plan.json = the writes with their
// evidence, no-change.json = both fine or unresolved). Two kinds of write:
//   set   the stored figure was wrong: routes.pitches / gain_ft, only if it still holds the value the plan saw;
//   timing  one route (Mount Roosevelt): the car-to-car time, its unsourced legs dropped;
//   text  the sentence was wrong: one small local edit, only if the live text holds the plan's `find` exactly once.
//   node scripts/oneoff/prose-numbers-vs-stored-2026-12-25.mjs            (dry run)
//   node scripts/oneoff/prose-numbers-vs-stored-2026-12-25.mjs --apply
import fs from "fs";
import { requireServiceKey, patchRow, selectAllIn } from "../lib/supabase-env.mjs";
import { hasPitchList } from "../../lib/pitchListInProse.js";

const DIR = new URL("../../audits/prose-numbers-vs-stored/", import.meta.url);
const plan = JSON.parse(fs.readFileSync(new URL("plan.json", DIR), "utf8"));
const apply = process.argv.includes("--apply");
const key = requireServiceKey();
const RB = new URL("rollback.json", DIR), DONE = new URL("result.json", DIR);
const rollback = fs.existsSync(RB) ? JSON.parse(fs.readFileSync(RB, "utf8")) : [];
const result = fs.existsSync(DONE) ? JSON.parse(fs.readFileSync(DONE, "utf8")) : { written: [], skipped: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tag = (p) => `${p.id}:${p.action === "set" ? Object.keys(p.set)[0] : p.col}`;
const read = async () => new Map((await selectAllIn("routes", "id,area_id,pitches,gain_ft,timing,overview,description,beta,approach,descent_text", "id", [...new Set(plan.map((p) => p.id))], { key })).map((r) => [r.id, r]));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const want = (p, r) => {
  if (p.action === "timing") return eq(r.timing, p.stored) ? { timing: p.set_timing } : eq(r.timing, p.set_timing) ? "already" : "timing changed since the plan";
  if (p.action === "set") { const k = Object.keys(p.set)[0]; return r[k] === p.stored ? { [k]: p.set[k] } : r[k] === p.set[k] ? "already" : `${k} is ${r[k]}, the plan saw ${p.stored}`; }
  const t = r[p.col];
  if (typeof t !== "string") return `${p.col} is not text`;
  if (t.includes(p.replace) && !t.includes(p.find)) return "already";
  if (t.split(p.find).length !== 2) return "the sentence is no longer there as the plan saw it";
  const next = t.replace(p.find, p.replace);
  return hasPitchList(next) && !hasPitchList(t) ? "edit would add a pitch list" : { [p.col]: next };
};
const live = await read();
let n = 0;
for (const p of plan) {
  const r = live.get(p.id);
  if (!r) { result.skipped[tag(p)] = "row not found"; continue; }
  if (r.area_id !== p.area_id) { result.skipped[tag(p)] = "area changed"; continue; }
  const body = want(p, r);
  if (body === "already") { if (!result.written.includes(tag(p))) result.skipped[tag(p)] = "already holds the new value"; continue; }
  if (typeof body === "string") { result.skipped[tag(p)] = body; continue; }
  n++;
  if (!apply) { console.log("would write", tag(p), p.action === "set" ? JSON.stringify(body) : `"${p.find}" -> "${p.replace}"`); continue; }
  const k = Object.keys(body)[0];
  rollback.push({ id: p.id, area_id: p.area_id, [k]: r[k] });
  fs.writeFileSync(RB, JSON.stringify(rollback, null, 1));
  await patchRow("routes", p.id, body, { filter: `area_id=eq.${p.area_id}` });
  r[k] = body[k]; p._wrote = body;
  result.written.push(tag(p)); delete result.skipped[tag(p)];
  await sleep(1000);
}
if (apply) fs.writeFileSync(DONE, JSON.stringify(result, null, 1));
console.log(apply ? "applied" : "dry run", { toWrite: n, skipped: result.skipped });
if (apply) {
  const after = await read(); let wrong = 0, checked = 0;
  for (const p of plan) { if (!p._wrote) continue; checked++; const k = Object.keys(p._wrote)[0]; if (!eq(after.get(p.id)?.[k], p._wrote[k])) { wrong++; console.log("MISMATCH", tag(p)); } }
  console.log("re-read:", checked, "written,", wrong, "mismatched");
}
