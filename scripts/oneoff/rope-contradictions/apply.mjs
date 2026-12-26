// Applies a rope-contradiction plan through runDataJob (preview unless --apply; undo file in records/undo/).
//   node scripts/oneoff/rope-contradictions/apply.mjs audits/rope-contradictions/<plan>.json [--apply]
// Plan: [{ id, name, area_id, edits: [ { field, find, replace }   one string, anywhere inside the field, replaced
//                                      | { field, value } ] }]    the whole column set (null clears it)
// `find` must occur EXACTLY once in the field as it stands, so a second run changes nothing and a
// sentence somebody rewrote since the census is refused rather than half-edited.
import fs from "node:fs";
import { runDataJob } from "../../lib/data-job.mjs";
import { selectAllIn, requireServiceKey } from "../../lib/supabase-env.mjs";

const file = process.argv[2];
const plan = JSON.parse(fs.readFileSync(file, "utf8"));
const fields = [...new Set(plan.flatMap((p) => p.edits.map((e) => e.field)))];
const live = new Map((await selectAllIn("routes", ["id", ...fields].join(","), "id", plan.map((p) => p.id), { key: requireServiceKey(), pageSize: 200 })).map((r) => [r.id, r]));
const count = (v, find) => { let n = 0; const walk = (x) => { if (typeof x === "string") n += x.split(find).length - 1; else if (x && typeof x === "object") Object.values(x).forEach(walk); }; walk(v); return n; };
const swap = (v, find, rep) => typeof v === "string" ? v.split(find).join(rep) : Array.isArray(v) ? v.map((x) => swap(x, find, rep)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x, find, rep)])) : v;
const job = [], problems = [];
for (const p of plan) {
  const row = live.get(p.id);
  if (!row) { problems.push(`${p.id}: no such route`); continue; }
  const set = {};
  for (const e of p.edits) {
    const cur = e.field in set ? set[e.field] : row[e.field];
    if ("value" in e) { set[e.field] = e.value; continue; }
    const n = count(cur, e.find);
    if (n !== 1) { problems.push(`${p.id}.${e.field}: "${e.find.slice(0, 60)}" occurs ${n} times, not once`); continue; }
    set[e.field] = swap(cur, e.find, e.replace);
  }
  if (Object.keys(set).length) job.push({ id: p.id, expect: { name: p.name, area_id: p.area_id }, set });
}
if (problems.length) { problems.forEach((x) => console.log("  refused  " + x)); console.log("Nothing was written."); process.exit(1); }
await runDataJob({ job: "rope-contradictions-" + file.split("/").pop().replace(/\.json$/, ""), plan: job });
