// restore-placeholder-titles.mjs: Mountain Project hides a flagged name behind a placeholder, the wall's name and the
// page's last four digits ("Supercrack Buttress | 7481"). Our import dropped the digits, so the climb was titled as
// its wall. This gives it back its own name. First run titles-restored.json; --second runs the 41 first held back
// (slurs), which the owner then asked for: "do the rest now". Previews unless --apply.
import { readFileSync } from "node:fs";
import { runDataJob } from "../lib/data-job.mjs";

await runDataJob({ job: "restore-placeholder-titles", plan: JSON.parse(readFileSync(new URL(`../../audits/duplicate-routes-2026-12-25/titles-restored${process.argv.includes("--second") ? "-2" : ""}.json`, import.meta.url), "utf8")) });
