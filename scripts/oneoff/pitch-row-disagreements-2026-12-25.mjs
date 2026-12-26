#!/usr/bin/env node
// The pitch-details pass (pitch-details-into-rows-2026-12-25.mjs) left 15 routes where the removed description
// text and the pitch table disagreed on a grade, a protection rating, a length, a gear note or the pitch count.
// Each was checked against the route's published pages (audits/pitch-details-into-rows/flags/: BRIEF.md, in.json,
// out-1.json, out-2.json hold the verdicts and what each source says). This writes the 10 "change" verdicts:
// a grade or rating is raised to the higher published reading, never lowered; a length or a sentence changes only
// where the page is plain. Dry run by default; --apply writes (runDataJob: undo file, every row re-read).
import fs from "node:fs";
import { runDataJob } from "../lib/data-job.mjs";
import { requireServiceKey, selectAllIn } from "../lib/supabase-env.mjs";
const dir = "audits/pitch-details-into-rows/flags/";
const verdicts = ["out-1.json", "out-2.json"].flatMap((f) => JSON.parse(fs.readFileSync(dir + f, "utf8"))).filter((v) => v.verdict === "change");
const area = new Map(JSON.parse(fs.readFileSync(dir + "in.json", "utf8")).map((x) => [x.id, x.area_id]));
const live = new Map((await selectAllIn("routes", "id,area_id,pitch_detail", "id", verdicts.map((v) => v.id), { key: requireServiceKey(), pageSize: 200 })).map((r) => [r.id, r]));
const plan = [];
for (const v of verdicts) {
  const r = live.get(v.id);
  if (!r || r.area_id !== area.get(v.id) || !Array.isArray(r.pitch_detail)) { console.log("skip", v.id); continue; }
  if ((v.rows_to_add || []).length || (v.rows_to_remove || []).length) { console.log("skip, changes the pitch count", v.id); continue; }
  const rows = r.pitch_detail.map((p) => ({ ...p }));
  for (const c of v.changes || []) {
    const row = rows.find((p) => String(p.pitch) === String(c.pitch));
    if (!row) { console.log("no row", v.id, c.pitch); continue; }
    for (const [k, val] of Object.entries(c.set)) {
      if (!["grade", "lengthM", "notes"].includes(k)) continue;
      if (k === "lengthM" && row.lengthM != null) continue; // a length on file is not replaced
      if (k === "notes") console.log(`\n${v.id} p${c.pitch}\n  was: ${row.notes}\n  now: ${val}`);
      row[k] = val;
    }
  }
  plan.push({ id: v.id, expect: { area_id: r.area_id, pitch_detail: r.pitch_detail }, set: { pitch_detail: rows } });
}
await runDataJob({ job: "pitch-row-disagreements", plan });
