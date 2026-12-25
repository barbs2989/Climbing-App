#!/usr/bin/env node
// Injection harness for check:alpine-conditions.
//
// Its healthy output is "each discipline reads its own conditions", which is what a guard that has
// stopped looking prints too. Each case puts back one way the alpine Conditions tab could tell a
// climber the wrong thing, proves the edit LANDED by checksum, runs the guard, and restores every
// file byte-identically. Judged on the guard's own FAIL lines (an injection that trips a different
// assertion is not a catch), and an expectation already present in the clean run is refused.
//   1  the refreeze flag on a snow-free scramble (glacier logic where it means the opposite)
//   2  a start that forgets the way DOWN (the owner's "going down is more dangerous")
//   3  a start counted back from a Planner FLOOR (too late, the dangerous direction)
//   4  roadside waterfall ice read as alpine ice (a start time and softening where neither exist)
//   5  a thunder deadline that ignores noon
//   6  the tab gate reverted to crags only
//   7  the weather panel back on Safety for alpine routes
//   8  a flag that hard-codes mph (check:units' failure, on this card)
//   9  a failed forecast that no longer says it is not a reading
//   10 SILENT: a reworded "what a forecast cannot see" line keeps its claim
//   11 an off-season avalanche zone read as Low (the absence of a forecast shown as a rating)
//   12 a route in a zone's hole read as inside it
//   13 a failed avalanche read that no longer says it is not a rating
//   14 a snow station from another range (no 30 km cap)
//   15 outcomes from any date, not the last 60 days
//   16 the alpine tick list loses Turned around again
//   17 a zone named after its forecasting centre printed on screen ("CAIC zone")
//   18 the season read at the grid cell's own height, not the top of the climb
//   19 a failed climate read that no longer says it says nothing about the season
//   20 a day the models disagree on goes unflagged
//   21 ONE model answering read as the models agreeing
//   22 a start counted back from a softening hour on a night that never froze
//   24-28 WHOLE-DAY rows: a glacier given a start from a total, the way up at half the day, a
//         multi-day row counted as one push, a published total called "only a minimum", and an
//         assumed split no longer said to be assumed
//   23 a start from a fit party's stored legs that no longer says so
//
// DO NOT COMMIT WHILE THIS RUNS — it edits the app source in place (#1190).
import "../lib/planted-bugs.mjs"; // puts the source back however this ends
import { execFileSync } from "child_process";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FILE = path.join(ROOT, "RouteDetail.jsx");
const LOGIC = path.join(ROOT, "lib", "alpineConditions.js");
const ICEKIND = path.join(ROOT, "lib", "iceKind.js");
const CARD = path.join(ROOT, "lib", "AlpineConditionsCard.jsx");
const AVY = path.join(ROOT, "lib", "avalanche.js");
const SNOTEL = path.join(ROOT, "lib", "snotel.js");
// PR67: the card's sections moved to src/components, and its shared wording (flagText, recentOutcomes) to lib/.
const SHARED = path.join(ROOT, "lib", "alpineConditionsShared.js");
const FCBOX = path.join(ROOT, "src", "components", "ForecastBox.tsx");
const AVYSEC = path.join(ROOT, "src", "components", "AvalancheSection.tsx");
const SEASON = path.join(ROOT, "src", "components", "SeasonSection.tsx");
const CORE = path.join(ROOT, "ClimbMatchCore.jsx");
const FORECAST = path.join(ROOT, "lib", "forecast.js");
const sum = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 12);

