#!/usr/bin/env node
// The one-rope pass of 2026-12-30: the 197 routes audit:rappel-one-rope named that day (owner, 2026-11-26: the
// RAPPELS section describes ONE rope only). plan.json is built offline by build-plan.mjs from decisions.mjs.
//   - 124 station lists that are two-rope sequences are removed; `rappels` says a single rope does not reach
//     (the fixed sentence), or keeps the single-rope way down the row already described.
//   - 10 station lists and 63 `rappels` lines lose a two-rope option and keep everything else.
// Each entry holds the row as it was read (name, area, the list, both prose columns), so a row changed since is
// refused, not half-repaired. Undo: records/undo/one-rope-pass-<time>.json holds every old value.
//
//   node scripts/oneoff/one-rope-pass-2026-12-30/apply.mjs            prints every change, writes nothing
//   node scripts/oneoff/one-rope-pass-2026-12-30/apply.mjs --apply    writes, re-reads and compares
import fs from "node:fs";
import { runDataJob } from "../../lib/data-job.mjs";
const plan = JSON.parse(fs.readFileSync(new URL("./plan.json", import.meta.url), "utf8")).map(({ id, expect, set }) => ({ id, expect, set }));
await runDataJob({ job: "one-rope-pass", plan });
