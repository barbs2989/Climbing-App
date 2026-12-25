#!/usr/bin/env node
// check:stored-facts-shown — four places where a fact a route or an area STORES reached no screen (audit, 2026-12-25,
// scripts/oneoff/sweep-stored-but-not-shown.mjs: 2,241 real climbs drawn on every tab, each stored text looked for).
//   1. Location on a mountain, ice or mixed route (TechStats built the row only in its crag branch): 595 routes.
//   2. The when-to-go note (best_season) beside a best window: 819 routes.
//   3. A rope note that states no rope length, linking or simul fact, under "No ropework notes yet": 11 routes.
//   4. An area above the crags that stores parking, directions, a walk in, a season or a facing: 660 regions with a pin.
// It reads the source for each reader and runs the one pure rule (lib/locationText.js). It cannot see a NEW column with
// no reader: rerun the sweep for that. check:field-renders asks per column on Washington; this pins these four fixes.
import fs from "node:fs";
import { isAreaCrumb, routeLocationText } from "../lib/locationText.js";

const read = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
let failures = 0;
const ok = (m) => console.log("  ok    " + m);
const fail = (m) => { failures++; console.log("  FAIL  " + m); };
const need = (cond, good, bad) => (cond ? ok(good) : fail(bad));

const tech = read("src/components/TechStats.tsx");
need(/if\(!crag\)\{const _mloc=routeLocationText\(route\);if\(_mloc\)facts\.unshift\(\["Location"/.test(tech),
  "a mountain route's Location row is built from routeLocationText", "TechStats no longer builds Location outside the crag branch — ANCHOR LOST or the row is gone");
need(/CLIMB_L=new Set\(\[[^\]]*"Location"/.test(tech) && /f\[0\]==="Location";\}\)\.forEach\(function\(f\)\{climbFacts\.unshift/.test(tech),
  "on an alpine route the Location row is drawn on THE CLIMB card", "an alpine route's Location row is not carried to THE CLIMB card");

const season = read("src/components/SeasonalGuidancePanel.tsx");
need(/const whenNote = _bs && optimalWindow && !_same\(_bs, String\(optimalWindow\)\) && !_same\(_bs, seasonLine\)/.test(season) && /\{whenNote\?<div data-when-note=""/.test(season),
  "SEASON prints the when-to-go note under the best window", "SeasonalGuidancePanel no longer prints bestSeason beside an optimal window");

const gear = read("src/components/RouteGearCheck.tsx");
need(/if\(!any&&_note&&!\["scrambling","hiking","scramble","hike","bouldering"\]\.includes\([^)]*\)\)return <div data-ropework-note=""/.test(gear),
  "ROPEWORK prints a stored note before it can say there is none", "RopeworkBox can say \"No ropework notes yet\" over a stored rope note");
need(gear.indexOf("data-ropework-note") < gear.indexOf('what="No ropework notes yet"'), "the note is tested before the empty placeholder", "the empty ROPEWORK placeholder is returned before the stored note is looked at");

const area = read("src/components/AreaPage.tsx");
need(/: ownWay \? section\(<AreaGettingThere area=\{\{ \.\.\.area, lat: null, lng: null \}\} C=\{C\} onEdit=\{null\} flat \/>\) : null\}/.test(area),
  "an area above the crags that stores a way in shows it, with no drive link to its own centre", "AreaPage no longer shows a region's stored parking and directions, or hands Getting there the region's centre");
need(/ownFacts \? <AreaFactsCard [^>]*storedOnly \/>/.test(area), "an area above the crags that stores a season or facing shows it", "AreaPage no longer shows a region's stored season and facing");
for (const v of ["ownWay", "ownFacts"]) need(new RegExp("const " + v + ' = !formation && area\\.area_type !== "state" && area\\.area_type !== "country" && area\\.area_type !== "world"').test(area),
  v + " is never true on a state, country or the world", v + " can be true on a state or country page");
const sections = read("lib/AreaPageSections.jsx");
need(/if \(storedOnly\) missing\.length = 0;\n  if \(storedOnly && !facts\.length && !season\) return null;/.test(sections), "the stored-only facts card asks for nothing", "the stored-only AreaFactsCard can draw an Add tile on a page with no editor");

// The pure rule: a location that only names the area the route is filed under is not a location.
const r = { _dbArea: { name: "Concord Tower", chain: ["Liberty Bell Group", "Concord Tower"], stateName: "Washington" } };
const cases = [
  ["Concord Tower, Liberty Bell Group, Washington", true], ["Concord Tower, Somewhere Unlisted, Washington", true], ["Washington", true],
  ["Toe of the buttress, left of the big corner", false], ["Deep notch at the headwall's south end with a waterfall in it", false],
  ["Left side of Concord Tower, below the notch", false], ["", false],
];
for (const [loc, want] of cases) need(isAreaCrumb(loc, r) === want, JSON.stringify(loc) + " -> " + (want ? "an area path" : "a location"), JSON.stringify(loc) + " was read as " + (want ? "a location" : "an area path"));
need(routeLocationText({ ...r, location: "Concord Tower, Liberty Bell Group, Washington" }) === "" && routeLocationText({ ...r, location: " Toe of the buttress " }) === "Toe of the buttress", "routeLocationText drops the area path and keeps a real location", "routeLocationText is wrong on one of the two shapes");
need(isAreaCrumb("Concord Tower, Washington", {}) === false, "with no area on the route nothing is called an area path", "a route with no area had its location dropped");

if (failures) { console.log(`\ncheck:stored-facts-shown: ${failures} FAILED`); process.exit(1); }
console.log("\ncheck:stored-facts-shown: ok — Location on mountain routes, the when-to-go note, the rope note and a region's own facts each reach the page.");
