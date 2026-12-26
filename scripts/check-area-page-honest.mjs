#!/usr/bin/env node
// check:area-page-honest — the area page prints only what is stored, and its counts add up.
//
// The area page gained ABOUT, AREA FACTS, CLIMBS HERE, GRADE SPREAD and GETTING THERE on
// 2026-10-15 (lib/AreaPageSections.jsx, lib/DbAreaBrowser.jsx). Three ways those can start lying
// without any test noticing, each the shape of a defect this repo has shipped before:
//
//   1. A FACT WITH NO VALUE. The facts grid is a list of `facts.push([label, value])`; a push
//      that is not gated on its own column prints "Rock — undefined" or "Walk-in — about 0 min"
//      at a climber (check:untracked-factors: a factor nobody measured must not read as zero).
//      Rule: every push sits on a line that begins `if (area.<col>`, and (since 2026-11-25) carries an
//      `else missing.push([label, field])`, so an empty fact still shows, as an Add, rather than vanishing.
//   2. A HEADLINE THAT IS NOT THE SUM OF ITS BARS. The chart's title count must be computed
//      from the rows it draws, and a remainder the bars cannot show must be said in words
//      (check:count-matches-its-list: a count and the list under it agree, on ONE screen).
//   3. TWO WAYS TO DRIVE THERE. The bare "Directions" button in the action row was replaced by
//      the GETTING THERE card; if both exist again the page offers one destination twice, and
//      one of them will be the un-captioned one (check:trailhead-directions' rule, on the area).
//
// Static, so it sits in `npm run build`. Injection suite: scripts/oneoff/inject-area-edit-fields-cases.mjs.
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { readAppFile } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
let fails = 0;
const fail = (m) => { console.log("  FAIL  " + m); fails++; };
const ok = (m) => console.log("  ok    " + m);

const sections = read("lib/AreaPageSections.jsx");
const browser = readAppFile(path.join(ROOT, "lib/DbAreaBrowser.jsx"));

