import { fileHref } from "./lib/file-href.mjs";
import { NPX, NPX_PRE } from "./lib/npx.mjs";
// check:climber-hazards — HAZARDS CLIMBERS REPORTED: one rule, every screen agreeing, and VOTES NEVER HIDE ONE.
//
// A hazard a climber mentions in a trip report, that the route's own hazard lists do not state, is announced in
// three places: the Overview banner, the Safety tab's one line, and the Conditions tab's HAZARDS list (where it
// is listed with its Still there / Gone now tally). The rule lives in lib/climberHazards.js and lib/routeKw.js.
//
// WHY IT EXISTS. Between #4170 and #4295 four code reviews and an audit each found bugs in this rule that nothing
// ran: road tags stripped on one screen and not another, undated reports read as old, objective hazards called
// "not in the route info", the Overview card listing a hazard as current AND cleared — and, above all, "Gone now"
// votes hiding a fresh report: old votes, one new tap, a UTC time against a local date, a phone clock, an
// optimistic update, a same-day vote. The owner's decision (2026-12-09): VOTES NEVER HIDE A REPORTED HAZARD. They
// are information, the tally beside it on the Conditions tab. This guard holds that decision and every other case.
//
// Static: bundles the real modules with esbuild and executes them. No browser, no database.
//   1. VOTES NEVER HIDE: passing a vote tally that says "gone" changes nothing; the card has no "cleared" list.
//   2. climberFlaggedHazards: every hazard reported RECENTLY is announced, whatever the route text or votes say.
//   3. THE PROMISE: every flagged hazard is a row of the HAZARDS list (isReportsHazardRow), on every case.
//   4. buildConsensus lists every recent hazard a report tagged.
//   5. WIRING: each reader calls the shared rule and none reads votes; the votes are still shown; the jump lands
//      on a tab that mounts the list; a report's filed time is the database's.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readAppFile } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entry = path.join(ROOT, `.climber-hazards-entry-${process.pid}.mjs`);
const out = path.join(ROOT, `.climber-hazards-${process.pid}.mjs`);
const clean = () => { fs.rmSync(entry, { force: true }); fs.rmSync(out, { force: true }); };
/* however the run ends — a case that throws included — the two generated files leave the repo root */
process.on("exit", clean);

let failures = 0, cases = 0;
const ok = (m) => console.log("  ok    " + m);
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const check = (cond, m) => { cases++; if (cond) ok(m); else fail(m); };
const dead = (what) => {
  console.error(`\ncheck:climber-hazards FAILED — ${what}.`);
  console.error("Nothing below was checked: a scan that cannot run must never read clean.\n");
  process.exit(1);
};

