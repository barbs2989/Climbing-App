#!/usr/bin/env node
// Writes the cleaned area descriptions (out/cNN.json) over the ones the inputs were built from.
// A description somebody changed since the input was built is LEFT ALONE and listed.
//   node audits/area-pages/filler-cleanup/apply.mjs c01 c02 …            preview
//   node audits/area-pages/filler-cleanup/apply.mjs c01 c02 … --apply    write (one row a second, undo file, re-read)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runDataJob } from "../../../scripts/lib/data-job.mjs";
import { requireServiceKey, selectAllIn } from "../../../scripts/lib/supabase-env.mjs";

// --dir <folder> reads another folder laid out the same way (in/ and out/), e.g. ../copy-reword.
const dirArg = process.argv.indexOf("--dir");
const here = dirArg >= 0 ? path.resolve(process.argv[dirArg + 1]) : path.dirname(fileURLToPath(import.meta.url));
const files = process.argv.slice(2).filter((a) => /^[a-z]\d+$/.test(a));
const plan = [];
for (const c of files) {
  const inp = JSON.parse(fs.readFileSync(path.join(here, "in", c + ".json"), "utf8"));
  const out = JSON.parse(fs.readFileSync(path.join(here, "out", c + ".json"), "utf8"));
  for (const e of inp) { const t = (out[e.id] || "").trim(); if (t && t !== e.blurb) plan.push({ id: e.id, expect: { name: e.name, blurb: e.blurb }, set: { blurb: t } }); }
}
const live = new Map((await selectAllIn("areas", "id,name,blurb", "id", plan.map((p) => p.id), { key: requireServiceKey(), pageSize: 200 })).map((r) => [r.id, r]));
const ok = [], drifted = [], done = [];
for (const p of plan) { const r = live.get(p.id); if (r && r.blurb === p.set.blurb) done.push(p.id); else if (r && r.blurb === p.expect.blurb && r.name === p.expect.name) ok.push(p); else drifted.push(p.id); }
console.log(`${files.join(" ")}: ${plan.length} planned, ${done.length} already written, ${drifted.length} changed since the input was built (left alone)${drifted.length ? ": " + drifted.join(", ") : ""}`);
if (ok.length) await runDataJob({ job: `area-${path.basename(here)}-${files[0]}-${files[files.length - 1]}`, table: "areas", plan: ok });
