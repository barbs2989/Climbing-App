#!/usr/bin/env node
// Injection harness for check:pitch-split, after pitch_detail's two boxes (PITCH-BY-PITCH and
// ROUTE BETA) became one ordered ROUTE BREAKDOWN.
//
// The guard's healthy output is "6 real payloads split correctly", which is exactly what a guard
// that has stopped looking prints. Each case edits RouteDetail.jsx in place, proves the edit
// LANDED by checksum, runs the guard, and restores the file byte-identically.
//
// Cases 1-3 are the original three re-run against the merged section — a guard that still catches
// everything it used to is half the claim. Case 4 is the property the merge ADDED. Cases 5 and 6
// are #1440's shortfall rule in both directions, carried over because a rule that only ever
// suppresses is satisfied by deleting the feature.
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
// pitchEntryKind and breakdownRows moved to lib/breakdownRows.js (PR56); a case names the file its anchor lives in.
const BREAKDOWN_LIB = path.join(ROOT, "lib", "breakdownRows.js");
// PR57 moved the ROUTE BREAKDOWN card (badge, shortfall line) to src/components/RouteBreakdown.tsx.
const BREAKDOWN_CARD = path.join(ROOT, "src", "components", "RouteBreakdown.tsx");
const sum = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 12);

const CASES = [
  {
    name: "1. per-ROUTE verdict restored (the pre-#1042 classifier)",
    file: BREAKDOWN_LIB,
    find: "function pitchEntryKind(p,route){\n",
    repl: "function pitchEntryKind(p,route){\n  return isPitched(route)?\"pitch\":\"stage\";\n",
    expect: "fail",
  },
  {
    name: "2. glued badge — 'P'+raw label instead of 'P'+parsed number",
    file: BREAKDOWN_CARD,
    find: '}}>{isPitch?("P"+r._badge):r._seq}</div>',
    repl: '}}>{isPitch?("P"+r._n):r._seq}</div>',
    expect: "fail",
  },
  {
    name: "3. travel legs dropped instead of drawn",
    file: BREAKDOWN_LIB,
    find: "  return {rows:rows,pitchCount:nP,stageCount:nS};",
    repl: '  return {rows:rows.filter(r=>r._kind==="pitch"),pitchCount:nP,stageCount:nS};',
    expect: "fail",
  },
  {
    name: "4. ORDER lost — every section, then every pitch (the old two boxes, merged)",
    file: BREAKDOWN_LIB,
    find: "  return {rows:rows,pitchCount:nP,stageCount:nS};",
    repl: '  return {rows:rows.filter(r=>r._kind==="stage").concat(rows.filter(r=>r._kind==="pitch")),pitchCount:nP,stageCount:nS};',
    expect: "fail",
  },
  {
    // It has to BYPASS pitchShortfall, not call it with a different `shown`: the `> described`
    // half of that predicate is inside the function, so handing it the roped count still refuses.
    // A first version did exactly that, landed by checksum and reproduced no defect at all.
    name: "5. #1440 reverted — shortfall measured against the ROPED count again",
    file: BREAKDOWN_CARD,
    find: "const short=pitchShortfall(route,rows.length)?",
    repl: "const short=(route.pitches&&pitchCount&&route.pitches>pitchCount)?",
    expect: "fail",
  },
  {
    name: "6. #1440 satisfied by deletion — never claim a shortfall at all",
    file: BREAKDOWN_CARD,
    find: "const short=pitchShortfall(route,rows.length)?",
    repl: "const short=false?",
    expect: "fail",
  },
];

const originals = new Map();
for (const f of new Set([FILE, ...CASES.map((c) => c.file || FILE)])) originals.set(f, fs.readFileSync(f, "utf8"));
const sums = new Map([...originals].map(([f, t]) => [f, sum(t)]));
let bad = 0;

// A clean tree must pass, or every "fail" below is meaningless.
if (run() !== "pass") { console.log("  BROKEN  check:pitch-split does not pass on a clean tree"); process.exit(1); }
console.log("  ok      clean tree: check:pitch-split passes");

for (const c of CASES) {
  const file = c.file || FILE; const original = originals.get(file); const before = sums.get(file);
  if (!original.includes(c.find)) { console.log(`  BROKEN  ${c.name}: anchor not found — re-anchor this case`); bad++; continue; }
  fs.writeFileSync(file, original.replace(c.find, c.repl));
  const landed = sum(fs.readFileSync(file, "utf8")) !== before;
  let got;
  try { got = run(); } finally { fs.writeFileSync(file, original); }
  if (sum(fs.readFileSync(file, "utf8")) !== before) { console.log("  BROKEN  restore did not return the file byte-identically"); process.exit(1); }
  if (!landed) { console.log(`  BROKEN  ${c.name}: edit never landed`); bad++; continue; }
  if (got === c.expect) console.log(`  ok      ${c.name} — guard ${got === "fail" ? "CAUGHT it" : "stayed quiet"}`);
  else { console.log(`  MISS    ${c.name} — guard ${got}ed, expected ${c.expect}`); bad++; }
}

function run() {
  try { execFileSync("node", [path.join(ROOT, "scripts", "check-pitch-split.mjs")], { cwd: ROOT, stdio: "pipe" }); return "pass"; }
  catch { return "fail"; }
}

console.log("");
console.log(bad ? `${bad} problem(s) — check:pitch-split is not proven.` : `ok — ${CASES.length}/${CASES.length}, and the file is byte-identical to where it started.`);
process.exit(bad ? 1 : 0);
