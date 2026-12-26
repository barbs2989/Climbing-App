// system:drill — the check of the agent team's fire drill (docs/codebase/system-map.md, "The fire drill").
//
// It tests one small function, scripts/drill/team-drill-target.mjs, that nothing in the app uses. The workflow
// "Agent team drill" runs it on main. To hold a drill, plant a fault in that function through an ordinary pull
// request; this check then fails on main, and the team's manager (scripts/system-watch.mjs) finds it red like any
// other check. Nothing here is special-cased for the team: that is the point of the drill.
//
//   node scripts/system-drill.mjs
import { daysBetween } from "./drill/team-drill-target.mjs";

const cases = [["2026-01-01", "2026-01-08", 7], ["2026-02-27", "2026-03-01", 2], ["2026-06-10", "2026-06-10", 0], ["2026-12-31", "2027-01-01", 1], ["2026-03-10", "2026-03-01", -9]];
let bad = 0;
for (const [from, to, want] of cases) {
  const got = daysBetween(from, to);
  if (got !== want) { bad++; console.error(`FAIL  daysBetween("${from}", "${to}") should be ${want}, got ${got}`); }
}
if (bad) { console.error(`\nsystem:drill FAILED — ${bad} of ${cases.length} cases. The function is in scripts/drill/team-drill-target.mjs.`); process.exit(1); }
console.log(`system:drill ok — daysBetween gives the right answer in all ${cases.length} cases.`);
