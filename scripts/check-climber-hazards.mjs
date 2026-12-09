import { fileHref } from "./lib/file-href.mjs";
import { NPX, NPX_PRE } from "./lib/npx.mjs";
// check:climber-hazards — HAZARDS CLIMBERS REPORTED: one rule, every screen agreeing, votes that answer only
// the reports filed before them.
//
// A hazard a climber mentions in a trip report, that the route's own hazard list does not state, is announced
// in three places: the Overview banner, the Safety tab's one line, and the Conditions tab's HAZARDS list (where
// it is listed and voted Still there / Gone now). The rule lives in lib/climberHazards.js and lib/routeKw.js.
// It shipped with three bugs in one week, each found by a code review rather than by anything that runs:
//   1. Safety and the banner scanned the reports with their road tags ON, the list scanned them OFF, so a count
//      could name a hazard the list did not have and the jump landed on nothing (#4170 review).
//   2. Undated reports read as "may have changed" (#4170 review).
//   3. Two "Gone now" votes from a year ago silenced a rockfall report filed last week, FOR GOOD: the tallies
//      counted every vote ever cast (#4204 review, fixed in #4275).
// Each is a rule nobody re-derives by reading a screen, so this runs the REAL functions on the cases that broke.
//
// Static: bundles the real modules with esbuild and executes them. No browser, no database.
//   1. hazardCleared: only votes cast after the newest report count; two needed; filed time; local day.
//   2. climberFlaggedHazards / isClimberFlagged: official (hazards, objective hazards — not watch-out prose) out, votes, road tags.
//   3. THE PROMISE: every flagged hazard is a row of the HAZARDS list (isReportsHazardRow), on every case.
//   4. buildConsensus: one verdict per tag, never both a current hazard and reported cleared.
//   5. WIRING: each reader calls the shared rule, and the jump lands on a tab that mounts the list.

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
  clean();
  process.exit(1);
};

