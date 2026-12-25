// raise-grades-after-first-merges.mjs: the first 516 merges of 2026-12-25 ran on a script that kept the newer row's
// grade even where the twin's was higher. merge-or-delete.mjs keeps the higher (owner's standing rule); this does
// the same for those rows. Previews unless --apply.
import { readFileSync } from "node:fs";
import { runDataJob } from "../lib/data-job.mjs";

await runDataJob({ job: "raise-grades-after-first-merges", plan: JSON.parse(readFileSync(new URL("../../audits/duplicate-routes-2026-12-25/grades-raised.json", import.meta.url), "utf8")) });
