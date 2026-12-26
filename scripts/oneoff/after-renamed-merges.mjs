// after-renamed-merges.mjs: the part of the 2026-12-25 renamed-climb merges that merge-or-delete.mjs does not do.
//
//   node scripts/oneoff/after-renamed-merges.mjs --merges=<undo file> --notes=<plan file> [--apply]
//
// For each pair the undo file says was merged (its twin is gone), the row that stayed gets:
//   * the twin's own name in alt_names ("Also called"), or as its name, where the notes say so. The notes
//     left out ~330 real names; carry-left-out-names.mjs added them
//   * the twin's write-up only where it was read and is better (BETTER below). "The longer text wins" was tried
//     and dropped: the longer one was mostly old filler, or named the other wall
//   * the twin's first ascent where the kept row's is unknown
//   * both rows' `lists`: the Fifty Classics tag can sit on the row that went
// Grades are left as merge-or-delete.mjs set them: the higher of the two (owner's standing rule).
import { readFileSync } from "node:fs";
import { runDataJob } from "../lib/data-job.mjs";
import { selectAllIn } from "../lib/supabase-env.mjs";

const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3);
const steps = JSON.parse(readFileSync(arg("merges"), "utf8")).steps, notes = new Map(JSON.parse(readFileSync(arg("notes"), "utf8")).map((n) => [n.drop, n]));
const live = new Map((await selectAllIn("routes", "id,name,area_id,fa,alt_names,lists", "id", new Set(steps.flatMap((s) => [s.step.keep, s.step.drop])), { pageSize: 200 })).map((r) => [r.id, r]));
const BETTER = { wa_bread_loaf_boulder_bread_loaf: ["overview", "approach", "descent_text"], or_zz_upper_gorge_the_seap: ["overview"] };
const NEVER = new Set(["Promote The Segregation", "Special Needs"]);   // old names the page moved away from
const blank = (v) => !String(v ?? "").trim() || /^(unknown|n\/a|if )/i.test(String(v).trim());
const now = new Map();   // two twins can fold into one row
for (const { step, before } of steps) {
  const row = live.get(step.keep), twin = before.drop, n = notes.get(step.drop) || {};
  if (!row || !twin || live.has(step.drop)) { console.log(`left alone, not merged: ${step.drop}`); continue; }
  const set = now.get(row.id) || {}, cur = { ...row, ...set };
  for (const c of BETTER[row.id] || []) if (twin[c]) set[c] = twin[c];
  if (blank(cur.fa) && !blank(twin.fa)) set.fa = twin.fa.replace(/[[\]]/g, "").replace(/\s+/g, " ").trim();
  const lists = [...new Set([...(cur.lists || []), ...(twin.lists || [])])];
  if (lists.length > (cur.lists || []).length) set.lists = lists;
  Object.assign(set, n.set || {});
  if (set.name) set.name = set.name.replace(/ \(pending\)$/, "");
  const alt = [...new Set([...(cur.alt_names || []), ...(twin.alt_names || []), ...((n.set && n.set.alt_names) || []), ...(n.alt || [])])].filter((a, i, all) => !NEVER.has(a) && [set.name || cur.name, ...all.slice(0, i)].every((b) => b.toLowerCase() !== a.toLowerCase()));
  if (alt.length && alt.join() !== (cur.alt_names || []).join()) set.alt_names = alt;
  now.set(row.id, set);
}
const plan = [...now].filter(([, set]) => Object.keys(set).length).map(([id, set]) => ({ id, expect: { name: live.get(id).name, area_id: live.get(id).area_id }, set }));
if (!plan.length) console.log("nothing to carry over");
else await runDataJob({ job: "after-renamed-merges", plan });
