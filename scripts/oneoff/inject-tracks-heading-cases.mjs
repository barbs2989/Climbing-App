#!/usr/bin/env node
// Planted bugs for section 5 of check:track-caveat: the "Recorded tracks" list holds recordings only, says so when it
// has none, and the Help answer names it by the heading the page prints.
//   node scripts/oneoff/inject-tracks-heading-cases.mjs
import { runPlantedBugs } from "../lib/planted-bugs.mjs";

const PLAN = "src/components/RoutePlanTab.tsx";
const HELP = "lib/Help.jsx";
const HEAD = "<SL>Recorded tracks</SL>";
const FAQ = "Below it, Recorded tracks lists the latest GPS tracks";

runPlantedBugs({
  guard: "scripts/check-track-caveat.mjs",
  cases: [
    { name: "the heading claims more than recordings", file: PLAN, find: HEAD, repl: "<SL>Recent tracks and reports</SL>", expect: /the section is headed "Recent tracks and reports"/ },
    { name: "the heading is renamed and Help is left behind", file: PLAN, find: HEAD, repl: "<SL>Recorded lines</SL>", expect: /does not name the section by its rendered heading/ },
    { name: "Help names a heading the page no longer has", file: HELP, find: FAQ, repl: "Below it, Recent tracks lists the latest GPS tracks", expect: /does not name the section by its rendered heading/ },
    { name: "Help promises recorded tracks outright", file: HELP, find: "Rarely — almost no route carries one yet.", repl: "Yes.", expect: /still answers .* with "Yes\."/ },
    { name: "the section's marker is gone", file: PLAN, find: 'data-section="tracks"', repl: 'data-x="tracks"', expect: /ANCHOR LOST: the tracks section/ },
    { name: "a comment naming the old heading", file: PLAN, find: HEAD, repl: "{/* was headed Recent tracks & trip reports */}" + HEAD, expect: null },
  ],
});
