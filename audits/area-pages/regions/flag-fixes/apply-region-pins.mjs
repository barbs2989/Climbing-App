// Preview: node <this>   Write: node <this> --apply   (hold a dbslot first)
// --from=N resumes after a run that stopped because the database slowed: skip the first N rows, already written.
// --verify reads every row back and compares it with the plan; writes nothing.
import fs from "node:fs";
import { runDataJob } from "../../../../scripts/lib/data-job.mjs";
const from = Number((process.argv.find((a) => a.startsWith("--from=")) || "--from=0").slice(7));
const all = JSON.parse(fs.readFileSync(new URL("./plan-2026-12-25-region-pins.json", import.meta.url), "utf8")).map(({ id, expect, set }) => ({ id, expect, set }));
if (!Number.isInteger(from) || from < 0 || from >= all.length) throw new Error("--from must be a row number inside the plan");
if (process.argv.includes("--verify")) await runDataJob({ job: "region-pins-verify", table: "areas", apply: false, plan: all.map(({ id, set }) => ({ id, expect: set, set })) });
else await runDataJob({ job: "region-pins", table: "areas", plan: all.slice(from) });
