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
//   2. climberFlaggedHazards / isClimberFlagged: official (hazards, objective hazards — not watch-out prose) out,
//      two reports or one recent, negation, road tags.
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
  `export { buildConsensus } from "./ClimbMatchCore.jsx";`,
  `export { statesHazard } from "./lib/routeKw.js";`,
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
const { climberFlaggedHazards, isClimberFlagged, isReportsHazardRow, withoutRoadTags, buildConsensus, statesHazard } = mod;
if (typeof statesHazard !== "function") dead("lib/routeKw.js does not export statesHazard — ANCHOR LOST");

const DAY = 864e5;
const localDay = (t) => { const d = new Date(t); const p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
/* a climb date is the climber's LOCAL calendar day */
const day = (n) => localDay(Date.now() - n * DAY);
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

// ---- 2. which hazards are flagged ----
console.log("2. climberFlaggedHazards — what the banner and the Safety line count");
check(labels(fresh) === "Cornice", "a recent cornice report is flagged");
check(labels([rep(day(400), "Saw a cornice.")]) === "(none)", "ONE report, over a year old: not flagged");
check(labels([rep(day(400), "Cornice."), rep(day(500), "Cornice again.")]) === "Cornice", "TWO reports, however old: flagged");
check(labels([rep(day(4), "Rockfall all morning.")]) === "(none)", "a hazard in the route's hazards list (official) is never flagged");
check(labels([rep(day(4), "A cornice hangs over the gully.")], { id: "r1", hazards: [], objHaz: ["Cornice on the summit ridge"] }) === "(none)",
  "...nor one the route lists as an OBJECTIVE hazard (Safety printed it and called it 'not in the route info')");
check(labels([rep(day(4), "A cornice hangs over the gully.")], { id: "r1", hazards: [], objHaz: "Cornice on the summit ridge" }) === "(none)",
  "...an objective hazard stored as one string, too");
check(labels([rep(day(4), "A cornice hangs over the gully.")], { id: "r1", hazards: [], objHaz: ["No cornice danger after June"] }) === "Cornice",
  "an objective hazard that NEGATES it does not count as stating it");
check(labels([rep(day(2), "Avalanche debris and wind slab cracking below the col.")], { id: "r1", hazards: [], objHaz: ["Avalanche danger is usually low by July"] }) === "Avalanche",
  "an objective hazard that PLAYS IT DOWN ('usually low') does not hide a fresh report of it (#4295 review)");
check(labels([rep(day(4), "A huge cornice over the gully.")], { id: "r1", hazards: ["No cornices after July"] }) === "Cornice",
  "...nor does a HAZARDS entry saying it is absent ('No cornices after July' — #4295 review)");
check(labels([rep(day(2), "Avalanche debris and wind slab cracking below the col.")], { id: "r1", hazards: [], watchOut: "Avalanche danger is usually low by July" }) === "Avalanche",
  "a WATCH-OUT sentence naming a hazard does not hide a fresh report of it ('danger is usually low' hid avalanche debris)");
check(labels([rep(day(4), "No cornice this year.")]) === "(none)", "a NEGATED mention is not a report of the hazard");
/* Entries that STATE the hazard although a softening word sits ELSEWHERE in them: the first version vetoed the whole
   entry on any such word, and Safety printed the entry with "a hazard not in the route info" under it (audit of #4295,
   each measured). Decided per occurrence of the hazard word, by its own clause. */
const RF = [rep(day(2), "Rockfall all morning below the face."), rep(day(9), "More rockfall.")];
for (const entry of ["Rockfall in the lower gully", "Rockfall, especially in the lower couloir", "Rockfall from parties above, usually in the afternoon", "Rockfall - do not linger below the face"]) {
  check(labels(RF, { id: "r1", hazards: [entry] }) === "(none)", `the route's "${entry}" STATES rockfall, so a rockfall report is not 'not in the route info'`);
}
check(labels([rep(day(2), "Loose rock everywhere on the ledges.")], { id: "r1", hazards: ["Loose rock; no bail options above P3"] }) === "(none)", "'Loose rock; no bail options' states loose rock (the 'no' is another clause)");
check(labels([rep(day(2), "Crevasse fell in to the knee.")], { id: "r1", hazards: [], objHaz: ["Crevasses are not always visible"] }) === "(none)", "'Crevasses are not always visible' states crevasses");
check(labels([rep(day(2), "Avalanche debris below the col.")], { id: "r1", hazards: ["Avalanche terrain; low-angle slopes above can still slide"] }) === "(none)", "'low-angle' is not 'low': the entry states avalanche");
/* ...and the other side (review of #4344): an entry that PLAYS IT DOWN anywhere in the occurrence's clause — before
   the word as well as after — does NOT state it, so a fresh report of that hazard SHOWS. Looking only after the word
   let "Low avalanche danger" count as stating avalanche and hid the report. */
const PLAYED_DOWN = [["Low avalanche danger after July", "Avalanche"], ["Minimal rockfall", "Rockfall"], ["Rare rockfall", "Rockfall"], ["Little rockfall", "Rockfall"],
  ["Avalanches seldom occur after June", "Avalanche"], ["Cornices usually gone by July", "Cornice"], ["Rockfall is not common", "Rockfall"], ["Rockfall: low", "Rockfall"],
  ["Avalanche risk minor", "Avalanche"], ["Avalanche danger is usually low by July", "Avalanche"], ["No cornices after July", "Cornice"]];
for (const [entry, label] of PLAYED_DOWN) check(statesHazard(entry, label) === false, `"${entry}" does NOT state ${label} (a report of it shows, and it is never "✓ confirmed")`);
const STATED = [["Rockfall in the lower gully", "Rockfall"], ["Loose rock; no bail options above P3", "Loose rock"], ["Rockfall from parties above, usually in the afternoon", "Rockfall"],
  ["Rockfall - do not linger below the face", "Rockfall"], ["Crevasses are not always visible", "Crevasse"], ["Cornice on the summit ridge", "Cornice"]];
for (const [entry, label] of STATED) check(statesHazard(entry, label) === true, `"${entry}" DOES state ${label}`);
check(labels([]) === "(none)" && labels(null) === "(none)", "no reports, or no list at all: nothing flagged, no crash");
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
check(/flaggedHaz=kcon\.hazards\.filter\(isClimberFlagged\)/.test(sm) && /routeKw\(Object\.assign\(\{\},route,\{activity:withoutRoadTags\(_acts\)\}\)\)/.test(sm),
  "the Safety line counts with isClimberFlagged over withoutRoadTags(reports) — no votes");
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

console.log(`\n${cases} case(s), ${failures} failure(s).`);
if (failures) {
  console.error("check:climber-hazards FAILED — see docs/guards/route-page.md (check:climber-hazards).");
  process.exit(1);
}
console.log("check:climber-hazards — the hazard rule holds on every screen, and votes hide nothing.");
