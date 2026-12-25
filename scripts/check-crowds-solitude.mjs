#!/usr/bin/env node
// check:crowds-solitude — the log form's Crowds answer reaches CROWDS & SOLITUDE as it was meant.
//
//   1. Every answer the form offers (COND_ENUMS.crowds, read from the source) has a place on the
//      Solitude scale, quieter answers scoring higher: a renamed answer would silently stop counting.
//   2. Under SOLITUDE_MIN answers the stored rating stands; from it up, the answers' average does.
//   3. Weekdays count the day the climb happened, and nothing is drawn when no date is on file.
//   4. App hands the panel private reports too (0329) and keeps conditions-only reports out of the
//      climbs-per-weekday count.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { CROWD_SOLITUDE, SOLITUDE_MIN, SOLITUDE_WORDS, solitudeOf, climbsByWeekday } from "../lib/crowds.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) failures++; };
const eq = (got, want, m) => ok(JSON.stringify(got) === JSON.stringify(want), m + (JSON.stringify(got) === JSON.stringify(want) ? "" : " — got " + JSON.stringify(got)));
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

const m = /crowds:(\["Had it[^\]]*\])/.exec(read("ClimbMatchCore.jsx"));
const offered = m ? JSON.parse(m[1]) : [];
ok(offered.length >= 4, "the form's Crowds answers were read (" + offered.length + ")");
eq(offered, Object.keys(CROWD_SOLITUDE), "every answer the form offers has a Solitude score, and no other word has one");
ok(offered.every((a, i) => !i || CROWD_SOLITUDE[a] < CROWD_SOLITUDE[offered[i - 1]]), "a busier answer scores lower");
ok([1, 2, 3, 4, 5].every((n) => SOLITUDE_WORDS[n]), "every rating has words");

const [alone, few, , queue] = offered;
eq(solitudeOf([queue, queue], 5), { score: 5, n: 0 }, "two answers do not overrule the stored rating");
eq(solitudeOf(Array(SOLITUDE_MIN).fill(queue), 5), { score: 1, n: SOLITUDE_MIN }, "enough answers do");
eq(solitudeOf([alone, few, few], null), { score: 4, n: 3 }, "the answers are averaged");
eq(solitudeOf(["Crowded", null, undefined], null), null, "an unknown word or a blank says nothing");
eq([solitudeOf([], "3"), solitudeOf([], "n/a"), solitudeOf([], 9)], [{ score: 3, n: 0 }, null, { score: 5, n: 0 }], "a stored rating is read as 1-5 or not at all");

eq(climbsByWeekday(["2026-12-25", "2026-12-20", "", null, "sometime"]), [1, 0, 0, 0, 0, 1, 0], "a Friday and a Sunday land on their own days");
eq(climbsByWeekday([null, ""]), null, "no dates, nothing to draw");

const app = read("ClimbMatch.jsx");
const cut = (a) => { const i = app.indexOf(a); return i < 0 ? "" : app.slice(i, app.indexOf("logs", app.indexOf("},[", i))); };
const days = cut("const selDayCounts="), crowds = cut("const selCrowds=");
ok(/selPrivQ\.data/.test(days) && /selPrivQ\.data/.test(crowds), "App counts private reports in both");
ok((days.match(/!isScoutRow\(/g) || []).length === 2, "App leaves conditions-only reports out of the weekday count, shared or on this phone");
ok(/solitudeOf\(reported\?\.answers/.test(read("src/components/CrowdsPanel.tsx")), "the panel rates solitude through solitudeOf");

console.log(failures ? `\ncheck:crowds-solitude FAILED — ${failures} finding(s).` : "\ncheck:crowds-solitude passed.");
process.exit(failures ? 1 : 0);
