#!/usr/bin/env node
// Planted bugs for the vouch-sheet section of check:seed-history: a vouch rests on a climb the two climbers share
// (0640), so the sheet must never read the catalog or the sample routes again.
//   node scripts/oneoff/inject-vouch-picker-cases.mjs
import { runPlantedBugs } from "../lib/planted-bugs.mjs";

const SHEET = "lib/GiveVouch.jsx";
const SIG = "export default function GiveVouch({friend,onClose,onSave,initial,climbs,climbsLoading,climbsError,onLogClimb,prefer}){";

runPlantedBugs({
  guard: "scripts/check-seed-history.mjs",
  cases: [
    { name: "the sheet lists the sample routes again", file: SHEET, find: SIG, repl: SIG + "const _all=[].concat(ROUTES);", expect: /the vouch sheet reads ROUTES again/ },
    { name: "the sheet searches the catalog again", file: SHEET, find: SIG, repl: SIG + 'const _q=useRouteSearch("x");', expect: /the vouch sheet reads useRouteSearch again/ },
    { name: "with no shared climb it no longer says so", file: SHEET, find: "!initial&&ready&&!list.length", repl: "!initial&&ready&&list.length<0", expect: /no-shared-climb branch could not be found/ },
    { name: "the shared climbs stop being handed in", file: SHEET, find: "onSave,initial,climbs,climbsLoading", repl: "onSave,initial,climbsLoading", expect: /no longer takes a `climbs` prop/ },
    { name: "a comment naming the sample routes", file: SHEET, find: SIG, repl: SIG + "/* never ROUTES, never useRouteSearch */", expect: null },
  ],
});