const CASES = [
  { name: "1. a snow-free scramble gets the glacier's refreeze logic", file: LOGIC,
    find: "  if (snowLegs && ctx.snowFt != null) {", repl: "  if (ctx.snowFt != null) {",
    expect: "fail", expectText: "a snow-free scramble gets NO refreeze" },
  { name: "2. the start forgets the way down", file: LOGIC,
    find: "const need = L.fromCamp ? L.up * (1 + LIMITS.descentShareOfPush) : L.up + (L.down || 0);", repl: "const need = L.up;",
    expect: "fail", expectText: "start = softening - (6 h up + 4 h down)" },
  { name: "3. a start is counted back from a Planner floor", file: LOGIC,
    find: "if (L && !L.floor && L.up != null) {", repl: "if (L && L.up != null) {",
    expect: "fail", expectText: "only a FLOOR gives NO start" },
  /* The ice/mixed kinds moved to lib/iceKind.js (2026-12-02), which condKind and the route page's layout both read. */
  { name: "4. roadside waterfall ice is read as alpine ice", file: ICEKIND,
    find: "if (d === \"ice\") return (/\\bAI\\s*\\d/i.test(g) || snowInGrade || onPeak(route) || mountainIce || long) ? \"alpineice\" : \"waterfall\";", repl: "if (d === \"ice\") return \"alpineice\";",
    expect: "fail", expectText: "roadside WI4 on a crag is WATERFALL ice" },
  { name: "5. the thunder deadline ignores noon", file: LOGIC,
    find: "const noon = noonOf(fc, day), off = Math.min(noon, thunder.at);", repl: "const noon = noonOf(fc, day), off = thunder.at;",
    expect: "fail", expectText: "off the summit by NOON" },
  { name: "6. the Conditions tab is gated to crags again",
    find: ".filter(x=>x[0]===\"planner\"?showPlan:true)", repl: ".filter(x=>x[0]===\"planner\"?showPlan:x[0]===\"forecast\"?showScore:true)",
    expect: "fail", expectText: "the Conditions tab is offered and its card mounts" },
  /* Inverted again 2026-11-11: the forecast is off Safety wherever the Conditions tab carries it (owner), so the defect is it coming back. */
  { name: "7. the weather panel is repeated on Safety for alpine routes again",
    /* PR59: wxEl() is rendered inside RouteSafetyTab (a prop), so the gate is on the call site in RouteDetail.jsx, where showScore/showAlpineCond are in scope. */
    find: "so Safety never draws the forecast. */()=>null}", repl: "so Safety never draws the forecast. */wxEl}",
    expect: "fail", expectText: "the weather panel stays off Safety on an alpine route" },
  { name: "8. a flag hard-codes mph", file: SHARED,
    find: "\"Summit gusts to \" : \"Gusts to \") + uWind(v.gust) + when", repl: "\"Summit gusts to \" : \"Gusts to \") + Math.round(v.gust) + \" mph\" + when",
    expect: "fail", expectText: "in metric units only" },
  { name: "9. a failed forecast no longer says it is not a reading", file: FCBOX,
    find: "Couldn’t load the forecast, so no flags are shown. This is not a reading of the conditions.", repl: "Couldn’t load the forecast.",
    expect: "fail", expectText: "a failed forecast shows NO flags" },
  { name: "10. SILENT: the glacier's blind-spot line is reworded, claim intact", file: FCBOX,
    find: "glacier: \"A forecast can’t see whether bridges are open or a boot track is in — check recent reports.\",", repl: "glacier: \"A forecast can’t see whether bridges are open or a boot track is in — read the latest reports.\",",
    expect: "pass" },
  { name: "11. an off-season avalanche zone is read as Low", file: AVY,
    find: 'Object.assign({ kind: p.off_season ? "off" : "none" }, base)', repl: 'Object.assign({ kind: "bands", max: 1, today: { upper: 1, middle: 1, lower: 1 } }, base)',
    expect: "fail", expectText: "off season is 'off', never a rating" },
  { name: "12. a route in a zone's hole is read as inside it", file: AVY,
    find: "for (let k = 1; k < rings.length; k++) if (inRing(lng, lat, rings[k])) return false; ", repl: "",
    expect: "fail", expectText: "a point in a zone's HOLE is not" },
  { name: "13. a failed avalanche read no longer says it is not a rating", file: AVYSEC,
    find: "Couldn’t load the avalanche forecast. This is not a rating.", repl: "Couldn’t load the avalanche forecast.",
    expect: "fail", expectText: "a failed avalanche read says it is not a rating" },
  { name: "14. a snow station from another range (no distance cap)", file: SNOTEL,
    find: "if (km <= (maxKm || 30) && (!best || km < best.km))", repl: "if (!best || km < best.km)",
    expect: "fail", expectText: "no station within 30 km gives none" },
  { name: "15. outcomes from any date, not the last 60 days", file: SHARED,
    find: ' && Date.parse(String(a.date).slice(0, 10) + "T12:00:00Z") >= cut', repl: "",
    expect: "fail", expectText: "from the last 60 days, newest first" },
  { name: "16. the alpine tick list loses Turned around", file: CORE,
    find: 'if(c==="alpine")return ["Summit","Turned around","Onsight","Lead","Swapped leads","Follow","Solo","Hung","Fell"]', repl: 'if(c==="alpine")return ["Summit","Onsight","Lead","Swapped leads","Follow","Solo","Hung","Fell"]',
    expect: "fail", expectText: "can log a Summit AND a Turned around" },
  { name: "17. a zone named after its forecasting centre is printed", file: AVY,
    find: "const base = { zone: zoneName(p),", repl: "const base = { zone: p.name || null,",
    expect: "fail", expectText: "a zone named after its forecasting centre is not printed" },
  { name: "18. the season is read at the grid cell's height, not the top", file: FORECAST,
    find: '(em != null ? "&elevation=" + em : "")', repl: '""',
    expect: "fail", expectText: "the season is read at the TOP of the climb" },
  { name: "19. a failed climate read no longer says it says nothing about the season", file: SEASON,
    find: "Couldn’t load the climate. This says nothing about the season.", repl: "Couldn’t load the climate.",
    expect: "fail", expectText: "a failed climate read says it says nothing about the season" },
  { name: "20. a day the models disagree on goes unflagged", file: LOGIC,
    find: '    if (g && g[1] - g[0] >= LIMITS.spreadGust) o.push("gust");\n', repl: "",
    expect: "fail", expectText: "models 45 mph apart on the day's top gust flag it" },
  { name: "21. one model answering reads as the models agreeing", file: LOGIC,
    find: "const range = function (v) { return v.length >= 2 ? [v[0], v[v.length - 1]] : null; };", repl: "const range = function (v) { return v.length >= 1 ? [v[0], v[v.length - 1]] : null; };",
    expect: "fail", expectText: "ONE model answering is no comparison" },
  { name: "22. a start counted back from 'softening' on a night that never froze", file: LOGIC,
    find: "if (snowLegs && softAt != null && !noFreeze) {", repl: "if (snowLegs && softAt != null) {",
    expect: "fail", expectText: "that day gets NO snow-anchored start" },
  { name: "23. a start from a fit party's stored legs no longer says so", file: FCBOX,
    find: "P.legsStored ? \". Times are this route\u2019s published times for a fit party (Plan tab), so a slower party should start earlier.\" : ", repl: "false ? \"\" : ",
    expect: "fail", expectText: "says they are a fit party's times" },
  { name: "24. a glacier given whole-day legs (a start with no sun deadline, later than the sun allows)", file: LOGIC,
    find: "(kind !== \"scramble\" && kind !== \"alpinerock\")) return null;", repl: "false) return null;",
    expect: "fail", expectText: "a glacier, alpine ice, waterfall ice and crag mixed get NO whole-day legs" },
  { name: "25. the whole-day way up counted at half the day (a start too LATE for the storm)", file: LOGIC,
    find: "wholeDayUpShare: 0.8,", repl: "wholeDayUpShare: 0.5,",
    expect: "fail", expectText: "a scramble's whole-day 10 h is 8 h up + 2 h down" },
  { name: "26. a multi-day whole-day row counted back as one push (the camp is not the car)", file: FCBOX,
    find: "const wd = P.publishedIsWholeDay && !fromCamp ?", repl: "const wd = P.publishedIsWholeDay ?",
    expect: "fail", expectText: "the card counts a whole-day row back only on a single day" },
  { name: "27. a whole-day row told its estimate is 'only a minimum' (it is a published total)", file: FCBOX,
    find: "No start time: this climb’s published time is one whole-day figure, with no split between the walk in and the climb", repl: "No start time: the Plan tab’s estimate for this climb is only a minimum figure",
    expect: "fail", expectText: "a whole-day figure is not 'only a minimum'" },
  { name: "28. a start from a whole-day total that stops saying the split is assumed", file: FCBOX,
    find: "with no split, so the way up is counted as ", repl: "so the way up is counted as ",
    expect: "fail", expectText: "says the split is ASSUMED" },
];

