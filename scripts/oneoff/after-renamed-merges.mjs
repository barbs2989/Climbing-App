// after-renamed-merges.mjs: the part of the 2026-12-25 renamed-climb merges that merge-or-delete.mjs does not do.
//
//   node scripts/oneoff/after-renamed-merges.mjs --merges=<undo file> --notes=<plan file> [--apply]
//
// For each pair the undo file says was merged (its twin is gone), the row that stayed gets:
//   * the twin's own name in alt_names ("Also called"), or as its name, where the notes say so (offensive and
//     placeholder names are never carried)
//   * the longer of the two texts, for overview, beta, approach, descent and first ascent: one page was loaded
//     twice, so either row may hold the better write-up
//   * both rows' `lists`: the Fifty Classics tag can sit on the row that went
//   * its own grade back where the notes say "grade": "keep" and the page's older grade had replaced it
import { readFileSync } from "node:fs";
import { runDataJob } from "../lib/data-job.mjs";
import { selectAllIn } from "../lib/supabase-env.mjs";

const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3);
const steps = JSON.parse(readFileSync(arg("merges"), "utf8")).steps, notes = new Map(JSON.parse(readFileSync(arg("notes"), "utf8")).map((n) => [n.drop, n]));
const live = new Map((await selectAllIn("routes", "*", "id", new Set(steps.flatMap((s) => [s.step.keep, s.step.drop])), { pageSize: 200 })).map((r) => [r.id, r]));
const PROSE = ["overview", "beta", "approach", "descent_text", "fa"], len = (v) => String(v ?? "").trim().length;
const now = new Map();   // two twins can fold into one row
for (const { step, before } of steps) {
  const row = live.get(step.keep), twin = before.drop, n = notes.get(step.drop) || {};
  if (!row || !twin || live.has(step.drop)) { console.log(`left alone, not merged: ${step.drop}`); continue; }
  const set = now.get(row.id) || {}, cur = { ...row, ...set };
  for (const c of PROSE) if (len(twin[c]) > len(cur[c]) && !/^unknown$/i.test(String(twin[c]).trim())) set[c] = twin[c];
  const lists = [...new Set([...(cur.lists || []), ...(twin.lists || [])])];
  if (lists.length > (cur.lists || []).length) set.lists = lists;
  Object.assign(set, n.set || {});
  const alt = [...new Set([...(cur.alt_names || []), ...(twin.alt_names || []), ...((n.set && n.set.alt_names) || []), ...(n.alt || [])])].filter((a) => a !== (set.name || cur.name));
  if (alt.length) set.alt_names = alt;
  if (n.grade === "keep" && before.keep.grade && cur.grade !== before.keep.grade) for (const c of ["grade", "grade_num", "grade_system"]) set[c] = before.keep[c];
  now.set(row.id, set);
}
const plan = [...now].filter(([, set]) => Object.keys(set).length).map(([id, set]) => ({ id, expect: { name: live.get(id).name, area_id: live.get(id).area_id }, set }));
if (!plan.length) console.log("nothing to carry over");
else await runDataJob({ job: "after-renamed-merges", plan });