// ── 1. every fact is gated on its own column ──
const factsBody = (sections.match(/export function AreaFactsCard[\s\S]*?\n\}/) || [""])[0];
const pushes = factsBody.split("\n").filter((l) => /facts\.push\(/.test(l));
if (!pushes.length) fail("AreaFactsCard has no `facts.push(` — ANCHOR LOST");
for (const l of pushes) {
  if (!/^\s*if \(\(?area\.[a-z_]+/.test(l)) fail(`a fact is pushed without a gate on its own column: ${l.trim().slice(0, 90)}`);
  // EVERY FACT IS LISTED, on file or not (owner note 2026-11-25: "It should show all even if there's no data for it
  // so that we can allow users to add that information via the edit"). A fact with no `else missing.push(` would
  // vanish from the card when its column is empty, so a climber could not see that it can be added.
  else if (!/\belse missing\.push\(\["[A-Za-z -]+", "[a-z_]+"\]\)/.test(l)) fail(`a fact has no "Not on file yet" branch — it disappears when empty: ${l.trim().slice(0, 90)}`);
}
if (pushes.length && !fails) ok(`${pushes.length} facts, each gated on the column it prints, each listed as missing when empty`);
if (!/if \(!season\) missing\.push\(\["Season", "season_months"\]\)/.test(factsBody)) fail("AreaFactsCard does not list a missing SEASON as an Add");
// Every missing fact's key must be a field the area editor offers, or its Add opens the sheet at nothing.
const editKeys = [...read("lib/areaFields.js").matchAll(/\{ k: "([a-z_]+)"/g)].map((m) => m[1]);
for (const m of factsBody.matchAll(/missing\.push\(\["([^"]+)", "([a-z_]+)"\]\)/g)) if (!editKeys.includes(m[2])) fail(`AreaFactsCard's missing "${m[1]}" opens field "${m[2]}", which lib/areaFields.js does not offer`);

// ── 2. the chart's headline is the sum of its bars ──
const chartBody = (sections.match(/export function ClimbsChart[\s\S]*?\n\}/) || [""])[0];
if (!/const sum = rows\.reduce\(/.test(chartBody)) fail("ClimbsChart's `sum` is no longer reduced from the rows it draws — ANCHOR LOST");
if (!/sum\.toLocaleString\(\) \+ " climb"/.test(chartBody)) fail("ClimbsChart's headline count is not `sum` — the title could disagree with the bars under it");
if (!/total > sum/.test(chartBody)) fail("ClimbsChart does not say when `total` exceeds the bars' sum — a remainder would be hidden");
if (/stats\.total\.toLocaleString\(\) \+ " climb"|total\.toLocaleString\(\) \+ " climb"/.test(chartBody)) fail("ClimbsChart prints `total` as its headline — that is the RPC's count, not the bars'");
const gradeBody = (sections.match(/export function GradeSpread[\s\S]*?\n\}/) || [""])[0];
// The grade spread draws ONE scale. Until 2026-11-18 it said the rest in words ("276 of 385 list a 5.x grade");
// the owner removed that line and asked for a discipline picker instead, so the rule is now that every scale
// the area has is a chip the climber can pick, and the picked chip says so.
if (!/const scales = \[/.test(gradeBody)) fail("GradeSpread no longer lists the scales the area has (`const scales = [`) — ANCHOR LOST");
if (!/Object\.keys\(bySys\)\.filter\(k => !SYS_ORDER\.includes\(k\)\)/.test(gradeBody)) fail("GradeSpread's picker drops a scale that is not in SYS_ORDER — its climbs would be on no chart a climber can open");
if (!/scales\.map\(k => <button.*aria-pressed=\{k === sys\}/.test(gradeBody)) fail("GradeSpread no longer offers every scale as a chip that says which one is picked");
// EVERY DISCIPLINE IS ITS OWN CHIP (owner, 2026-11-18: "grade spread needs to have trad, sport, top rope be it's own
// discipline. Make sure every dicipline is its own chip if there's that type of climbing in that area"). The chips
// were one per SCALE, so trad, sport and top rope drew as a single "Rock". They are now one per discipline with a
// graded climb here, and the scale chips above are the picked discipline's own scales.
if (!/const discs = \[\.\.\.DISC_ORDER\.filter\(k => byDisc\[k\]\), \.\.\.Object\.keys\(byDisc\)\.filter\(k => k && !DISC_ORDER\.includes\(k\)\), \.\.\.\(byDisc\[""\] \? \[""\] : \[\]\)\]/.test(gradeBody)) fail("GradeSpread's discipline chips drop a discipline (one not in DISC_ORDER, or the climbs filed with no type) — its climbs would be on no chart a climber can open");
if (!/discs\.map\(k => <button.*aria-pressed=\{k === disc\}/.test(gradeBody)) fail("GradeSpread no longer offers every discipline as a chip that says which one is picked");
// ON THE WEBSITE the pickers are dropdowns (owner, 2026-12-23): the phone's row hides its scrollbar, so mountaineering and
// scrambling sat past the card's edge where a mouse could not reach them. The dropdown must offer the same whole list.
if (!/<select aria-label="Grade spread discipline"[^\n]*\{discs\.map\(k => <option /.test(gradeBody)) fail("GradeSpread's website dropdown no longer lists every discipline the area has (`discs`)");
if (!/<select aria-label="Grade spread grading scale"[^\n]*\{scales\.map\(k => <option /.test(gradeBody)) fail("GradeSpread's website dropdown no longer lists every scale the picked discipline is graded on (`scales`)");
// EVERY GRADE UNDER THE CHART IS NAMED (owner, 2026-12-23: 5.3, 5.5, 5.7, 5.9, 5.11 and 5.13 were blank), ON ONE LINE
// UNDER ITS OWN BAR (owner, 2026-12-25: every second label had been dropped to a second line, "not aligned").
if (!/\{full\.map\(c => <div key=\{c\.b\}[^\n]*\}\}>\{crowded \? short\(c\) : label\(c\)\}<\/div>\)\}/.test(gradeBody)) fail("GradeSpread no longer prints a label under EVERY column — a grade the chart draws would go unnamed");
if (/twoLines|paddingTop: [^,}\n]*i % 2/.test(gradeBody)) fail("GradeSpread staggers its grade labels onto two lines again — the owner asked for one aligned line (2026-12-25)");
if (!/data-cm-grade-axis="" style=\{\{[^\n]*gap: gap \+ "%"/.test(gradeBody)) fail("GradeSpread's label row no longer uses the bars' own gap (gap + \"%\") — the labels drift off the bars' centres");
if (!/const mine = rows\.filter\(g => g\.disc === disc\)/.test(gradeBody)) fail("GradeSpread's columns are no longer the PICKED discipline's rows — a chip would draw another discipline's climbs");
if (!/by_grade_disc/.test(sections)) fail("the grade spread no longer reads area_climb_stats.by_grade_disc (0476) — without it the chart cannot tell trad from sport");
// A scale holding a sliver of the picked discipline's climbs gets no chip (owner, 2026-11-18). The bar may be
// lowered, never raised past 5%: above that a real second scale (alpine on Class is ~8% of its graded climbs)
// would lose its chart.
if (!/const SCALE_MIN_SHARE = 0\.0[0-5]\d*;/.test(sections)) fail("SCALE_MIN_SHARE is gone or above 5% — a scale a discipline is really graded on would lose its chip");
if (!/\.filter\(k => !disc \|\| bySys\[k\] >= byDisc\[disc\] \* SCALE_MIN_SHARE\)/.test(gradeBody)) fail("GradeSpread no longer measures a scale's share against the PICKED discipline's own climbs — ANCHOR LOST");
if (/yds: "Rock"/.test(sections)) fail("a grade-spread chip is labelled \"Rock\" again — trad, sport and top rope are each their own chip (owner, 2026-11-18)");
if (/on other scales|" list a "/.test(gradeBody)) fail("GradeSpread prints the \"N of M list a grade\" line again — the owner removed it (2026-11-18); the picker is how the other scales are reached");
if (!fails) ok("the chart's headline is the sum of its bars, and the grade spread offers every discipline the area has, on every scale it is graded on");

// ── 3. one way to drive there ──
const dir = (browser.match(/maps\/dir/g) || []).length;
if (dir !== 1) fail(`lib/DbAreaBrowser.jsx offers maps/dir ${dir} times — the area page must carry ONE drive control (the GETTING THERE card)`);
else ok("one drive control on the area page");
if (/>Directions<\/a>/.test(browser)) fail("the bare `Directions` link is back in the action row — the GETTING THERE card already drives there");
if (!/function AreaGettingThere\(/.test(browser)) fail("AreaGettingThere is gone from lib/DbAreaBrowser.jsx — ANCHOR LOST");
if (!/No directions on file yet/.test(browser)) fail("GettingThere has no empty state — a crag with nothing stored would render a bare card");
if (!/<PendingAreaEdits /.test(browser)) fail("the pending-edits banner is not mounted on the area page — a suggestion would be invisible until it landed");

// ── 4. Latest from this area is on a PLACE ──
// Owner, 2026-12-02: not on a state page, and more focused; North Cascades is a good place for it. The card rendered on
// the world, every country, every state and the filing groupings under a state (Washington's Northwest Region). The
// mount is gated by showsLatestReports (lib/areaScope.js), which refuses those and an area marked is_grouping (0569).
const before = fails;
const mounts = browser.match(/<AreaLatestReports /g) || [];
if (mounts.length !== 1) fail(`<AreaLatestReports is mounted ${mounts.length} times on the area page — expected ONE, gated by showsLatestReports`);
else if (!/showsLatestReports\(area\) \? <AreaLatestReports /.test(browser)) fail("<AreaLatestReports is mounted without the showsLatestReports(area) gate — it would render on a state and on a filing grouping again");
if (!/\{latestEl \? <AreaReportsLine /.test(browser)) fail("<AreaReportsLine is not mounted behind latestEl — the reports line would jump to a card that is not on the page, or is gone");
const { showsLatestReports } = await import(pathToFileURL(path.join(ROOT, "lib/areaScope.js")).href);
for (const [a, want, what] of [
  [{ area_type: "state" }, false, "a state"], [{ area_type: "country" }, false, "a country"], [{ area_type: "world" }, false, "the world"],
  [{ area_type: "region", is_grouping: true }, false, "a filing grouping (is_grouping)"],
  [{ area_type: "region", is_grouping: false }, true, "a region that is a place (North Cascades)"],
  [{ area_type: "region" }, true, "a region whose row predates 0569 (no is_grouping)"],
  [{ area_type: "crag" }, true, "a crag"], [{ area_type: "peak" }, true, "a peak"],
]) if (showsLatestReports(a) !== want) fail(`showsLatestReports gives ${!want} for ${what} — expected ${want}`);
if (fails === before) ok("Latest from this area renders on places only: not the world, a country, a state or a filing grouping");

if (fails) { console.log(`\ncheck:area-page-honest FAILED — ${fails} finding(s).`); process.exit(1); }
console.log("\ncheck:area-page-honest: ok — facts are gated on their columns, the chart's headline is its bars' sum, and the page drives there once.");
