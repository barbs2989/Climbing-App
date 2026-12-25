#!/usr/bin/env node
// The 23 routes move-pitch-lists-out-of-descriptions left: each already had a breakdown on file (filled after the
// snapshot the plan was cut from) that covers every pitch its description listed, so only the description changes.
// Dry run by default; --apply writes. Undo: audits/pitch-lists-out-of-descriptions/rollback-skipped-23.json.
import fs from "node:fs";
import { requireServiceKey, SUPABASE_URL, headers, patchRow } from "../lib/supabase-env.mjs";
const apply = process.argv.includes("--apply");
const key = requireServiceKey();
const dir = "audits/pitch-lists-out-of-descriptions/";
const plan = JSON.parse(fs.readFileSync(dir + "plan.json", "utf8"));
const res = JSON.parse(fs.readFileSync(dir + "result.json", "utf8"));
const ids = Object.keys(res.skipped).filter(i => /hand merge/.test(res.skipped[i]));
const read = async () => (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,area_id,overview,description,pitch_detail&id=in.(${ids.join(",")})`, { headers: headers(key) })).json();
const live = new Map((await read()).map(r => [r.id, r]));
const rollback = [], todo = [];
for (const id of ids) {
  const p = plan.find(x => x.id === id), r = live.get(id);
  if (!r || r.area_id !== p.area_id || r[p.col] !== p.was) { console.log("skip", id); continue; }
  if (!Array.isArray(r.pitch_detail) || !r.pitch_detail.length) { console.log("skip, no breakdown", id); continue; }
  const keep = p.keep && p.keep.trim() ? p.keep.trim() : null;
  rollback.push({ id, col: p.col, was: p.was });
  todo.push({ id, area_id: p.area_id, col: p.col, keep });
}
console.log(apply ? "applying" : "dry run", todo.length, "of", ids.length);
if (!apply) process.exit(0);
fs.writeFileSync(dir + "rollback-skipped-23.json", JSON.stringify(rollback, null, 1));
for (const t of todo) await patchRow("routes", t.id, { [t.col]: t.keep }, { filter: `area_id=eq.${encodeURIComponent(t.area_id)}` });
const after = new Map((await read()).map(r => [r.id, r]));
let bad = 0;
for (const t of todo) { if ((after.get(t.id)?.[t.col] ?? null) !== t.keep) { bad++; console.log("MISMATCH", t.id); } else { res.written.push ? res.written.push(t.id) : (res.written[t.id] = true); delete res.skipped[t.id]; } }
fs.writeFileSync(dir + "result.json", JSON.stringify(res, null, 1));
console.log(`re-read: ${todo.length - bad} written, ${bad} mismatched`);
