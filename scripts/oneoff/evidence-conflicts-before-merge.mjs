// evidence-conflicts-before-merge.mjs: clears the one thing that stops merge-or-delete.mjs merging a pair whose rows
// BOTH hold a research record for the same field: it moves the twin's records to the keeper, and the table allows one
// per field. The keeper's record stands, as its value does; the twin's is saved whole to --out, then removed.
//
//   node scripts/oneoff/evidence-conflicts-before-merge.mjs --plan=<merge plan> --out=<file> [--apply]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { SUPABASE_URL, headers, requireServiceKey } from "../lib/supabase-env.mjs";

const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3), APPLY = process.argv.includes("--apply");
const key = requireServiceKey(), plan = JSON.parse(readFileSync(arg("plan"), "utf8")).filter((s) => s.kind === "route" && s.op === "merge");
const call = async (method, q) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, { method, headers: headers(key, { Prefer: "return=representation" }), signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${method} ${q}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
};
if (APPLY && existsSync(arg("out"))) throw new Error(`${arg("out")} exists: an undo file is never overwritten`);
const twins = [];
for (const t of ["route_field_evidence", "route_field_confidence"]) for (const s of plan) {
  const rows = await call("GET", `${t}?select=*&route_id=in.(${s.keep},${s.drop})`), kept = new Set(rows.filter((r) => r.route_id === s.keep).map((r) => r.field));
  for (const row of rows) if (row.route_id === s.drop && kept.has(row.field)) twins.push({ table: t, keep: s.keep, row });
}
for (const x of twins) console.log(`${x.table} ${x.row.route_id} ${x.row.field} (kept on ${x.keep})`);
if (!APPLY) { console.log(`${twins.length} record(s) would go; add --apply`); process.exit(0); }
writeFileSync(arg("out"), JSON.stringify(twins, null, 1) + "\n");
for (const { table, row } of twins) {
  const gone = await call("DELETE", `${table}?route_id=eq.${encodeURIComponent(row.route_id)}&field=eq.${encodeURIComponent(row.field)}`);
  // Removing an evidence row takes its confidence row with it, so that one may already be gone.
  if (gone.length !== 1 && !(gone.length === 0 && table === "route_field_confidence")) throw new Error(`${table} ${row.route_id} ${row.field}: ${gone.length} rows removed, expected 1`);
  await new Promise((r) => setTimeout(r, 1000));
}
console.log(`${twins.length} record(s) removed, saved in ${arg("out")}`);
