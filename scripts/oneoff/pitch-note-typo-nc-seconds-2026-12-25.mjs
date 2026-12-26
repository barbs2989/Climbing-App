#!/usr/bin/env node
// One typo carried over from the removed description text into a pitch note ("clearingto"). --apply writes.
import { runDataJob } from "../lib/data-job.mjs";
import { requireServiceKey, selectAllIn } from "../lib/supabase-env.mjs";
const [r] = await selectAllIn("routes", "id,area_id,pitch_detail", "id", ["nc_seconds"], { key: requireServiceKey(), pageSize: 10 });
const rows = r.pitch_detail.map((p) => ({ ...p, notes: typeof p.notes === "string" ? p.notes.replace(/clearingto/g, "clearing to") : p.notes }));
await runDataJob({ job: "pitch-note-typo-nc-seconds", plan: [{ id: r.id, expect: { area_id: r.area_id, pitch_detail: r.pitch_detail }, set: { pitch_detail: rows } }] });