fs.writeFileSync(entry, [
  /* RELATIVE to the entry, which sits in the repo root: esbuild does not resolve file:// URLs */
  `export * from "./lib/climberHazards.js";`,
  `export { buildConsensus, isRecent, RECENT_DAYS } from "./ClimbMatchCore.jsx";`,
  `export { routeKw } from "./lib/routeKw.js";`,
].join("\n"));
try {
  execFileSync(NPX, [...NPX_PRE, "esbuild", entry,
    "--bundle", "--format=esm", "--platform=node", "--jsx=automatic",
    "--define:import.meta.env={}",
    "--external:react", "--external:react-dom", "--external:@tanstack/react-query",
    "--log-level=error", "--outfile=" + out], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
} catch { dead("esbuild could not bundle lib/climberHazards.js + ClimbMatchCore.jsx"); }

const mod = await import(fileHref(out) + "?t=" + Date.now());
for (const name of ["climberFlaggedHazards", "isClimberFlagged", "isReportsHazardRow", "withoutRoadTags", "buildConsensus"]) {
  if (typeof mod[name] !== "function") dead(`${name} is not exported any more — ANCHOR LOST`);
}
const { climberFlaggedHazards, isClimberFlagged, isReportsHazardRow, withoutRoadTags, buildConsensus, isRecent, RECENT_DAYS, routeKw, recentReportCount, recentReporterCount } = mod;
for (const [n, f] of Object.entries({ isRecent, routeKw, recentReportCount, recentReporterCount })) if (typeof f !== "function") dead(`${n} is not exported any more — ANCHOR LOST`);
if (!(RECENT_DAYS > 0)) dead("RECENT_DAYS is not exported from ClimbMatchCore.jsx — ANCHOR LOST");

const DAY = 864e5;
const localDay = (t) => { const d = new Date(t); const p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
/* a climb date is the climber's LOCAL calendar day */
const day = (n) => { const t = new Date(); return localDay(new Date(t.getFullYear(), t.getMonth(), t.getDate() - n, 12).getTime()); };
const at = (n) => new Date(Date.now() - n * DAY).toISOString();
const ROUTE = { id: "r1", hazards: ["Rockfall on the approach gully"] }; // Rockfall is OFFICIAL on this route
const rep = (date, text, condTags = []) => ({ user: "A climber", date, text, condTags });
const labels = (acts, route = ROUTE, ...extra) => climberFlaggedHazards(route, acts, ...extra).map((h) => h.label).sort().join(",") || "(none)";
const GONE = { "r1|Cornice": { gone: 9, still: 0, mine: "gone", votes: [{ vote: "gone", at: at(1) }, { vote: "gone", at: at(0.5) }] } };

// ---- 1. votes never hide ----
console.log("1. VOTES NEVER HIDE a reported hazard (owner, 2026-12-09)");
const fresh = [rep(day(4), "A cornice hangs over the gully."), rep(day(200), "Cornice over the gully again.")];
check(climberFlaggedHazards.length === 2, "climberFlaggedHazards takes the route and its reports — no votes");
check(isClimberFlagged.length === 1, "isClimberFlagged takes one hazard — no votes");
check(labels(fresh, ROUTE, GONE) === "Cornice", "a tally of nine Gone votes, passed anyway, does not take a fresh cornice report off");
const tagged = [rep(day(3), "x", ["Cornice fall / large cornices"]), rep(day(5), "x", ["Rockfall observed"])];
const card = buildConsensus(tagged, () => ({ gone: 9, still: 0 }));
check(card && card.hazards.length === 2 && !("clearedTags" in card), "the Overview card lists every recent hazard and has no 'reported cleared' list, whatever a vote lookup says");

// ---- 2. what is announced: every hazard reported RECENTLY (owner, 2026-12-09) ----
console.log("2. climberFlaggedHazards — every hazard climbers reported recently, whatever the route text says");
check(labels(fresh) === "Cornice", "a recent cornice report is announced");
check(labels([rep(day(400), "Saw a cornice.")]) === "(none)", "ONE report, over a year old: not announced");
check(labels([rep(day(400), "Cornice."), rep(day(500), "Cornice again.")]) === "(none)", "TWO reports, both old: not announced (it is a HAZARDS row, not a recent report)");
check(labels([rep(day(4), "Rockfall all morning.")]) === "Rockfall", "a hazard the route already lists IS announced when reported recently (a fresh report says it is current)");
/* The ROUTE'S OWN TEXT NEVER DECIDES what is announced. Deciding "not in the route info" from free-text entries failed
   five ways in one day (a softening word anywhere, only after the word, a comma, an em dash, "melted out"...), each time
   either hiding a fresh report or claiming something false. Every one of these route texts announces the same cornice. */
for (const route of [{ id: "r1", hazards: ["No cornices after July"] }, { id: "r1", hazards: ["Cornice on the summit ridge"] }, { id: "r1", hazards: ["Cornices, usually gone by July"] },
  { id: "r1", hazards: [], objHaz: ["Cornice melted out by July"] }, { id: "r1", hazards: [], watchOut: "Cornice danger is usually low by July" }, { id: "r1", hazards: "Rockfall — no bail options" }]) {
  check(labels([rep(day(3), "A huge cornice over the gully.")], route) === "Cornice", `route text ${JSON.stringify(route.hazards && route.hazards.length ? route.hazards : (route.objHaz || route.watchOut))} does not change it: the cornice report is announced`);
}
check(labels([rep(day(4), "No cornice this year.")]) === "(none)", "a NEGATED mention is not a report of the hazard");
check(labels([]) === "(none)" && labels(null) === "(none)", "no reports, or no list at all: nothing announced, no crash");
/* A recent hazard TAG no category covers is announced too: the HAZARDS list gives it a red "reported recently" row
   (audit of #4344: "Snow/ice on route" had a row on Conditions and no banner). */
check(labels([rep(day(2), "x", ["Snow/ice on route"])]) === "Snow/ice on route", "a recent uncategorised hazard tag ('Snow/ice on route') is announced");
check(labels([rep(day(200), "x", ["Snow/ice on route"])]) === "(none)", "...but not when its report is old");
/* What the banner COUNTS: the recent reports, and the climbers who filed them (audit of #4344). */
const mixed = climberFlaggedHazards(ROUTE, [{ ...rep(day(2), "Cornice over the gully."), user: "Ana" }, { ...rep(day(400), "Cornice."), user: "Ben" }, { ...rep(day(500), "Cornice again."), user: "Cy" }]);
check(mixed.length === 1 && recentReportCount(mixed[0]) === 1, "the count beside a hazard is its RECENT reports (1), not all three");
check(recentReporterCount(climberFlaggedHazards(ROUTE, [{ ...rep(day(2), "Cornice and rockfall."), user: "Ana" }, { ...rep(day(3), "Cornice again."), user: "Ana" }])) === 1, "one climber's two reports read 'A climber', not 'Climbers'");
check(recentReporterCount(climberFlaggedHazards(ROUTE, [{ ...rep(day(2), "Cornice."), user: "Ana" }, { ...rep(day(3), "Cornice."), user: "Ben" }])) === 2, "two climbers read 'Climbers'");
const PRIV = "A climber (private report)";
check(recentReporterCount(climberFlaggedHazards(ROUTE, [{ ...rep(day(2), "Cornice."), user: PRIV }, { ...rep(day(3), "Cornice."), user: PRIV }, { ...rep(day(4), "Cornice."), user: PRIV }])) === 3,
  "three PRIVATE reports (one shared name, no author) read 'Climbers', not 'A climber' (review of #4344)");
check(recentReporterCount(climberFlaggedHazards(ROUTE, [{ ...rep(day(2), "Cornice."), user: PRIV, _authorId: "u1" }, { ...rep(day(3), "Cornice."), user: PRIV, _authorId: "u1" }])) === 1,
  "...but one author's two reports are one climber");
check(labels([rep(day(2), "x", ["No flash flood risk"])]) === "(none)", "a typed tag that DENIES a hazard ('No flash flood risk') is not announced (review of #4344)");
/* ONE private report naming two hazards is one climber: counted by the report, not per hazard (review of #4344) */
check(recentReporterCount(climberFlaggedHazards(ROUTE, [{ ...rep(day(2), "Cornice over the gully and rockfall below it."), user: PRIV, _dbId: "r9" }])) === 1, "one private report naming two hazards reads 'A climber' (keyed by the report)");
check(recentReporterCount(climberFlaggedHazards(ROUTE, [{ ...rep(day(2), "Cornice."), user: PRIV, _reporterKey: "k1", _dbId: "a" }, { ...rep(day(3), "Cornice."), user: PRIV, _reporterKey: "k1", _dbId: "b" }])) === 1, "one private reporter's two reports read 'A climber' (keyed by the reporter key)");
check(recentReporterCount(climberFlaggedHazards(ROUTE, [{ ...rep(day(2), "Cornice."), user: "A climber named Bo" }, { ...rep(day(3), "Cornice."), user: "A climber named Bo" }])) === 1, "a REAL name that starts 'A climber' is a name, not the hidden placeholder");
/* An announced hazard always has a recent report and a reporter, undated reports mixed in or not. */
const withUndated = climberFlaggedHazards(ROUTE, [{ ...rep(day(2), "Cornice."), user: "Ana" }, { ...rep(null, "Cornice."), user: "Ben" }, { ...rep(null, "Cornice again."), user: "Cy" }]);
check(withUndated.length === 1 && recentReportCount(withUndated[0]) >= 1 && recentReporterCount(withUndated) >= 1, "an announced hazard never shows '(0 reports)' or no reporter, undated reports beside it or not");
/* "Recently" is whole LOCAL days: the screen says "the last ${RECENT_DAYS} days" (audit of #4344: UTC parsing dropped a day). */
check(isRecent(day(RECENT_DAYS)) === true && isRecent(day(RECENT_DAYS + 1)) === false, `a report ${RECENT_DAYS} days old is recent, ${RECENT_DAYS + 1} is not`);
/* The "in route info" hint (never decides what is announced): whole word, not negated, either hazard list. */
const hint = (route) => (routeKw({ ...route, activity: [rep(day(2), "A cornice over the gully.")] }).hazards.find((h) => h.label === "Cornice") || {}).official;
check(hint({ hazards: ["No cornices after July"] }) === false && hint({ hazards: ["Cornices usually gone by July"] }) === false && hint({ hazards: [], objHaz: ["Cornice on the summit ridge"] }) === true && hint({ hazards: ["Cornice on the ridge"] }) === true && hint({ hazards: "Cornice on the ridge; minor loose rock near the top" }) === true,
  "the 'in route info' / 'confirmed' hint: 'No cornices after July' and 'usually gone' are not; an entry naming it is, a play-down word in ANOTHER clause ('; minor loose rock') included");
/* The keyword scan's gaps (audit of #4344), and the review of #4378: a fix must never HIDE a real report. */
const says = (text, tags = []) => labels([rep(day(2), text, tags)], { id: "r1", hazards: [] });
check(says("Wasp nest at the second anchor.") === "Bees / wasps" && says("Got a bee sting at the belay.") === "Bees / wasps" && says("Stung by a hornet on the approach.") === "Bees / wasps", "'wasp nest', 'bee sting', 'stung by' are bees/wasps");
check(says("Warmed up on Queen Bee, then the main line.") === "(none)" && says("It has been windy all week, beer at the car.") === "(none)", "a route called 'Queen Bee', 'been' and 'beer' are not bees (review of #4378)");
check(says("Rock-fall in the couloir all morning.") === "Rockfall", "'rock-fall' is rockfall");
check(says("The rockfall was not bad this time, a few rocks came down.") === "Rockfall", "'was not bad' still REPORTS it: it was there, just mild (review of #4378)");
check(says("Loose rock wasn’t a problem.") === "(none)" && says("Crevasses were not a problem.") === "(none)" && says("Cornice not an issue now.") === "(none)", "'wasn’t a problem' (curly), 'were not a problem' (plural), 'not an issue' deny it");
check(/High exposure/.test(says("Summit ridge very exposed to a huge drop on both sides.")), "'exposed to a huge drop' IS exposure (review of #4378: skipping 'exposed to' hid it)");
check(says("Unconsolidated scree on the descent gully.") === "Loose scree / talus" && says("Unconsolidated rock all over the gully.") === "Loose rock", "'unconsolidated scree' is loose scree and 'unconsolidated rock' loose rock, not deep snow");
check(says("x", ["Avalanche-prone approach"]) === "(none)", "the 'Avalanche-prone approach' chip describes terrain: not an avalanche report (NOT_HAZARD_TAGS)");
const stripped = withoutRoadTags([{ date: day(1), condTags: ["Road: washout", "Cornice"] }, { date: day(1), condTags: ["Cornice"] }]);
check(stripped[0].condTags.join() === "Cornice" && stripped[1].condTags.join() === "Cornice", "withoutRoadTags takes road tags off and leaves the rest");

// ---- 3. the promise: every flagged hazard is a HAZARDS row ----
console.log("3. every hazard the banner and Safety count is a row of the Conditions tab's HAZARDS list");
const corpus = [
  fresh, [rep(day(400), "Cornice."), rep(day(500), "Cornice again.")],
  [rep(day(2), "Moat at the base, avalanche debris, loose rock everywhere.")],
  [rep(day(3), "Verglas on the slabs", ["Road: washout"]), rep(day(90), "verglas again")],
  [rep(day(1), "x", ["Rockfall observed", "Cornice fall / large cornices"])],
];
let promised = 0; const broken = [];
for (const acts of corpus) for (const h of climberFlaggedHazards(ROUTE, acts)) { promised++; if (!isReportsHazardRow(h)) broken.push(h.label); }
check(promised >= 5 && broken.length === 0, `${promised} flagged hazard(s) across ${corpus.length} cases, all of them HAZARDS rows` + (broken.length ? ` — NOT rows: ${broken.join(", ")}` : ""));

// ---- 4. buildConsensus ----
console.log("4. buildConsensus — the Overview card");
const two = buildConsensus([rep(day(20), "x", ["Loose rock"]), rep(day(1), "x", ["Loose blocks"])]);
check(two && two.hazards.length === 2, "every recent report that tagged a hazard is on the card");
check(buildConsensus([rep(day(400), "x", ["Loose rock"])]).hazards.length === 0, "a hazard tagged only by an old report is not a RECENT hazard");

// ---- 5. wiring ----
console.log("5. wiring");
const rd = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
const sm = readAppFile(path.join(ROOT, "src/components/SafetyMatrix.tsx"));
const cp = readAppFile(path.join(ROOT, "src/components/ConsensusPanel.tsx"));
const ov = readAppFile(path.join(ROOT, "src/components/RouteOverviewTab.tsx"));
const crow = readAppFile(path.join(ROOT, "src/components/CRow.tsx"));
const logs = fs.readFileSync(path.join(ROOT, "lib/db-logs.js"), "utf8");
const kw = fs.readFileSync(path.join(ROOT, "lib/routeKw.js"), "utf8");
const pin = fs.readFileSync(path.join(ROOT, "lib/pinnedTop.js"), "utf8");
check(/rkFlagged=useMemo\(\(\)=>climberFlaggedHazards\(route,condActivity\),/.test(rd), "the Overview banner counts with climberFlaggedHazards(route, condActivity) — no votes");
check(/const flaggedHaz=flaggedFrom\(kcon,withoutRoadTags\(_acts\)\);/.test(sm) && /routeKw\(Object\.assign\(\{\},route,\{activity:withoutRoadTags\(_acts\)\}\)\)/.test(sm),
  "the Safety line counts with flaggedFrom over its one scan of withoutRoadTags(reports) — the banner's own rule, no votes");
check(/hazRows=\(k\.hazards as [^;]*?\.filter\(isReportsHazardRow\)/.test(cp) && /withoutRoadTags<ConsensusReport>\(/.test(cp), "the HAZARDS list rows by isReportsHazardRow over withoutRoadTags(reports)");
check(/const fresh=!!h\.lastDate&&isRecent\(h\.lastDate\);/.test(cp), "the list's 'reported recently' mark is the report's date alone");
check(!/export function hazardCleared|hazardCleared\(/.test(kw + rd + sm + cp + ov) && !/Reported cleared/.test(ov), "nothing clears a hazard by votes: hazardCleared is gone, and the card prints no 'Reported cleared'");
/* ...and nothing that decides an announcement READS votes under any name (the check above only knew one name). */
const core = readAppFile(path.join(ROOT, "ClimbMatchCore.jsx"));
const bcAt = core.indexOf("function buildConsensus(");
const bcBody = bcAt < 0 ? "" : core.slice(bcAt, core.indexOf("\nfunction ", bcAt + 10) > 0 ? core.indexOf("\nfunction ", bcAt + 10) : bcAt + 20000);
const rkLine = (rd.match(/rkFlagged=useMemo\([^;]*;/) || [""])[0];
const smDecide = (sm.match(/const flaggedHaz=[^;]*;/) || [""])[0] + (sm.match(/const confHaz=[^;]*;/) || [""])[0];
check(bcAt >= 0 && !/hzVotes|voteFor|\.gone\b|\.still\b/.test(bcBody) && !/hzVotes|\.gone\b/.test(rkLine) && rkLine && smDecide && !/hzVotes|\.gone\b/.test(smDecide) && !/hzVotes/.test(sm),
  "no vote is read where an announcement is decided: buildConsensus, the banner's rkFlagged, Safety's flaggedHaz / confHaz");
/* The jump lands only if the list is fed the SAME reports the banner counts (condActivity, private ones included). */
const rrt = readAppFile(path.join(ROOT, "src/components/RouteReportsTab.tsx"));
check(/<ConsensusPanel route=\{route\} activity=\{condActivity\}/.test(rrt) && /<RouteSafetyTab activity=\{condActivity\}/.test(rd) && /climberFlaggedHazards\(route,condActivity\)/.test(rd),
  "the banner, the Safety line and the HAZARDS list all read condActivity, so a counted hazard always has a row");
check(/onVote\(routeId,item\.label,"gone"\)/.test(crow) && /"Gone now"\+\(v\.gone\?/.test(crow) && /<CRow\b[^>]*hzVotes=\{hzVotes\}/.test(cp),
  "the votes are still SHOWN: each HAZARDS row carries the Still there / Gone now tally");
check(/delete row\.created_at;/.test(logs) && !/created_at: new Date\(\)\.toISOString\(\)/.test(logs), "a report's filed time is the database's, never the phone's clock");
check(/id="climber-hazards"/.test(cp), "the HAZARDS list carries the landing id climber-hazards");
const ch = fs.readFileSync(path.join(ROOT, "lib/climberHazards.js"), "utf8");
const help = fs.existsSync(path.join(ROOT, "lib/Help.jsx")) ? fs.readFileSync(path.join(ROOT, "lib/Help.jsx"), "utf8") : "";
check(!/not in the route info/.test(ov + sm + help) && /hazards recently/.test(ov) && /" recently"/.test(sm), "the banner, the Safety line and Help say 'reported ... recently' and claim nothing about the route info");
check(/recentReportCount\(h\)/.test(ov) && /recentReporterCount\(rkFlagged\)/.test(ov) && /recentReporterCount\(flaggedHaz\)/.test(sm), "the banner and the Safety line count RECENT reports and the climbers who filed them");
/* any OTHER hazard count on Overview must be the banner's too (the non-alpine reports line that counted tags was removed from main on 2026-12-09) */
check(/const hz=rkFlagged\.map\(h=>h\.label\);/.test(ov) && [...ov.matchAll(/hzN=([^;]*);/g)].every((m) => m[1] === "rkFlagged.length") && !/"Hazards in the last "/.test(ov), "the Overview card's hazard edge is the banner's own list, and it does not repeat the banner's names");
check(/export function climberFlaggedHazards\(route, activity\) \{/.test(ch) && /export function isClimberFlagged\(h\) \{/.test(ch), "the announcing functions' signatures take no votes (a defaulted third parameter would not show in .length)");
check(/const extra=uncategorisedRecentHazards\(activityAll\)/.test(cp), "the HAZARDS list's uncategorised rows come from the same builder the announcement uses");
check(!/recent report"/.test(crow), "a row's 'said it was not present' count is not called 'recent' (it counts reports of any age)");
check(/const _wildlifeOnly=\(line: string\)=>ENV_HAZ_RE\.test\(line\)&&!_physical\(line\);/.test(sm) && /const envHaz=envRelevant\?_allHaz\.filter\(_wildlifeOnly\)/.test(sm) && /const _OBJECTIVE=\[/.test(sm), "a KNOWN HAZARDS line that names a physical hazard stays there, even if it also names wildlife");
check(/if \(!wasFolded\) \{ unhook\(\); ringIt\(el\); return; \}/.test(pin), "landOn takes its listeners off on every ending, an open section included");
const targets = [...(rd + ov).matchAll(/setTab\("([a-z]+)"\);landOn\("climber-hazards"/g)].map((m) => m[1]);
const uniq = [...new Set(targets)];
check(targets.length >= 2 && uniq.length === 1, `the banner and the Safety link both jump to one tab (${uniq.join(", ") || "none found"})`);
/* The tab branch in RouteDetail, up to the next one: every tab component it draws is a candidate (the Conditions tab
   draws RouteReportsTab INSIDE its own block since the tabs merged). */
const branchAt = rd.indexOf(`tab===${JSON.stringify(uniq[0] || "?")}?`);
const nextAt = branchAt < 0 ? -1 : rd.indexOf("{tab===", branchAt + 10);
const branch = branchAt < 0 ? "" : rd.slice(branchAt, nextAt < 0 ? undefined : nextAt);
const comps = [...new Set([...branch.matchAll(/<(Route[A-Za-z]+Tab)\b/g)].map((m) => m[1]))];
const mounting = comps.filter((c) => { const f = path.join(ROOT, `src/components/${c}.tsx`); return fs.existsSync(f) && /<ConsensusPanel\b/.test(readAppFile(f)); });
check(mounting.length > 0, `that tab draws ${mounting.join(", ") || "no tab component"}, which mounts ConsensusPanel, so #climber-hazards exists there`);

console.log("6. EMERGENCY & RESCUE reads the county out of a stored sentence (owner, 2026-12-24), so its dispatch line is found");
{
  const { countyPlace } = await import(fileHref(path.join(ROOT, "lib/rescueCounty.js")));
  for (const [text, want] of [
    ["Skagit County (summit on the Skagit/Chelan line)", "Skagit County, Washington"], ["Okanogan County, WA", "Okanogan County, Washington"],
    ["Jefferson County (summit); the Whiskey Bend trailhead itself is in Clallam County", "Jefferson County, Washington"],
    ["Chelan/Okanogan county line (Washington Pass straddles the two)", "Chelan and Okanogan counties, Washington"],
    ["Okanogan/Whatcom county line, WA (US side); approach is via British Columbia, Canada", "Okanogan and Whatcom counties, Washington"],
    ["Straddles the Chelan/Okanogan county line; both trailheads are in Okanogan", null], ["King and Queen County, VA", "King And Queen County, Virginia"], ["Carson City", "Carson City, Washington"],
  ]) { const p = countyPlace(text, "Washington"); const got = p ? `${p.county}, ${p.state}` : null; check(got === want, `"${text.slice(0, 48)}" reads ${want || "no county (the coordinate decides)"}${got === want ? "" : `, got ${got}`}`); }
}

console.log(`\n${cases} case(s), ${failures} failure(s).`);
if (failures) {
  console.error("check:climber-hazards FAILED — see docs/guards/route-page.md (check:climber-hazards).");
  process.exit(1);
}
console.log("check:climber-hazards — the hazard rule holds on every screen, and votes hide nothing.");
