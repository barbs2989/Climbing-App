#!/usr/bin/env node
// One-off (owner, 2026-12-16, second pass of the aid-grade audit): rows whose grade mixes scales by
// an import artefact (a boulder problem carrying an aid or ice grade, a real mixed or trad route filed
// as a boulder), each read against the route's own published page first, plus three rows whose
// columns disagreed. Evidence: audits/aid-free-grade/README.md. --dry prints. Each write is guarded
// on the grade read, one row, paced by patchRow; the rows as they were go to rollback-odd-scale.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../lib/supabase-env.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DRY = process.argv.includes("--dry");
const NOAID = { aid_grade: null, aid_grade_num: null };
const FIX = [
  ["ne_magdalene", "V2-3", { ...NOAID }],
  ["ut_tick_the_brick", "V4-5", { ...NOAID, ice_grade: null, ice_grade_num: null }],
  ["sd_little_monster", "5.15d", { ...NOAID, ice_grade: null, mixed_grade_num: null }],
  ["wy_guardian_of_death", "5.10+", { discipline: "trad", disciplines: ["trad", "aid"], grade_system: "yds", grade_num: 10.75, aid_grade: "C0-1", aid_grade_num: 1 }],
  ["co_falls_wall_2_gherkin_spire", "5.15d V17 A5+", { ...NOAID, grade: null, grade_num: null, disciplines: ["toprope"] }],
  ["bc_mt_ulysses_ice_caves_at_the_skillet_glacier", "5.0 V16 WI1 M1 C0 Easy Snow", { ...NOAID, grade: "WI1", rock_grade_num: null, disciplines: ["ice"] }],
  ["ut_coalpit_buttress_the_sherminator", "V4 A5+", { ...NOAID, discipline: "bouldering", disciplines: ["bouldering"], grade: "V4", grade_system: "v", grade_num: 4 }],
  ["wa_c_shi_tzu_jujitsu_boulder_shih_tzu_jiu_jitsu_1_the_phantom_testicle", "V1+ A1", { ...NOAID, discipline: "bouldering", disciplines: ["bouldering"], grade: "V1+", grade_system: "v", grade_num: 1 }],
  ["co_up_to_the_boss_s_office", "V2", { ice_grade: null, mixed_grade_num: null }],
  ["nv_hit_by_a_wheeler_aka_the_marvell_wharton", "V2", { discipline: "mixed", disciplines: ["mixed", "alpine"], grade: "M6", grade_system: "m", grade_num: 6, mixed_grade_num: 6 }],
  ["co_ms_inferno", "5.10+", { discipline: "mixed", disciplines: ["mixed", "trad", "alpine"], grade_system: "yds", grade_num: 10.75, mixed_grade_num: 7 }],
  ["wa_mount_triumph_northeast_ridge", "5.6", { grade: "5.7", grade_num: 7 }],
  ["il_h_hobo_cave_left_turn", "A2+ PG13", { aid_grade: "A2+", aid_grade_num: 2 }],
  ["wa_witch_doctor_wall_checkered_demon", "5.6 A3 PG13", { rock_grade: "5.6" }],
];
const COLS = "id,area_id,name,discipline,disciplines,grade,grade_system,grade_num,rock_grade,rock_grade_num,ice_grade,ice_grade_num,mixed_grade_num,aid_grade,aid_grade_num";
const key = requireServiceKey();
const read = async () => { const r = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=in.(${FIX.map((f) => f[0]).join(",")})&select=${COLS}`, { headers: headers(key), signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error("read " + r.status + " " + (await r.text()).slice(0, 200)); return r.json(); };
const before = new Map((await read()).map((r) => [r.id, r]));
const todo = FIX.filter(([id, grade]) => { const r = before.get(id); if (!r || r.grade !== grade) { console.log("SKIP", id, r ? "grade now " + r.grade : "missing"); return false; } return true; });
if (!DRY) fs.writeFileSync(path.join(ROOT, "audits/aid-free-grade/rollback-odd-scale.json"), JSON.stringify(todo.map(([id]) => before.get(id)), null, 1));
let failed = 0;
for (const [id, grade, set] of todo) {
  console.log(DRY ? "would set" : "set", id, JSON.stringify(before.get(id)), "->", JSON.stringify(set));
  if (DRY) continue;
  try { await patchRow("routes", id, set, { filter: "grade=eq." + encodeURIComponent(grade) }); } catch (e) { failed++; console.log("  REFUSED", id, String(e.message).slice(0, 300)); }
}
if (!DRY) {
  const after = new Map((await read()).map((r) => [r.id, r]));
  for (const [id, , set] of todo) { const a = after.get(id); const off = Object.entries(set).filter(([k, v]) => JSON.stringify(a[k]) !== JSON.stringify(v)).map(([k]) => k + "=" + JSON.stringify(a[k])); console.log(off.length ? "  OFF " : "  ok  ", id, "|", a.discipline, "|", a.grade, "| num", a.grade_num, "| aid", a.aid_grade, "| ice", a.ice_grade, off.join(" ")); }
  console.log(`written ${todo.length - failed} of ${FIX.length}, ${failed} refused`);
}
