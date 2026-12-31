// Rappel and descent lines that disagreed with the route's own full text (the leftovers listed after d600-d752).
// Each text was re-read in full; "was" in the JSON beside this must still be the live value, or the row is left alone.
// The -2 list is a scan of the stored "a single rope does not reach" lines against the texts: these have a one-rope way down.
// Usage (DB slot held): node audits/pitch-gap/fix-descent-conflicts.mjs [--list=fix-descent-conflicts-2.json] [--apply]
import fs from "fs";
import { runDataJob } from "../../scripts/lib/data-job.mjs";
import { requireServiceKey, selectAllIn } from "../../scripts/lib/supabase-env.mjs";
const list = process.argv.find((a) => a.startsWith("--list="))?.slice(7) || "fix-descent-conflicts.json";
const FIX = JSON.parse(fs.readFileSync(new URL(list, import.meta.url), "utf8"));
const rows = await selectAllIn("routes", "id,name,area_id,rappels,descent_text", "id", [...new Set(FIX.map((f) => f.id))], { key: requireServiceKey() });
const byId = new Map();
for (const { id, col, was, now } of FIX) {
  const r = rows.find((x) => x.id === id);
  if (!r || r[col] !== was) { console.log(`LEFT ALONE ${id} ${col}: live value is ${JSON.stringify(r?.[col]).slice(0, 160)}`); continue; }
  const p = byId.get(id) || { id, expect: { name: r.name, area_id: r.area_id }, set: {} };
  p.expect[col] = r[col]; p.set[col] = now; byId.set(id, p);
}
await runDataJob({ job: "fix-descent-conflicts", plan: [...byId.values()] });
