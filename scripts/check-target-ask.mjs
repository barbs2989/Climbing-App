// "Did you climb it?" asks only about a target day the ACCOUNT holds, that has passed, with nothing logged since.
//
// WHY THIS EXISTS. The rule (lib/targetAsk.js) was written inline in App and was wrong three times on
// the day it was written, each time by reading something that had not arrived yet:
//   1. it read `logs` while the logs read was still out, and asked about climbs already in Completed;
//   2. it read this device's copy of the target days, and asked about a day moved on another phone;
//   3. the first fix for (2) read the account's days off the wrong shape and would never have asked.
// None of that reaches a screen a browser walk can stage (it needs a signed-in account, a passed day
// and no log), so the rule is a pure function and this drives it. Section 2 pins App to the function
// and to its three gates, so the rule cannot drift back inline or lose a gate.
//
// WHAT IT CANNOT SEE: whether the row renders, counts in the bell, or opens the log form.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { targetAsks } = await import(pathToFileURL(path.join(ROOT, "lib/targetAsk.js")).href);
const { isCompletedTick, NOT_A_COMPLETION, NONCOMPLETION_TICKS } = await import(pathToFileURL(path.join(ROOT, "lib/ticks.js")).href);

let failures = 0, ran = 0;
const ok = (cond, msg) => { ran++; if (!cond) failures++; console.log((cond ? "  ok    " : "  FAIL  ") + msg); };
const ids = (r) => r.map((a) => a.routeId + "@" + a.day).join(",");

const today = "2026-12-09", since = "2026-11-09";
const base = { liveIds: ["r1"], deviceDays: { r1: "2026-12-05" }, accountDays: { r1: "2026-12-05" }, logs: [], rawLogs: [], today, since };
const ask = (over) => ids(targetAsks({ ...base, ...over }));

console.log("\ncheck:target-ask — 1. the rule");
ok(ask({}) === "r1@2026-12-05", "a passed day the account holds, nothing logged: asked");
ok(ask({ accountDays: { r1: "2026-12-20" } }) === "", "the account moved the day and this device has the old one: not asked");
ok(ask({ accountDays: {} }) === "", "the account cleared the day and this device still has it: not asked");
ok(ask({ accountDays: undefined }) === "", "no account days at all: not asked");
ok(ask({ deviceDays: {}, accountDays: { r1: "2026-12-05" } }) === "", "the account has a day this device has not shown yet: not asked");
ok(ask({ deviceDays: { r1: today }, accountDays: { r1: today } }) === "", "the day is today: not asked yet");
ok(ask({ deviceDays: { r1: "2026-12-20" }, accountDays: { r1: "2026-12-20" } }) === "", "the day is ahead: not asked");
ok(ask({ deviceDays: { r1: "2026-10-01" }, accountDays: { r1: "2026-10-01" } }) === "", "a day more than 30 days gone: not asked for ever");
ok(ask({ liveIds: [] }) === "", "the objective is done (not live): not asked");
ok(ask({ logs: [{ routeId: "r1", date: "2026-12-06", tickType: "Turned around" }] }) === "", "a bail logged after the day: not asked (you were there)");
ok(ask({ logs: [{ routeId: "r1", date: "2026-12-01", tickType: "Turned around" }] }) === "r1@2026-12-05", "a bail logged BEFORE the day: still asked");
ok(ask({ logs: [{ routeId: "r1", date: "2024-07-01", tickType: "Summit" }] }) === "", "a completed climb on file from before (Still want it): not asked");
ok(ask({ rawLogs: [{ route_id: "r1", date_climbed: "2026-12-06", tick_type: "Summit", stars: 4 }] }) === "", "the logs read's own row counts before `logs` is hydrated: not asked");
ok(ask({ rawLogs: [{ route_id: "r1", date_climbed: "2026-12-01", tick_type: null, stars: null }] }) === "r1@2026-12-05", "an older scout report (no tick, no stars) before the day is not a climb: still asked");
ok(ask({ rawLogs: [{ route_id: "r2", date_climbed: "2026-12-06", tick_type: "Summit", stars: 4 }] }) === "r1@2026-12-05", "a log of ANOTHER climb changes nothing");
ok(ask({ liveIds: ["r1", "r2"], deviceDays: { r1: "2026-12-05", r2: "2026-12-07" }, accountDays: { r1: "2026-12-05", r2: "2026-12-07" } }) === "r1@2026-12-05,r2@2026-12-07", "two passed days: both asked");
ok(isCompletedTick("Summit", null) && isCompletedTick(null, 4) && !isCompletedTick(null, null) && !isCompletedTick("", undefined) && !isCompletedTick("Attempt", 5) && !isCompletedTick("Conditions", null), "completed = not a bail and not a scout report");

