#!/usr/bin/env node
// One-off (owner note 2026-12-16, "Blotter is my Spotter ... audit all routes"): make a route's
// aid_grade agree with the aid grade its own `grade` states.
//   A. 41 routes whose `grade` names an aid grade ("5.9 A3") while aid_grade is blank: the grade
//      panel drew no Aid chip and the aid range filter could not find them. aid_grade takes the
//      token already in the row (audits/aid-free-grade/grade-names-aid-no-aid-grade.json).
//   B. 8 routes whose two columns disagreed, each researched (audits/aid-free-grade/README.md).
// --dry prints, default writes. Each write is guarded on the value read, one row, paced by patchRow.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../lib/supabase-env.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DRY = process.argv.includes("--dry");
const TOKEN = /\b[AC][0-5][+-]?(?:\s*[-–/]\s*[0-5][+-]?)?(?![\w.])/;
const A = JSON.parse(fs.readFileSync(path.join(ROOT, "audits/aid-free-grade/grade-names-aid-no-aid-grade.json"), "utf8"))
  .map((r) => ({ id: r.id, expect: { grade: r.grade, aid_grade: null }, set: { aid_grade: TOKEN.exec(r.grade)[0] } }));
const B = [
  ["ca_angel_wings_the_lorax", { grade: "5.9 A2", aid_grade: "A3" }, { aid_grade: "A2" }],
  ["ca_the_balconies_premeditated", { grade: "5.6 A3", aid_grade: "A4" }, { aid_grade: "A3" }],
  ["co_dunn_westbay", { grade: "5.10 C3", aid_grade: "A3" }, { aid_grade: "C3" }],
  ["co_twin_owls_2_rattler", { grade: "C3", aid_grade: "A4" }, { aid_grade: "C3" }],
  ["il_blue_roof", { grade: "5.10 C1", aid_grade: "A1" }, { aid_grade: "C1" }],
  ["ut_organasm", { grade: "5.8 C1", aid_grade: "C2" }, { grade: "5.8 C2" }],
  ["va_aid_box_norris_aid_route", { grade: "A1-2", aid_grade: "A1-3" }, { aid_grade: "A1-2" }],
  ["wa_energizer_bunny", { grade: "5.10+ A0", aid_grade: "C1" }, { aid_grade: "A0" }],
].map(([id, expect, set]) => ({ id, expect, set }));
const key = requireServiceKey();
const read = async (ids) => { const r = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=in.(${ids.join(",")})&select=id,area_id,name,grade,grade_num,aid_grade,aid_grade_num,rock_grade`, { headers: headers(key), signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error("read " + r.status + " " + (await r.text()).slice(0, 200)); return r.json(); };
const all = [...A, ...B], before = await read(all.map((x) => x.id)), byId = new Map(before.map((r) => [r.id, r]));
const rollback = path.join(ROOT, "audits/aid-free-grade/rollback.json");
let done = 0, skipped = 0;
const todo = [];
for (const x of all) {
  const row = byId.get(x.id);
  if (!row) { console.log("MISSING", x.id); skipped++; continue; }
  const drift = Object.entries(x.expect).filter(([k, v]) => (row[k] ?? null) !== v);
  if (drift.length) { console.log("SKIP (row changed since the audit)", x.id, JSON.stringify(drift), "now", row.grade, "|", row.aid_grade); skipped++; continue; }
  todo.push(x);
}
if (!DRY) fs.writeFileSync(rollback, JSON.stringify(todo.map((x) => byId.get(x.id)), null, 1));
for (const x of todo) {
  console.log(DRY ? "would set" : "set", x.id, JSON.stringify(x.set));
  if (!DRY) { await patchRow("routes", x.id, x.set, { filter: "grade=eq." + encodeURIComponent(x.expect.grade) }); done++; }
}
if (!DRY) {
  const after = new Map((await read(todo.map((x) => x.id))).map((r) => [r.id, r]));
  const bad = todo.filter((x) => Object.entries(x.set).some(([k, v]) => after.get(x.id)?.[k] !== v));
  console.log(`re-read: ${todo.length - bad.length}/${todo.length} hold`, bad.map((x) => x.id).join(" "));
  for (const x of todo) { const a = after.get(x.id); console.log("  ", x.id, "|", a.grade, "| aid", a.aid_grade, "| aid_num", a.aid_grade_num, "| grade_num", a.grade_num); }
  if (bad.length) process.exit(1);
}
console.log(`${DRY ? "dry" : "written"}: ${DRY ? todo.length : done} of ${all.length}, ${skipped} skipped`);
