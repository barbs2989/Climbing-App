#!/usr/bin/env node
// Planted bugs for section 1 of check:a11y-badge-names: a control whose announced name runs two words together
// ("Nathan BarberAttempt"), because the gap on screen is a margin. Drives Chrome over the whole app and reads the database, so it needs both.
//   node scripts/oneoff/inject-glued-name-cases.mjs [part of a case name]
// The report rows this used to edit moved from Overview to the Reports tab, so the joined-up control is planted whole.
import { runPlantedBugs } from "../lib/planted-bugs.mjs";

const GUARD = "scripts/check-a11y-badge-names.mjs";
const OVERVIEW = "src/components/RouteOverviewTab.tsx";
const CORE = "ClimbMatchCore.jsx";
const TOP = "  return <div>{/* No fire panel here: its home is the Safety tab (see fireEl above), which";
const GLUED = '  return <div><button style={{minHeight:44}}><span>Alex Torres</span><span style={{marginLeft:7}}>Attempt</span></button>{/* No fire panel here: its home is the Safety tab (see fireEl above), which';
const AREA_LATEST = ' aria-label={a.user+", "+String(_out||"report").replace("✓ ","")+", "+r.name+", "+ago(a.date)}';
const WIDE = 'if (/\\w/.test(a) && /\\w/.test(b)) needle = (prev.match(/\\w+$/) || [""])[0] + (cur.match(/^\\w+/) || [""])[0];';
const NARROW = 'if (/[A-Za-z]/.test(a) && /[0-9]/.test(b)) needle = (prev.match(/[A-Za-z]+$/) || [""])[0] + (cur.match(/^[0-9]+/) || [""])[0];';

// The full sweep is 65 screens and over 14 minutes a pass, so each case takes the walk that holds its screen.
runPlantedBugs({
  guard: GUARD,
  args: ["--only=route"],
  cases: [
    { name: "a name glued to an outcome", file: OVERVIEW, find: TOP, repl: GLUED, expect: /TorresAttempt/ },
    // The widening from letter-then-digit to any two word characters is what catches it: narrowed, it is invisible.
    { name: "the same, with the rule narrowed", edits: [[OVERVIEW, TOP, GLUED], [GUARD, WIDE, NARROW]], expect: null },
    // AreaLatest renders only on the seed catalog path, which neither production nor the guard's walk takes. If this
    // is ever caught, the section is live again.
    { name: "the area page's old row, which no screen shows", file: CORE, find: AREA_LATEST, repl: "", args: ["--only=tabs"], expect: null },
    { name: "the route page never opens", file: GUARD, find: "const routeOpen = await page.waitForFunction(() => window.__routeOpen === true", repl: "const routeOpen = await page.waitForFunction(() => window.__routeOpenXX === true", expect: /route detail|__routeOpen/ },
  ],
});
