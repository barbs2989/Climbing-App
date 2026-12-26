// carry-left-out-names.mjs: the 2026-12-25 merges left some old names off "Also called": offensive ones on purpose,
// and others by oversight. Owner, the same day: "i dont care about it being offensive". Every real old name is
// carried; only labels ("Unknown 5.8", "Left") and respellings are not. Previews unless --apply.
import { readFileSync } from "node:fs";
import { runDataJob } from "../lib/data-job.mjs";

await runDataJob({ job: "carry-left-out-names", plan: JSON.parse(readFileSync(new URL("../../audits/duplicate-routes-2026-12-25/old-names-left-out.json", import.meta.url), "utf8")) });
