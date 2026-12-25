// The 20 routes whose `beta` text held a pitch-by-pitch list (left open by #4807). All 20 already had a full
// breakdown, so the list was a second copy: the beta keeps only its own words that are not the list (delete-only,
// checked word for word), and a fact the list alone carried, or a row the list and the route's published page
// both contradicted, went into that pitch_detail row (audits/pitch-lists-out-of-descriptions/beta/: BRIEF.md,
// plan.json with every change and its reason). A row is written only if the live beta and breakdown still equal
// what the plan was built from.
//   node scripts/oneoff/move-pitch-lists-out-of-beta-2026-12-25.mjs            (dry run)
//   node scripts/oneoff/move-pitch-lists-out-of-beta-2026-12-25.mjs --apply
import fs from "fs";
import { requireServiceKey, patchRow, selectAllIn } from "../lib/supabase-env.mjs";
import { hasPitchList } from "../../lib/pitchListInProse.js";

const DIR = new URL("../../audits/pitch-lists-out-of-descriptions/beta/", import.meta.url);
const plan = JSON.parse(fs.readFileSync(new URL("plan.json", DIR), "utf8"));
const apply = process.argv.includes("--apply");
const key = requireServiceKey();
const RB = new URL("rollback.json", DIR), DONE = new URL("result.json", DIR);
const rollback = fs.existsSync(RB) ? JSON.parse(fs.readFileSync(RB, "utf8")) : {};
const result = fs.existsSync(DONE) ? JSON.parse(fs.readFileSync(DONE, "utf8")) : { written: [], skipped: {} };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const read = async () => new Map((await selectAllIn("routes", "id,area_id,beta,pitch_detail", "id", plan.map((p) => p.id), { key })).map((r) => [r.id, r]));

const live = await read();
let n = 0;
for (const p of plan) {
  if (result.written.includes(p.id)) continue;
  const r = live.get(p.id);
  if (!r) { result.skipped[p.id] = "row not found"; continue; }
  if (r.area_id !== p.area_id) { result.skipped[p.id] = "area changed"; continue; }
  if (r.beta !== p.was_beta) { result.skipped[p.id] = "beta changed since the plan"; continue; }
  if (!eq(r.pitch_detail, p.was_pitch_detail)) { result.skipped[p.id] = "breakdown changed since the plan"; continue; }
  if (hasPitchList(p.keep)) { result.skipped[p.id] = "the kept text still holds a list"; continue; }
  const body = { beta: p.keep ? p.keep : null };
  if (p.pitch_detail) body.pitch_detail = p.pitch_detail;
  n++;
  if (!apply) continue;
  rollback[p.id] = { beta: r.beta, ...(p.pitch_detail ? { pitch_detail: r.pitch_detail } : {}) };
  fs.writeFileSync(RB, JSON.stringify(rollback, null, 1));
  await patchRow("routes", p.id, body, { filter: `area_id=eq.${p.area_id}` });
  result.written.push(p.id); delete result.skipped[p.id];
  await sleep(1000);
}
if (apply) fs.writeFileSync(DONE, JSON.stringify(result, null, 1));
console.log(apply ? "applied" : "dry run", { toWrite: n, alreadyDone: result.written.length - (apply ? n : 0), skipped: result.skipped });
if (apply) {
  const after = await read(); let wrong = 0;
  for (const p of plan) { if (!result.written.includes(p.id)) continue; const a = after.get(p.id); if (!a || (a.beta ?? "") !== (p.keep || "") || (p.pitch_detail && !eq(a.pitch_detail, p.pitch_detail))) { wrong++; console.log("MISMATCH", p.id); } }
  console.log("re-read:", result.written.length, "written,", wrong, "mismatched");
}
