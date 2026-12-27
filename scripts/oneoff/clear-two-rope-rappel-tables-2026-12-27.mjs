#!/usr/bin/env node
// 18 rappel station lists a fill run wrote from descents that take TWO ropes (stations of 60 to 72 m, true
// published distances). The RAPPELS section describes one rope only (owner, 2026-11-26; section-rules.md), and
// check:rappel-lengths fails on each. This is the 2026-11-26 pass's own treatment where no single-rope station
// list is known: the list is removed and `rappels` says plainly that one rope does not reach.
//
// NOT the repair check:rappel-lengths prints. Blanking only the long numbers would leave lists whose remaining
// stations are short ("30 m, then to the ground"), and the page reads the rope off those numbers
// (lib/rappels.js rappelRopeNeed): it would say one 60 m rope is enough above a 61 m rappel.
//
// The plan beside this file holds each row as it was read (name, area, the whole stored list), so a row
// changed since is refused, not half-repaired. Undo: records/undo/<job>-<time>.json holds every old value.
//
//   node scripts/oneoff/clear-two-rope-rappel-tables-2026-12-27.mjs            prints every change, writes nothing
//   node scripts/oneoff/clear-two-rope-rappel-tables-2026-12-27.mjs --apply    writes, re-reads and compares
import fs from "node:fs";
import { runDataJob } from "../lib/data-job.mjs";
const plan = JSON.parse(fs.readFileSync(new URL("./two-rope-rappel-tables-2026-12-27.json", import.meta.url), "utf8"))
  .map(({ id, expect, set }) => ({ id, expect, set }));
await runDataJob({ job: "clear-two-rope-rappel-tables", plan });
