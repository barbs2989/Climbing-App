#!/usr/bin/env node
// Follow-up to fix-aid-grade-agreement.mjs: aid_grade_num (the aid range filter's column) has no
// trigger, so the rows that script gave or changed an aid_grade still held a blank or stale number.
// Sets it to the top digit of the row's own aid_grade, as the import did. --dry prints.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SUPABASE_URL, requireServiceKey, headers, patchRow } from "../lib/supabase-env.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DRY = process.argv.includes("--dry");
const ids = JSON.parse(fs.readFileSync(path.join(ROOT, "audits/aid-free-grade/rollback.json"), "utf8")).map((r) => r.id);
const key = requireServiceKey();
const read = async () => { const r = await fetch(`${SUPABASE_URL}/rest/v1/routes?id=in.(${ids.join(",")})&select=id,aid_grade,aid_grade_num`, { headers: headers(key), signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error("read " + r.status); return r.json(); };
const top = (a) => { const m = /^[AC]([0-5])(?:[+-](?!\s*\d))?(?:\s*[-–/]\s*([0-5]))?/ /* a +/- is a modifier only when no digit follows: "A1-2" is a range (the first run read it as A1- and filed Norris' Aid Route at 1) */.exec(a || ""); return m ? Math.max(+m[1], +(m[2] || 0)) : null; };
let n = 0;
for (const r of await read()) {
  const want = top(r.aid_grade);
  if (want == null || r.aid_grade_num === want) continue;
  console.log(DRY ? "would set" : "set", r.id, r.aid_grade, r.aid_grade_num, "->", want);
  if (!DRY) { await patchRow("routes", r.id, { aid_grade_num: want }, { filter: "aid_grade=eq." + encodeURIComponent(r.aid_grade) }); n++; }
}
if (!DRY) { const bad = (await read()).filter((r) => top(r.aid_grade) != null && r.aid_grade_num !== top(r.aid_grade)); console.log(`written ${n}; re-read: ${bad.length} still off`, bad.map((r) => r.id).join(" ")); if (bad.length) process.exit(1); }
