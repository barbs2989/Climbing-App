// last-held-pairs-after.mjs: after merge-last-held.json has run, gives a kept climb its real name where the source
// shows a placeholder, lists old names under Also called, and puts Barb's Face on its own wall. Previews unless --apply.
import { readFileSync } from "node:fs";
import { runDataJob } from "../lib/data-job.mjs";

await runDataJob({ job: "last-held-pairs-after", plan: JSON.parse(readFileSync(new URL("../../audits/duplicate-routes-2026-12-25/after-last-held.json", import.meta.url), "utf8")) });