console.log("\n2. the same list everywhere, and App goes through the function");
const mig = fs.readdirSync(path.join(ROOT, "supabase/migrations")).filter((f) => /_a_logged_objective_is_done\.sql$/.test(f));
if (mig.length !== 1) ok(false, `expected one *_a_logged_objective_is_done.sql migration, found ${mig.length}`);
else {
  const sql = fs.readFileSync(path.join(ROOT, "supabase/migrations", mig[0]), "utf8");
  const m = sql.match(/function private\.objective_live[\s\S]*?not in \(([^)]*)\)/);
  const sqlList = m ? m[1].split(",").map((x) => x.trim().replace(/^'|'$/g, "")) : null;
  ok(!!sqlList && JSON.stringify(sqlList) === JSON.stringify(NOT_A_COMPLETION), `the bail ticks in ${mig[0]} are the app's NOT_A_COMPLETION, in order (${sqlList ? sqlList.join(", ") : "not found"})`);
  ok(/not \(coalesce\(l\.tick_type, ''\) = '' and l\.stars is null\)/.test(sql), `${mig[0]}: a scout report (no tick, no stars) does not end an objective`);
}
const logsJs = fs.readFileSync(path.join(ROOT, "lib/db-logs.js"), "utf8");
ok(/!isCompletedTick\(row\.tick_type, row\.stars\) \? null/.test(logsJs), "lib/db-logs.js marks a log done at once by the same rule");
ok(isCompletedTick("Pinkpoint", 4) && isCompletedTick("Follow", null) && !isCompletedTick("Project", 4), "a Pinkpoint and a Follow finish the climb, a Project does not");
ok(NONCOMPLETION_TICKS.every((t) => NOT_A_COMPLETION.includes(t)), "every tick the log form asks why on is one that does not count as done");
// The live database functions: any list of ticks naming a fall is this rule, in either case. Ranks and its breakdown
// leave Conditions out of the list because they drop those logs a step earlier.
const fns = fs.readFileSync(path.join(ROOT, "SUPABASE_FUNCTIONS.sql"), "utf8");
const lists = [...fns.matchAll(/not in \(((?:'[^']*',?\s*)+)\)/gi)].map((x) => x[1].split(",").map((t) => t.trim().replace(/^'|'$/g, "").toLowerCase())).filter((l) => l.includes("fell"));
const want = NOT_A_COMPLETION.map((t) => t.toLowerCase());
ok(lists.length >= 3, `the live functions hold the list (${lists.length} found, 3 or more expected; objective_live is private and read from its migration above)`);
ok(lists.every((l) => JSON.stringify(l) === JSON.stringify(want) || JSON.stringify(l) === JSON.stringify(want.slice(0, 5))), "every live database function uses the app's list of ticks that are not a completed climb");
const app = fs.readFileSync(path.join(ROOT, "ClimbMatch.jsx"), "utf8");
const at = app.indexOf("_targetAskNotifs=useMemo(function(){");
const memo = at < 0 ? "" : app.slice(at, app.indexOf("const _kudosNotifs=useMemo", at));
ok(!!memo && /targetAsks\(\{/.test(memo), "App builds the notification rows from targetAsks(), not an inline rule");
for (const gate of ["doneObjQ.isSuccess", "myLogsQ.isSuccess", "myTargetDaysQ.isSuccess"]) ok(memo.includes("!" + gate), `App asks nothing until ${gate.replace(".isSuccess", "")} has answered`);
ok(/accountDays:myTargetDaysQ\.data&&myTargetDaysQ\.data\.days/.test(memo), "App hands over the account's days from the read's `days` (the read answers { days, startedAt })");
ok(/rawLogs:myLogsQ\.data/.test(memo), "App hands over the logs read's own rows as well as `logs`");

if (failures) { console.error(`\ncheck:target-ask FAILED — ${failures} of ${ran}.`); process.exit(1); }
console.log(`\ncheck:target-ask: ok — ${ran} assertion(s).`);