const SNAP = new Map([FILE, LOGIC, ICEKIND, CARD, AVY, SNOTEL, CORE, FORECAST, SHARED, FCBOX, AVYSEC, SEASON].map((f) => [f, fs.readFileSync(f, "utf8")]));
const restoreAll = () => { for (const pair of SNAP) fs.writeFileSync(pair[0], pair[1]); };
const treeOk = () => [...SNAP].every((pair) => sum(fs.readFileSync(pair[0], "utf8")) === sum(pair[1]));
let bad = 0;

function run() {
  try { return { status: "pass", out: execFileSync("node", [path.join(ROOT, "scripts", "check-alpine-conditions.mjs")], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) }; }
  catch (e) { return { status: "fail", out: String((e && e.stdout) || "") + String((e && e.stderr) || "") }; }
}

const clean = run();
if (clean.status !== "pass") { console.log("  BROKEN  check:alpine-conditions does not pass on a clean tree"); process.exit(1); }
console.log("  ok      clean tree: check:alpine-conditions passes");
for (const c of CASES) if (c.expectText && clean.out.split("\n").some((l) => l.indexOf("  FAIL") === 0 && l.includes(c.expectText))) { console.log(`  BROKEN  ${c.name}: its expectation already FAILS on the clean run`); bad++; }

for (const c of CASES) {
  const target = c.file || FILE, origin = SNAP.get(target);
  if (!origin.includes(c.find)) { console.log(`  BROKEN  ${c.name}: anchor not found — re-anchor this case`); bad++; continue; }
  fs.writeFileSync(target, origin.replace(c.find, c.repl));
  const landed = sum(fs.readFileSync(target, "utf8")) !== sum(origin);
  let got;
  try { got = run(); } finally { restoreAll(); }
  if (!treeOk()) { console.log("  BROKEN  TREE NOT RESTORED — a file did not come back byte-identically"); process.exit(1); }
  if (!landed) { console.log(`  BROKEN  ${c.name}: edit never landed`); bad++; continue; }
  if (got.status !== c.expect) { console.log(`  MISS    ${c.name} — guard ${got.status}ed, expected ${c.expect}`); bad++; continue; }
  if (c.expectText && !got.out.split("\n").filter((l) => l.indexOf("  FAIL") === 0).some((l) => l.includes(c.expectText))) { console.log(`  WRONG FAILURE  ${c.name} — the guard failed, but on a different assertion than this case names`); bad++; continue; }
  console.log(`  ok      ${c.name} — guard ${got.status === "fail" ? "CAUGHT it" : "stayed quiet"}`);
}
console.log("");
console.log(bad ? `${bad} problem(s) — check:alpine-conditions is not proven.` : `ok — ${CASES.length}/${CASES.length}, and every file is byte-identical to where it started.`);
process.exit(bad ? 1 : 0);