fs.writeFileSync(entry, [
  /* RELATIVE to the entry, which sits in the repo root: esbuild does not resolve file:// URLs */
  `export * from "./lib/climberHazards.js";`,
  `export { hazardCleared, voteAnswersReport, hazardCategory, HAZARD_CLEAR_MIN_VOTES } from "./lib/routeKw.js";`,
  `export { buildConsensus } from "./ClimbMatchCore.jsx";`,
].join("\n"));
try {
  execFileSync(NPX, [...NPX_PRE, "esbuild", entry,
    "--bundle", "--format=esm", "--platform=node", "--jsx=automatic",
    "--define:import.meta.env={}",
    "--external:react", "--external:react-dom", "--external:@tanstack/react-query",
    "--log-level=error", "--outfile=" + out], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
} catch { dead("esbuild could not bundle lib/climberHazards.js + ClimbMatchCore.jsx"); }

const mod = await import(fileHref(out) + "?t=" + Date.now());
for (const name of ["climberFlaggedHazards", "isClimberFlagged", "isReportsHazardRow", "withoutRoadTags", "hazardVoteFor", "newestReportOf", "hazardCleared", "voteAnswersReport", "buildConsensus"]) {
  if (typeof mod[name] !== "function") dead(`${name} is not exported any more — ANCHOR LOST`);
}
const { climberFlaggedHazards, isReportsHazardRow, withoutRoadTags, hazardVoteFor, hazardCleared, voteAnswersReport, hazardCategory, buildConsensus, HAZARD_CLEAR_MIN_VOTES } = mod;
if (HAZARD_CLEAR_MIN_VOTES !== 2) dead(`HAZARD_CLEAR_MIN_VOTES is ${HAZARD_CLEAR_MIN_VOTES}, not 2 — re-derive the vote cases before changing it`);

const DAY = 864e5;
const localDay = (t) => { const d = new Date(t); const p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
/* a climb date is the climber's LOCAL calendar day: built from the UTC date, "today" was yesterday east of UTC
   between local and UTC midnight, and a same-day case failed the build there (code review of #4295) */
const day = (n) => localDay(Date.now() - n * DAY);
const at = (n) => new Date(Date.now() - n * DAY).toISOString();
const ROUTE = { id: "r1", hazards: ["Rockfall on the approach gully"] }; // Rockfall is OFFICIAL on this route
const rep = (date, text, condTags = [], filedAt = null) => ({ user: "A climber", date, text, condTags, _postedAt: filedAt });
const labels = (acts, votes, route = ROUTE) => climberFlaggedHazards(route, acts, votes).map((h) => h.label).sort().join(",") || "(none)";
// A vote tally as useRouteHazardVotes builds it: the counts AND every vote with when it was cast.
const tally = (...vs) => ({ gone: vs.filter((v) => v[0] === "gone").length, still: vs.filter((v) => v[0] === "still").length, mine: null, votes: vs.map(([vote, when]) => ({ vote, at: when })) });
const V = (t) => ({ "r1|Cornice": t });

// ---- 1. the vote rule ----
console.log("1. hazardCleared — which votes clear a hazard?");
check(hazardCleared(null, day(4)) === false, "no votes: not cleared");
check(hazardCleared(tally(["gone", at(1)]), day(4)) === false, "ONE Gone vote after the report: not cleared (needs corroboration)");
check(hazardCleared(tally(["gone", at(1)], ["gone", at(2)]), day(4)) === true, "two Gone votes after the report: cleared");
check(hazardCleared(tally(["gone", at(1)], ["gone", at(2)], ["still", at(1)], ["still", at(2)]), day(4)) === false, "a 2-2 tie after the report: not cleared");
check(hazardCleared(tally(["gone", at(400)], ["gone", at(401)]), day(4)) === false, "votes a year old, report last week: NOT cleared (the #4204 bug)");
check(hazardCleared(tally(["gone", at(400)], ["gone", at(401)], ["gone", at(1)]), day(4)) === false,
  "two OLD Gone votes + ONE new one after a fresh report: NOT cleared (one voice cannot re-silence it — #4275 review)");
check(hazardCleared(tally(["gone", at(400)], ["gone", at(401)], ["still", at(1)]), day(4)) === false, "a Still-there tap does not hide a fresh report (#4275 audit)");
check(hazardCleared({ gone: 3, still: 0 }, day(4)) === false, "bare tallies with no vote times, against a dated report: NOT cleared (nothing says they answered it)");
check(hazardCleared({ gone: 2, still: 0 }) === true, "no report date at all: the plain tallies decide");
// Filed time beats climb date, and compares instants, so no time zone moves it.
const filed = at(3);
check(hazardCleared(tally(["gone", new Date(Date.parse(filed) - 60e3).toISOString()], ["gone", new Date(Date.parse(filed) - 120e3).toISOString()]), { date: day(5), postedAt: filed }) === false,
  "votes a minute BEFORE the report was filed: not cleared, whatever the climb date");
check(hazardCleared(tally(["gone", new Date(Date.parse(filed) + 60e3).toISOString()], ["gone", new Date(Date.parse(filed) + 120e3).toISOString()]), { date: day(5), postedAt: filed }) === true,
  "votes a minute AFTER the report was filed: cleared");
// A date-only report is read against the vote's LOCAL day, not its UTC one.
const evening = new Date(); evening.setHours(23, 30, 0, 0); evening.setDate(evening.getDate() - 2);
check(voteAnswersReport(evening.toISOString(), localDay(evening.getTime() + DAY)) === false, "a vote late in the evening does not answer a report dated the NEXT local day (#4275 time-zone bug)");
check(voteAnswersReport(evening.toISOString(), localDay(evening.getTime())) === false, "a vote does NOT answer a date-only report from its own local day: it may predate the filing (your own report has no filed time on your screen — #4295 review)");
check(voteAnswersReport(evening.toISOString(), localDay(evening.getTime() - DAY)) === true, "a vote answers a date-only report from an earlier day");

// ---- 2. which hazards are flagged ----
console.log("2. climberFlaggedHazards — what the banner and the Safety line count");
const fresh = [rep(day(4), "A cornice hangs over the gully."), rep(day(200), "Cornice over the gully again.")];
check(labels(fresh) === "Cornice", "a recent cornice report is flagged");
check(labels([rep(day(400), "Saw a cornice.")]) === "(none)", "ONE report, over a year old: not flagged");
check(labels([rep(day(400), "Cornice."), rep(day(500), "Cornice again.")]) === "Cornice", "TWO reports, however old: flagged");
check(labels([rep(day(4), "Rockfall all morning.")]) === "(none)", "a hazard in the route's hazards list (official) is never flagged");
check(labels([rep(day(4), "A cornice hangs over the gully.")], null, { id: "r1", hazards: [], objHaz: ["Cornice on the summit ridge"] }) === "(none)",
  "...nor one the route lists as an OBJECTIVE hazard (#4275 audit: Safety printed it and called it 'not in the route info')");
check(labels([rep(day(2), "Avalanche debris and wind slab cracking below the col.")], null, { id: "r1", hazards: [], watchOut: "Avalanche danger is usually low by July" }) === "Avalanche",
  "a WATCH-OUT sentence naming a hazard does not hide a fresh report of it (#4295 review: 'danger is usually low' hid avalanche debris)");
check(labels([rep(day(4), "A cornice hangs over the gully.")], null, { id: "r1", hazards: [], objHaz: ["No cornice danger after June"] }) === "Cornice",
  "an objective hazard that NEGATES it does not count as stating it");
// The newest report's date and filed time come from ONE report.
check(labels([rep(day(30), "A cornice over the gully.", [], at(30)), rep(day(0), "Cornice still hanging today.")], V(tally(["gone", at(10)], ["gone", at(11)]))) === "Cornice",
  "newest report today with no filed time, votes 10 days ago: still flagged (#4295 review: paired with an OLDER report's filed time it read cleared)");
check(labels([rep(day(0), "Cornice hanging over the gully, filed just now.")], V(tally(["gone", new Date(Date.now() - 60e3).toISOString()], ["gone", new Date(Date.now() - 120e3).toISOString()]))) === "Cornice",
  "your own report from today (no filed time on your screen), votes earlier today: still flagged (#4295 review)");
check(labels([rep(day(4), "No cornice this year.")]) === "(none)", "a NEGATED mention is not a report of the hazard");
check(labels(fresh, V(tally(["gone", at(400)], ["gone", at(401)]))) === "Cornice", "old Gone votes do not silence last week's report");
check(labels(fresh, V(tally(["gone", at(1)], ["gone", at(2)]))) === "(none)", "two Gone votes cast after the reports clear it");
check(labels(fresh, V(tally(["gone", at(1)], ["gone", at(2)], ["still", at(1)], ["still", at(2)]))) === "Cornice", "a tie keeps it flagged");
check(labels(fresh, { "other|Cornice": tally(["gone", at(1)], ["gone", at(2)]) }) === "Cornice", "votes on ANOTHER route change nothing");
check(labels([]) === "(none)" && labels(null) === "(none)", "no reports, or no list at all: nothing flagged, no crash");
const stripped = withoutRoadTags([{ date: day(1), condTags: ["Road: washout", "Cornice"] }, { date: day(1), condTags: ["Cornice"] }]);
check(stripped[0].condTags.join() === "Cornice" && stripped[1].condTags.join() === "Cornice", "withoutRoadTags takes road tags off and leaves the rest");
// One lookup: category first, then an older raw-label row.
const both = { "r1|Rockfall": { gone: 2 }, "r1|Rockfall observed": { gone: 9 } };
check(hazardVoteFor(both, "r1", "Rockfall observed").gone === 2 && hazardVoteFor({ "r1|Rockfall observed": { gone: 9 } }, "r1", "Rockfall observed").gone === 9,
  "hazardVoteFor reads the CATEGORY first, then a legacy raw-label row (#4275 audit: two lookups disagreed)");

// ---- 3. the promise: every flagged hazard is a HAZARDS row ----
console.log("3. every hazard the banner and Safety count is a row of the Conditions tab's HAZARDS list");
const corpus = [
  [fresh, null], [fresh, V(tally(["gone", at(400)], ["gone", at(401)]))], [fresh, V(tally(["gone", at(1)], ["still", at(1)]))],
  [[rep(day(400), "Cornice."), rep(day(500), "Cornice again.")], null],
  [[rep(day(2), "Moat at the base, avalanche debris, loose rock everywhere.")], null],
  [[rep(day(3), "Verglas on the slabs", ["Road: washout"]), rep(day(90), "verglas again")], null],
];
let promised = 0, broken = [];
for (const [acts, votes] of corpus) {
  for (const h of climberFlaggedHazards(ROUTE, acts, votes)) {
    promised++;
    if (!isReportsHazardRow(h)) broken.push(h.label);
  }
}
check(promised >= 5 && broken.length === 0, `${promised} flagged hazard(s) across ${corpus.length} cases, all of them HAZARDS rows` + (broken.length ? ` — NOT rows: ${broken.join(", ")}` : ""));

// ---- 4. buildConsensus agrees about votes ----
console.log("4. buildConsensus — one verdict per tag, from its newest report");
const tagged = [rep(day(10), "x", ["Cornice"]), rep(day(12), "x", ["Cornice"])];
const after = buildConsensus(tagged, () => tally(["gone", at(1)], ["gone", at(2)]));
check(after && after.hazards.length === 0 && (after.clearedTags || []).includes("Cornice"), "two votes after both reports: cleared in the summary");
const before = buildConsensus(tagged, () => tally(["gone", at(400)], ["gone", at(401)]));
check(before && before.hazards.length > 0 && !(before.clearedTags || []).includes("Cornice"), "votes from a year before the reports: still a recent hazard");
const straddle = buildConsensus([rep(day(1), "x", ["Cornice"]), rep(day(20), "x", ["Cornice"])], () => tally(["gone", at(10)], ["gone", at(11)]));
const inHaz = straddle.hazards.some((r) => (r.tags || []).includes("Cornice")), inCleared = (straddle.clearedTags || []).includes("Cornice");
check(inHaz && !inCleared, "votes BETWEEN an old and a new report: a current hazard, and NOT also 'reported cleared' (#4275: the card printed both)");
const byCat = (cat, t) => (tag) => (hazardCategory(tag) === cat ? t : null);
const twoTags = buildConsensus([rep(day(20), "x", ["Loose rock"]), rep(day(1), "x", ["Loose blocks"])], byCat("Loose rock", tally(["gone", at(10)], ["gone", at(11)])));
check(!(twoTags.clearedTags || []).length && twoTags.hazards.length > 0, "two tags of ONE category share its newest report: neither reads cleared while the other is current (#4295 review)");
const textOnly = buildConsensus([rep(day(20), "x", ["Cornice fall / large cornices"]), rep(day(1), "A huge cornice over the gully today.")], byCat("Cornice", tally(["gone", at(10)], ["gone", at(11)])));
check(!(textOnly.clearedTags || []).includes("Cornice fall / large cornices"), "a newer report naming the hazard only in its TEXT keeps the card from calling it cleared, as it keeps the banner (#4295 review)");

// ---- 5. wiring: every reader calls the shared rule; the jump lands on a tab that mounts the list ----
console.log("5. wiring");
const rd = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
const sm = readAppFile(path.join(ROOT, "src/components/SafetyMatrix.tsx"));
const cp = readAppFile(path.join(ROOT, "src/components/ConsensusPanel.tsx"));
const ov = readAppFile(path.join(ROOT, "src/components/RouteOverviewTab.tsx"));
const core = readAppFile(path.join(ROOT, "ClimbMatchCore.jsx"));
const app = readAppFile(path.join(ROOT, "ClimbMatch.jsx"));
const logs = fs.readFileSync(path.join(ROOT, "lib/db-logs.js"), "utf8");
const trr = fs.readFileSync(path.join(ROOT, "lib/tripReportRow.js"), "utf8");
check(/rkFlagged=useMemo\(\(\)=>climberFlaggedHazards\(route,condActivity,hzVotes\)/.test(rd), "the Overview banner counts with climberFlaggedHazards(route, condActivity, hzVotes)");
check(/flaggedHaz=kcon\.hazards\.filter\(h=>isClimberFlagged\(h,\{routeId:route\.id,votes:hzVotes\}\)\)/.test(sm) && /routeKw\(Object\.assign\(\{\},route,\{activity:withoutRoadTags\(_acts\)\}\)\)/.test(sm),
  "the Safety line counts with isClimberFlagged over withoutRoadTags(reports)");
check(/hazRows=\(k\.hazards as [^;]*?\.filter\(isReportsHazardRow\)/.test(cp) && /withoutRoadTags<ConsensusReport>\(/.test(cp), "the HAZARDS list rows by isReportsHazardRow over withoutRoadTags(reports)");
check(/hazardCleared\(voteFor\(h\.label\),\{date:h\.lastDate,postedAt:/.test(cp) && /return hazardVoteFor\(hzVotes,route\.id,label\)/.test(cp), "the list's 'reported recently' mark uses the shared lookup and the newest report's date and filed time");
check(/return hazardVoteFor\(hzVotes,route\.id,label\)/.test(rd), "the Overview card's vote lookup is the shared hazardVoteFor");
check(/hazardCleared\(voteFor\(t\),_kwNewest\[c\]\|\|_tagNewest\[t\]\)/.test(core) && /routeKw\(\{hazards:\[\],activity:activity\}\)/.test(core), "buildConsensus takes each category's newest report from routeKw, the banner's own scan");
check(/!hazardCleared\(hazardVoteFor\(hzVotes,route\.id,h\.label\),newestReportOf\(h\)\)/.test(sm), "Safety's '✓ confirmed' chip is withheld while current votes say gone (#4275 audit)");
check(/out\[k\]\.votes\.push\(\{ vote: r\.vote, at: r\.updated_at/.test(logs) && /select\("hazard_label, user_id, vote, updated_at"\)/.test(logs), "useRouteHazardVotes keeps every vote with when it was cast");
check(/_next=\{\.\.\.cur,still:st,gone:gn,mine,votes:_vs\}/.test(app) && /_vs\.push\(\{vote:mine,at:null,me:true\}\)/.test(app), "the optimistic vote keeps every vote's time, and its own waits for the server's (#4275 audit, #4295 review: phone clock skew)");
check(/_postedAt:r\.created_at/.test(trr), "a trip report carries when it was filed (_postedAt)");
check(/delete row\.created_at;/.test(logs) && !/created_at: new Date\(\)\.toISOString\(\)/.test(logs), "a report's filed time is the DATABASE's, never the phone's clock (#4295 review: a slow clock made a new report look older than the votes)");
const crow = readAppFile(path.join(ROOT, "src/components/CRow.tsx"));
check(/staleMine=!!\(v\.mine&&_myV&&_myV\.at&&!voteAnswersReport\(/.test(crow) && /onVote\(routeId,item\.label,"gone",staleMine\)/.test(crow) && /if\(mine===val&&!recast\)/.test(app),
  "a vote cast before the newest report is not drawn as current, and tapping it casts it again (#4295 review)");
const pin = fs.readFileSync(path.join(ROOT, "lib/pinnedTop.js"), "utf8");
check(/if \(!wasFolded\) \{ unhook\(\); ringIt\(el\); return; \}/.test(pin), "landOn takes its listeners off on every ending, an open section included");
check(/id="climber-hazards"/.test(cp), "the HAZARDS list carries the landing id climber-hazards");
// Where the jump goes: both links switch to the same tab, and that tab mounts ConsensusPanel.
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

clean();
console.log(`\n${cases} case(s), ${failures} failure(s).`);
if (failures) {
  console.error("check:climber-hazards FAILED — see docs/guards/route-page.md (check:climber-hazards).");
  process.exit(1);
}
console.log("check:climber-hazards — the hazard rule holds on every screen.");
