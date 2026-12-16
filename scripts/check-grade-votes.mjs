#!/usr/bin/env node
// check:grade-votes — CLIMBERS' GRADE (theCrag audit item 2, owner-approved 2026-12-02; 0661) says
// only what the votes support, and every vote a climber picks reaches the count.
//
//   1. The summary (lib/gradeVotes.js): grades in the LADDER's order, not the order the database
//      handed them back; the middle vote is the lower of two at an even count; nothing is stated
//      under GRADE_VOTE_MIN votes; a grade the ladder does not hold is left out of the count
//      rather than placed somewhere on it; the heading's count is the sum of the bars.
//   2. Every discipline that takes a vote has a ladder in ClimbMatchCore.jsx's ADDR_GRADES (or the
//      YDS fallback, top rope), read from the source, and every rung fits 0661's 16-character CHECK.
//   3. The round trip, read from the source: the log form saves gradeVote, App writes grade_vote
//      and hydrates it back, the own-logs read selects it, the missing-column fallback knows it,
//      and the NEWEST migration that defines route_stats still returns grade_votes, one vote a
//      climber (distinct on user_id).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GRADE_VOTE_MIN, GRADE_VOTE_DISCS, gradeVoteScale, cleanGradeVote, gradeVoteSummary } from "../lib/gradeVotes.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const ok = (m) => console.log("  ok    " + m);
const eq = (got, want, what) => (JSON.stringify(got) === JSON.stringify(want) ? ok(what) : fail(what + " — got " + JSON.stringify(got) + ", want " + JSON.stringify(want)));
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// 2 first: the ladders, from the app's own source.
const core = read("ClimbMatchCore.jsx");
const arr = (name) => { const m = new RegExp("const " + name + "=(\\[[^\\]]*\\]);").exec(core); return m ? JSON.parse(m[1]) : null; };
const YDS = arr("ADDR_YDS"), VS = arr("ADDR_VS"), WIS = arr("ADDR_WIS"), MS = arr("ADDR_MS"), AIDS = arr("ADDR_AIDS");
const alpM = /const ADDR_ALPINE=(\[[^\]]*\])\.concat\(ADDR_YDS\);/.exec(core);
const mapM = /const ADDR_GRADES=\{([^}]*)\};/.exec(core);
if (!YDS || !VS || !WIS || !MS || !AIDS || !alpM || !mapM) { fail("could not read the ladders (ADDR_YDS/VS/WIS/MS/AIDS/ALPINE/GRADES) from ClimbMatchCore.jsx — the check would be vacuous"); }
else {
  const named = { ADDR_YDS: YDS, ADDR_VS: VS, ADDR_WIS: WIS, ADDR_MS: MS, ADDR_AIDS: AIDS, ADDR_ALPINE: JSON.parse(alpM[1]).concat(YDS) };
  const GRADES = {};
  for (const pair of mapM[1].split(",")) { const [k, v] = pair.split(":").map((x) => x.trim()); if (named[v]) GRADES[k] = named[v]; }
  const missing = GRADE_VOTE_DISCS.filter((d) => !gradeVoteScale(d, GRADES, YDS));
  missing.length ? fail("disciplines that take a vote but have no ladder: " + missing.join(", ")) : ok("every voting discipline has a ladder (" + GRADE_VOTE_DISCS.length + ")");
  eq([gradeVoteScale("mountaineering", GRADES, YDS), gradeVoteScale("hiking", GRADES, YDS)], [null, null], "class-graded disciplines take no vote");
  const long = Object.values(GRADES).flat().filter((g) => g.length > 16);
  long.length ? fail("rungs longer than 0661's 16-character CHECK: " + long.join(", ")) : ok("every rung fits the database CHECK");
  eq(gradeVoteScale("bouldering", GRADES, YDS) === VS && gradeVoteScale("toprope", GRADES, YDS) === YDS, true, "bouldering votes on V, top rope on YDS");
}

// 1. The summary.
const L = ["5.9", "5.10a", "5.10b", "5.10c", "5.10d", "5.11a"];
eq(gradeVoteSummary({ "5.10c": 1, "5.9": 2, "5.10a": 1 }, L).rows, [["5.9", 2], ["5.10a", 1], ["5.10c", 1]], "grades in the ladder's order, not the database's");
eq(gradeVoteSummary({ "5.10a": 2, "5.10b": 2 }, L).middle, null, "4 votes: no middle stated");
eq(gradeVoteSummary({ "5.10a": 3, "5.10b": 2 }, L).middle, "5.10a", "5 votes: the third vote by the ladder");
eq(gradeVoteSummary({ "5.10a": 3, "5.10c": 3 }, L).middle, "5.10a", "an even count states the LOWER middle vote");
eq(gradeVoteSummary({ "5.10b": 5, "V4": 9 }, L), { rows: [["5.10b", 5]], n: 5, other: 9, middle: "5.10b" }, "a grade off the ladder is left out of the count, not placed");
const s = gradeVoteSummary({ "5.9": 1, "5.10a": 4, "5.11a": 2 }, L);
eq(s.n, s.rows.reduce((a, r) => a + r[1], 0), "the heading's count is the sum of the bars");
eq([gradeVoteSummary(null, L).n, gradeVoteSummary({ "5.9": 0, "5.10a": -2 }, L).n], [0, 0], "no votes and nonsense counts state nothing");
eq([cleanGradeVote(" 5.10a ", L), cleanGradeVote("5.10", L), cleanGradeVote("", L), cleanGradeVote("5.10a", null)], ["5.10a", null, null, null], "only a rung of the route's own ladder is kept");
eq(GRADE_VOTE_MIN, 5, "the floor is the 5 votes the owner approved");

// 3. The round trip.
const wire = [
  ["lib/LogAscent.jsx", /gradeVote:scout\?null:cleanGradeVote\(gradeVote,_voteScale\)/, "the log form saves gradeVote"],
  ["ClimbMatch.jsx", /grade_vote:\(typeof e\.gradeVote==="string"/, "App writes grade_vote"],
  ["ClimbMatch.jsx", /gradeVote:row\.grade_vote/, "App hydrates grade_vote back"],
  ["lib/db-logs.js", /useMyLogs[\s\S]{0,600}grade_vote/, "the own-logs read selects grade_vote"],
  ["lib/db-logs.js", /LOG_COLS_0121 = \[[^\]]*"grade_vote"/, "the missing-column fallback knows grade_vote"],
  ["lib/RouteStats.jsx", /gradeVoteSummary\(s\.grade_votes/, "Route stats reads grade_votes"],
];
for (const [f, re, what] of wire) re.test(read(f)) ? ok(what) : fail(what + " — not found in " + f);
const migs = fs.readdirSync(path.join(ROOT, "supabase/migrations")).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
const defs = migs.filter((f) => /create or replace function public\.route_stats/.test(read("supabase/migrations/" + f)));
const last = defs[defs.length - 1];
if (!last) fail("no migration defines route_stats");
else {
  const sql = read("supabase/migrations/" + last);
  /'grade_votes'/.test(sql) && /distinct on \(user_id\) grade_vote/.test(sql) ? ok("the newest route_stats (" + last + ") returns grade_votes, one vote a climber") : fail("the newest route_stats (" + last + ") lost grade_votes or its one-vote-a-climber rule");
}

console.log(failures ? `\ncheck:grade-votes FAILED — ${failures} finding(s).` : "\ncheck:grade-votes passed.");
process.exit(failures ? 1 : 0);
