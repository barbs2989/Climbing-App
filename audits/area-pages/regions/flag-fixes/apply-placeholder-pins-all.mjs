// Preview: node <this>   Write: node <this> --apply   (hold a dbslot first)
import fs from "node:fs";
import { runDataJob } from "../../../../scripts/lib/data-job.mjs";
const plan = JSON.parse(fs.readFileSync(new URL("./plan-2026-12-24-placeholder-pins-all.json", import.meta.url), "utf8")).map(({ id, expect, set }) => ({ id, expect, set }));
await runDataJob({ job: "placeholder-pins-all", table: "areas", plan });
