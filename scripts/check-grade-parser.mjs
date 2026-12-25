// One grade parser, not five.
//
// `routes.grade_num` is the sortable grade: both finder RPCs rank and filter on it, and a
// wrong value is invisible — the route simply sits in the wrong place in a list nobody
// cross-checks. The arithmetic that produces it existed FOUR times (load-state.mjs,
// load-wa-rock-safe.mjs, import-alpine.mjs, oneoff/import-class2-3-routes.mjs) and had
// already drifted into THREE distinct behaviours: three agreed, the oneoff returned 5.1 for
// "5.10" where the catalog convention is 10, and not one of them handled a bare ordinal
// ("4th", "Easy 5th") that the live column nonetheless had right.
//
// They now all import `gradeNumFrom` from lib/grade.js. This guard exists because that is a
// convention, and a convention is exactly what [[semantic-invariants-need-a-script]] says
// will rot: re-inlining the function is valid JS that no other gate can see, and the next
// person to add an importer will copy whatever is nearest.
//
// Static, no DB, no browser — so it sits in `npm run build`.
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { readAppFile } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_OF_TRUTH = "lib/grade.js";

// Walk rather than name files, so a NEW importer is covered without editing this guard.
const SKIP = new Set(["node_modules", "dist", ".git", ".claude", "catalog", "supabase"]);
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") && e.name !== ".github") continue;
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(mjs|js|jsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = walk(ROOT);
// Fail closed: an empty walk makes "no second parser" the trivially true answer, which is
// the vacuous pass this repo keeps catching (see guard-sources.mjs).
if (files.length < 20) {
  console.error(`check:grade-parser: only ${files.length} source files found — the walk is broken, refusing to report a clean result`);
  process.exit(1);
}

const truth = path.join(ROOT, SOURCE_OF_TRUTH);
if (!fs.existsSync(truth)) {
  console.error(`check:grade-parser: ${SOURCE_OF_TRUTH} does not exist — the single source is gone`);
  process.exit(1);
}
if (!/export function gradeNumFrom\s*\(/.test(fs.readFileSync(truth, "utf8"))) {
  console.error(`check:grade-parser: ${SOURCE_OF_TRUTH} no longer exports gradeNumFrom — every importer is broken`);
  process.exit(1);
}

/* What a second implementation looks like. Deliberately NOT "the word gradeNum appears":
   every importer mentions it, and the verification scripts name it in prose. The signal is a
   DECLARATION — `function gradeNum(`, `const gradeNum =`, or an arrow bound to that name. */
const DECL = [
  /\bfunction\s+gradeNum\w*\s*\(/,
  /\b(?:const|let|var)\s+gradeNum\w*\s*=\s*(?:function\b|\()/,
];

const offenders = [];
for (const f of files) {
  const rel = path.relative(ROOT, f).replace(/\\/g, "/");
  if (rel === SOURCE_OF_TRUTH) continue;
  // The equivalence checker holds a verbatim copy ON PURPOSE — its whole job is to be a
  // second opinion, and importing the function under test would make it vacuous. It is named
  // explicitly rather than pattern-matched, so the exemption cannot quietly widen.
  if (rel === "scripts/oneoff/verify-grade-parser-equivalence.mjs") continue;
  // This file has to SAY `function gradeNum(` to explain itself, and did in fact flag itself
  // on the first run.
  if (rel === "scripts/check-grade-parser.mjs") continue;
  const src = fs.readFileSync(f, "utf8");
  // Match per LINE, skipping comment lines, so prose that merely mentions the pattern is
  // safe. Deliberately not the comment/string blanker other guards use: that one eats real
  // code when a string contains "//" (a URL), and this needs no string awareness — a
  // declaration is never inside a string literal.
  const lines = src.split("\n");
  let hit = null;
  for (let i = 0; i < lines.length && !hit; i++) {
    const t = lines[i].trim();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) continue;
    for (const re of DECL) {
      const m = t.match(re);
      if (m) { hit = { rel, line: i + 1, text: m[0].trim() }; break; }
    }
  }
  if (hit) offenders.push(hit);
}

if (offenders.length) {
  console.error("check:grade-parser FAILED — grade_num is parsed in more than one place:\n");
  for (const o of offenders) console.error(`  ${o.rel}:${o.line}  ${o.text}`);
  console.error(`\nImport it instead:  import { gradeNumFrom } from "<rel>/${SOURCE_OF_TRUTH}";`);
  console.error("Four copies had already drifted into three behaviours before they were collapsed.");
  process.exit(1);
}


/* ─────────────────────────────────────────────────────────────────────────────────────────
   SECTION 2 — ONE DISPLAY CHAIN, AND IT MUST NOT SHOW A COMMITMENT GRADE.

   Section 1 is about the SORTABLE grade. This is about the DISPLAYED one, and it is the same
   failure one column over. Which column a route's grade comes from was written out THREE times —
   `gradeLabelRaw` in ClimbMatchCore.jsx, `rowGrade` in lib/DbAreaBrowser.jsx, and a third inside
   `climbRowItem` that THIS SECTION found on its first run, before it shipped — as
   `rock_grade || ice_grade || alpine_grade || grade || commitment`. All three agreed on all 8,365
   WA rows, which is what a hand-copy looks like before it drifts, and all three were wrong in the
   same way: 274 of the 517 routes carrying an `alpine_grade` hold a bare NCCS roman numeral,
   which is a COMMITMENT grade rather than a difficulty, and on 30 of them nothing shadowed it.
   Slesse Mountain's NE Buttress showed "V" in the header pill while the CRUX GRADE tile below
   it showed "5.9 A2" — one screen stating the route's grade twice and disagreeing with itself,
   the sentence cruxGrade()'s own note in lib/grade.js opens with.

   TWO RULES, because a stale-base squash can take either half on its own. Rule A forbids the
   chain being written again anywhere. Rule B EXECUTES displayGrade() over fixtures and asserts
   the two call sites still route through it — restoring `gradeLabel(r) = shortGrade(
   gradeLabelRaw(r))` reinstates the whole defect while leaving exactly one chain in the tree,
   so rule A cannot see it.

   Static: the fixtures are constructed here, and the live-catalog half — 20 rows move, none
   loses its grade, and the labelled ALPINE pill survives — is
   `scripts/oneoff/probe-grade-pill-is-not-a-commitment-grade.mjs`, which needs the database. */

/* SCOPED TO WHAT RENDERS, and the scope is the point twice over. A displayed-grade chain only
   matters where a climber reads the result, both copies lived here, and a third would too;
   `scripts/oneoff/` is excluded on the precedent check:screen-lists sets — a one-off probe is
   scoped to whatever it was written to measure, and three throwaway query scripts do print
   several grade columns with `||` while promising nobody anything. */
const RENDER_FILES = ["ClimbMatch.jsx", "ClimbMatchCore.jsx", "RouteDetail.jsx"]
  .concat(fs.readdirSync(path.join(ROOT, "lib")).filter(f => /\.(?:jsx|js)$/.test(f)).map(f => "lib/" + f))
  .filter(rel => rel !== SOURCE_OF_TRUTH && fs.existsSync(path.join(ROOT, rel)));
if (RENDER_FILES.length < 5) {
  console.error(`check:grade-parser: only ${RENDER_FILES.length} rendering source(s) found — the scan is broken, not the tree`);
  process.exit(1);
}
// Canonical, so the TWO SPELLINGS of one column do not read as two columns: RouteDetail's
// COMPOSITE GRADE block is `route.alpineGrade || route.alpine_grade`, which is correct code and
// must never be reported.
const COL_RE = /\.\s*(rock_grade|rockGrade|ice_grade|iceGrade|alpine_grade|alpineGrade|commitment|grade)\b/g;
const canon = (c) => c.toLowerCase().replace(/_/g, "");
const chainOffenders = [];
for (const rel of RENDER_FILES) {
  const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
  for (const [i, raw] of src.split("\n").entries()) {
    /* Comments are stripped because this guard's own explanation, and the notes beside both
       repaired call sites, quote the forbidden chain in prose. A guard that fails on its own
       documentation is a trap the next author works around rather than reads. */
    const line = raw.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/.*$/, "");
    if (!line.includes("||")) continue;
    /* A LINE IS NOT A SCOPE IN THIS CODEBASE — these files pack a whole component onto one
       physical line, so `var ag=…||…,rg=…||…` puts four columns on one line in four separate,
       correct expressions. Segment on the delimiters that end an expression, then ask each
       segment on its own. */
    for (const seg of line.split(/[,;(){}?:]/)) {
      if (!seg.includes("||")) continue;
      const cols = new Set([...seg.matchAll(COL_RE)].map(m => canon(m[1])));
      if (cols.size < 2) continue;
      chainOffenders.push({ rel, line: i + 1, cols: [...cols].join(", "), text: seg.trim().slice(0, 110) });
    }
  }
}
if (chainOffenders.length) {
  console.error("check:grade-parser FAILED — the displayed-grade column chain is written more than once:\n");
  for (const o of chainOffenders) console.error(`  ${o.rel}:${o.line}  [${o.cols}]  ${o.text}`);
  console.error(`\nImport it instead:  import { displayGrade } from "<rel>/${SOURCE_OF_TRUTH}";`);
  console.error("Every copy of this chain showed a COMMITMENT grade as the route's grade on 30 routes.");
  process.exit(1);
}

// Rule B. Execute the real function; a claim about a chain is not a claim about what it picks.
const { displayGrade } = await import(pathToFileURL(truth).href);
if (typeof displayGrade !== "function") {
  console.error(`check:grade-parser: ${SOURCE_OF_TRUTH} no longer exports displayGrade — the grade pill has no resolver`);
  process.exit(1);
}
/* Every case is a real catalog shape. The two that must NOT move are the load-bearing half: a
   rule that only ever replaces a roman numeral is satisfied by deleting the commitment grade
   from the app, and a route whose record holds nothing else must still show it. */
const CASES = [
  [{ alpine_grade: "V", grade: "5.9 A2" }, "5.9 A2", "a bare NCCS roman loses to a rock grade"],
  [{ alpine_grade: "Grade II", grade: "Grade II, Class 3, glacier" }, "Class 3", "...and the compound remainder is promoted, as on the crux tile"],
  [{ alpine_grade: "II", grade: "Class 2, Glacier" }, "Class 2", "...and a class grade wins too"],
  [{ alpineGrade: "V", grade: "5.6" }, "5.6", "camelCase reads the same as snake_case"],
  [{ alpine_grade: "PD+", grade: "Class 3" }, "PD+", "a FRENCH alpine grade is a real difficulty and must keep winning"],
  [{ rock_grade: "5.10a", alpine_grade: "IV" }, "5.10a", "an ordinary route is untouched"],
  [{ alpine_grade: "III", grade: "Grade II–III glacier", commitment: "II" }, "III", "MUST NOT MOVE: no column carries a climbing grade"],
  [{ alpine_grade: "II", commitment: "II" }, "II", "MUST NOT MOVE: a commitment grade is all the record has"],
  [{}, "", "no grade at all resolves to nothing, not to a stray"],
  [{ discipline: "mountaineering", grade_system: "class", grade: "Class 3", rock_grade: "3rd-4th class (loose rock rib)" }, "Class 3", "a mountain route's FINAL grade beats a breakdown column (Disappointment Cleaver)"],
  [{ discipline: "alpine", gradeSystem: "yds", grade: "5.6", rockGrade: "Class 3-4" }, "5.6", "...camelCase too"],
  [{ discipline: "mountaineering", grade_system: "yds", grade: "Class 3", rock_grade: "5.4" }, "5.4", "MUST NOT MOVE: a final grade on the WRONG scale is not final"],
  [{ discipline: "ice", grade_system: "yds", grade: "5.7", ice_grade: "WI4" }, "WI4", "MUST NOT MOVE: an ice route's free grade does not displace its ice headline"],
  [{ discipline: "scrambling", grade_system: "class", grade: "Class 3-4 on loose rock, exposed" }, "Class 4", "a class RANGE headlines its TOP — the grade the filter already uses (owner, 2026-10-23)"],
  [{ rock_grade: "3rd-4th class (unroped scramble)" }, "Class 4", "...the ordinal spelling too"],
  [{ alpine_grade: "Grade II", grade: "Grade II, Class 2-3" }, "Class 3", "...and a range promoted out of a compound commitment string"],
  [{ rock_grade: "Class 3 (Class 3-4 on the final ridge)" }, "Class 3", "MUST NOT MOVE: a range inside the QUALIFIER is prose, not the grade"],
  // THE PROTECTION RATING SITS RIGHT BESIDE THE GRADE, wherever a grade is printed (owner, 2026-11-18).
  [{ discipline: "trad", grade: "5.8 PG13" }, "5.8 PG13", "a rating stored ON the grade stays beside it"],
  [{ discipline: "trad", grade: "5.8", prot_rating: "PG13" }, "5.8 PG13", "a rating stored only as the route's own Protection fact is printed beside the grade"],
  [{ discipline: "trad", grade: "5.10a", protRating: "r" }, "5.10a R", "...under the camelCase spelling too, in capitals"],
  [{ discipline: "trad", grade: "5.9 R", prot_rating: "R" }, "5.9 R", "MUST NOT DOUBLE: a rating the grade already carries is not appended again"],
  [{ discipline: "sport", grade: "5.9", prot_rating: "G" }, "5.9", "MUST NOT MOVE: a well-protected route prints its grade alone"],
  [{ discipline: "trad", prot_rating: "X" }, "", "MUST NOT MOVE: a rating with no grade to sit beside is not a grade"],
  // THE AID GRADE RIDES BESIDE THE FREE GRADE, free grade first (owner, 2026-12-16: Blotter is my Spotter).
  [{ discipline: "trad", grade_system: "yds", grade: "5.7", aid_grade: "A4-" }, "5.7 A4-", "a free grade in `grade` and an aid grade only in aid_grade headline together, free grade first"],
  [{ discipline: "aid", grade: "A2", rockGrade: "5.9+", aidGrade: "A2" }, "5.9+ A2", "...on an aid route too, under the camelCase spelling"],
  [{ discipline: "trad", grade: "5.8 PG13", aid_grade: "C1" }, "5.8 C1 PG13", "...and the protection rating stays last"],
  [{ discipline: "trad", grade: "5.9", aid_grade: "A0-1", prot_rating: "R" }, "5.9 A1 R", "...an aid range at its top, as every headline is"],
  [{ discipline: "trad", grade: "5.8 C1", aid_grade: "C1" }, "5.8 C1", "MUST NOT DOUBLE: a grade that already names its aid grade is left alone"],
  [{ discipline: "alpine", grade_system: "yds", grade: "5.12+", rock_grade: "5.12+", aid_grade: "A2 (original ascent)" }, "5.12+", "MUST NOT MOVE: an aid grade with a qualifier describes a line now climbed free"],
  [{ discipline: "ice", grade: "5.8", ice_grade: "WI6", aid_grade: "A2" }, "WI6", "MUST NOT MOVE: an ice route keeps its one-scale headline"],
  [{ discipline: "bouldering", grade_system: "v", grade: "V4-5", aid_grade: "A5+" }, "V5", "MUST NOT MOVE: a boulder problem is not given an aid grade"],
  [{ discipline: "aid", grade_system: "aid", grade: "C1", aid_grade: "C1" }, "C1", "MUST NOT MOVE: an aid-only route says its aid grade once"],
  // A range that repeats its letters (Early Winter Couloir, 2026-12-24) read as a minus grade.
  [{ discipline: "ice", grade: "AI3", ice_grade: "AI2-AI3 M4+" }, "AI3", "a range that repeats its letters headlines its top, never \"AI2-\""],
  [{ discipline: "ice", grade: "WI4-", ice_grade: "WI4-" }, "WI4-", "MUST NOT MOVE: a real minus grade keeps its minus"],
];
let ran = 0;
for (const [route, want, why] of CASES) {
  const got = displayGrade(route);
  ran++;
  if (got !== want) {
    console.error(`check:grade-parser FAILED — displayGrade(${JSON.stringify(route)}) returned ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
    console.error(`  ${why}`);
    process.exit(1);
  }
}
if (ran < CASES.length) { console.error("check:grade-parser: fewer cases ran than exist — a guard that quietly stops asking still exits 0"); process.exit(1); }

/* THE STATS TILE ON AN ICE OR MIXED ROUTE (owner note, 2026-12-24): under a WI/AI/M headline, a stored rock grade is the
   "Rock grade", never the "Crux grade" (Cassin Ridge read WI4 above "Crux grade 5.7"). */
const { iceGradeTile } = await import(pathToFileURL(truth).href);
for (const [route, want] of [
  [{ discipline: "ice", grade: "5.8", ice_grade: "AI4" }, "Rock grade|5.8"],
  [{ discipline: "ice", grade: "4th", ice_grade: "AI2" }, "Rock grade|4th"],
  [{ discipline: "mixed", grade: "5.9", ice_grade: "M6" }, "Rock grade|5.9"],
  [{ discipline: "ice", grade: "WI4 M5", ice_grade: "WI3" }, "Crux grade|WI4 M5"],
  [{ discipline: "ice", grade: "5.6" }, "Crux grade|5.6"],
  [{ discipline: "ice" }, ""],
]) {
  const got = (iceGradeTile(route) || []).join("|");
  if (got !== want) { console.error(`check:grade-parser FAILED — iceGradeTile(${JSON.stringify(route)}) returned "${got}", expected "${want}"`); process.exit(1); }
}

/* ONE GRADE AND A NOTICE. A range shows as one grade in the Composite Grade chip too, and the
   spread it carried survives as gradeRangeNote's sentence — never as a second grade. */
{
  const { singleGrade, gradeRangeNote } = await import(pathToFileURL(truth).href);
  const R = [
    [{ discipline: "mountaineering", grade_system: "class", grade: "Class 4", rock_grade: "Class 3-4" }, "Class 4", "Graded Class 4 for its hardest moves; easier sections down to Class 3."],
    [{ discipline: "mountaineering", grade_system: "class", grade: "Class 3", rock_grade: "Class 3-4 (3rd class, with 4th-class variations)" }, "Class 3", "Graded Class 3 on its standard line; some sections or variations reach Class 4."],
    [{ discipline: "mountaineering", grade_system: "class", grade: "Class 3", rock_grade: "Class 3 scramble" }, "Class 3", ""],
    // The other scales (owner, 2026-10-29: "I still see routes that have 2 grades"): top grade, and a notice that claims no split.
    [{ discipline: "bouldering", grade_system: "v", rock_grade: "V4-5" }, "V5", "Rated V4-5; shown at the harder of the two grades, V5."],
    [{ discipline: "ice", grade_system: "wi", rock_grade: "WI3-4" }, "WI4", "Rated WI3-4; shown at the harder of the two grades, WI4."],
    [{ discipline: "aid", grade_system: "yds", rock_grade: "5.9 A2-3 R" }, "5.9 A3 R", "Rated A2-3; shown at the harder of the two grades, A3."],
    [{ discipline: "trad", grade_system: "yds", rock_grade: "5.10a/b" }, "5.10a/b", ""],
    [{ discipline: "bouldering", grade_system: "v", rock_grade: "V0-" }, "V0-", ""],
    // A slash is a range too (2026-10-30): the census found "V1/2", "5.9/10", "5.11/5.12" still printing two grades.
    [{ discipline: "bouldering", grade_system: "v", rock_grade: "V1/2" }, "V2", "Rated V1/2; shown at the harder of the two grades, V2."],
    [{ discipline: "trad", grade_system: "yds", rock_grade: "5.9/10" }, "5.10", "Rated 5.9/10; shown at the harder of the two grades, 5.10."],
    [{ discipline: "trad", grade_system: "yds", rock_grade: "5.11/5.12" }, "5.12", "Rated 5.11/5.12; shown at the harder of the two grades, 5.12."],
    [{ discipline: "trad", grade_system: "yds", rock_grade: "5.9 / 15m" }, "5.9 / 15m", ""],
  ];
  // ...and the sortable number files the slash at its top too, as the filter does.
  const { gradeNumFor } = await import(pathToFileURL(truth).href);
  for (const [g, d, want] of [["V1/2", "bouldering", 2], ["5.9/10", "trad", 10], ["5.6/7", "sport", 7], ["WI3/4", "ice", 4], ["5.10a/b", "sport", 10.25], ["5.9 / 15m", "trad", 9]]) {
    if (gradeNumFor(g, d) !== want) { console.error(`check:grade-parser FAILED — gradeNumFor(${JSON.stringify(g)}, ${d}) = ${gradeNumFor(g, d)}, expected ${want}: a slash range must sort at its top grade.`); process.exit(1); }
  }
  for (const [route, chip, note] of R) {
    const gotChip = singleGrade(route.rock_grade, route), gotNote = gradeRangeNote(route);
    if (gotChip !== chip || gotNote !== note) {
      console.error(`check:grade-parser FAILED — ${JSON.stringify(route)}: chip ${JSON.stringify(gotChip)} (want ${JSON.stringify(chip)}), note ${JSON.stringify(gotNote)} (want ${JSON.stringify(note)})`);
      process.exit(1);
    }
  }
  /* THE HEADER'S GRADE IS ALWAYS IN THE GRADE PANEL, first (owner, 2026-12-16). headlineChip() is handed the
     panel's stored chips and returns the one to draw first, or null. */
  const { headlineChip } = await import(pathToFileURL(truth).href);
  const H = [
    [{ discipline: "trad", grade: "5.7", aid_grade: "A4-" }, [["Aid", "A4-"]], ["Rock", "5.7", false], "Blotter is my Spotter: the free grade the header states joins the aid chip"],
    [{ discipline: "trad", grade: "5.8 C1 PG13", aid_grade: "C1" }, [["Aid", "C1"]], ["Rock", "5.8", false], "a compound grade gives its free part alone"],
    [{ discipline: "trad", grade: "5.11-", commitment: "III" }, [["Commitment", "III"]], ["Rock", "5.11-", false], "a commitment chip does not stand in for the grade"],
    [{ discipline: "scrambling", grade_system: "class", grade: "Class 3", commitment: "II" }, [["Commitment", "II"]], ["Grade", "Class 3", false], "a class grade is a Grade chip"],
    [{ discipline: "aid", grade: "Easy 5th A0 X", aid_grade: "A0" }, [["Aid", "A0"]], ["Grade", "Easy 5th", false], "...without the aid grade or the rating"],
    [{ discipline: "ice", grade: "AI3", commitment: "III" }, [["Commitment", "III"]], ["Ice", "AI3", false], "an ice headline is an Ice chip"],
    [{ discipline: "alpine", grade: "5.11a C2", rock_grade: "5.11a", aid_grade: "C2" }, [["Rock", "5.11a"], ["Aid", "C2"]], null, "MUST NOT ADD: the panel already says it"],
    [{ discipline: "mountaineering", grade_system: "class", grade: "Class 4", rock_grade: "Class 3 (isolated class 4 moves)" }, [["Rock", "Class 3 (isolated class 4 moves)"]], ["Rock", "Class 4", true], "a stored Rock chip that shows another grade takes the header's (third element true: replace, and note the stored text whole)"],
    [{ discipline: "alpine", grade_system: "yds", grade: "5.5", rock_grade: "Loose, exposed ridge climbing; a few moves of 5.4-5.5" }, [["Rock", "Loose, exposed ridge climbing; a few moves of 5.4-5.5"]], ["Rock", "5.5", true], "...a Rock chip of prose most of all (it drew 'Rock Loose')"],
    [{ discipline: "mountaineering", grade_system: "class", grade: "Class 4", rock_grade: "Class 3-4" }, [["Rock", "Class 3-4"]], null, "MUST NOT REPLACE: a range chip already shows the headline it contains"],
    [{ discipline: "mountaineering", grade_system: "wi", grade: "AI3", ice_grade: "Steep alpine ice", commitment: "III" }, [["Commitment", "III"], ["Ice", "Steep alpine ice"]], ["Ice", "AI3", true], "...and an Ice chip the same way"],
    [{ discipline: "aid", grade: "C1", aid_grade: "C1" }, [["Aid", "C1"]], null, "MUST NOT ADD: an aid-only route has no free grade"],
    [{ alpine_grade: "II", commitment: "II" }, [["Commitment", "II"], ["Alpine", "II"]], null, "MUST NOT ADD: a commitment grade is not a climbing grade"],
    [{ discipline: "bouldering", grade: "V4", aid_grade: "A0" }, [["Aid", "A0"]], null, "MUST NOT ADD: the V scale has no chip of its own here"],
  ];
  for (const [route, chips, want, why] of H) {
    const got = headlineChip(route, chips);
    if (JSON.stringify(got) !== JSON.stringify(want)) { console.error(`check:grade-parser FAILED — headlineChip(${JSON.stringify(route)}) returned ${JSON.stringify(got)}, expected ${JSON.stringify(want)}\n  ${why}`); process.exit(1); }
  }
  if (!/headlineChip\(route,P\);[\s\S]{0,500}P\.unshift\(\[_hc\[0\],_hc\[1\]\]\)/.test(readAppFile(path.join(ROOT, "RouteDetail.jsx")))) {
    console.error("check:grade-parser FAILED — the route page's grade panel no longer draws headlineChip(): a free grade stored only in `grade` would vanish beside an Aid or Commitment chip again (Blotter is my Spotter).");
    process.exit(1);
  }
  // stitched: the Composite Grade lives in TechStats.tsx since PR58
  const rd = readAppFile(path.join(ROOT, "RouteDetail.jsx"));
  if (!/singleGrade\(p\[1\],route\)/.test(rd) || !/gradeRangeNote\(route\)/.test(rd)) {
    console.error("check:grade-parser FAILED — RouteDetail.jsx's Composite Grade no longer draws its chips through singleGrade() and its notice through gradeRangeNote(): a class range would print as two grades again.");
    process.exit(1);
  }
}

/* THE WIRING, as source. Executing displayGrade proves the rule and NOT that the two surfaces
   still call it — and those are the exact two lines a stale-base squash restores. */
for (const [rel, needle, what] of [
  ["ClimbMatchCore.jsx", /function gradeLabel\s*\(r\)\s*\{\s*return\s+displayGrade\(r\)/, "the route page's header pill and stat strip"],
  ["lib/areaBrowserShared.js", /function rowGrade\s*\(r\)\s*\{\s*return\s+displayGrade\(r\)/, "every row of an area list"],
]) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) { console.error(`check:grade-parser: ${rel} does not exist`); process.exit(1); }
  if (!needle.test(fs.readFileSync(p, "utf8"))) {
    console.error(`check:grade-parser FAILED — ${rel} no longer resolves its grade through displayGrade().`);
    console.error(`  That is ${what}. Without it the chain is back to showing whichever column has`);
    console.error("  anything in it, which on 30 routes is a bare commitment numeral.");
    process.exit(1);
  }
}

/* RANKS' ONE GRADE SCALE (0323). The server ranks real climbers with rank_grade() in SQL and the
   signed-out board with rankGrade() in lib/rankGrade.js. Two copies of the same conversion tables
   is the five-parsers shape again, so the tables are compared here: the NEWEST migration that
   defines rank_grade() against the JS module, number for number. */
{
  const migDir = path.join(ROOT, "supabase", "migrations");
  const defs = fs.readdirSync(migDir).filter(f => /\.sql$/.test(f)).sort()
    .filter(f => /create\s+or\s+replace\s+function\s+(public\.)?rank_grade\s*\(/i.test(fs.readFileSync(path.join(migDir, f), "utf8")));
  if (!defs.length) { console.error("check:grade-parser FAILED — no migration defines rank_grade() any more; Ranks would weigh grades unconverted."); process.exit(1); }
  const sql = fs.readFileSync(path.join(migDir, defs[defs.length - 1]), "utf8");
  const sqlTable = sys => { const m = sql.match(new RegExp("p_system\\s*=\\s*'" + sys + "'\\s+then\\s+t\\s*:=\\s*array\\[([^\\]]+)\\]")); return m ? m[1].split(",").map(Number) : null; };
  const js = fs.readFileSync(path.join(ROOT, "lib", "rankGrade.js"), "utf8");
  const jsTable = sys => { const m = js.match(new RegExp("\\b" + sys + ":\\s*\\{\\s*off:\\s*\\d+,\\s*t:\\s*\\[([^\\]]+)\\]")); return m ? m[1].split(",").map(Number) : null; };
  for (const sys of ["v", "wi", "m"]) {
    const a = sqlTable(sys), b = jsTable(sys);
    if (!a || !b) { console.error(`check:grade-parser FAILED — could not read the '${sys}' table from ${a ? "lib/rankGrade.js" : defs[defs.length - 1]}.`); process.exit(1); }
    if (a.join(",") !== b.join(",")) {
      console.error(`check:grade-parser FAILED — the Ranks '${sys}' grade table differs between ${defs[defs.length - 1]} and lib/rankGrade.js:`);
      console.error(`  SQL ${a.join(",")}\n  JS  ${b.join(",")}`);
      console.error("  The demo board and the real one would score the same climb differently. Change both.");
      process.exit(1);
    }
  }
  const { rankGrade } = await import(pathToFileURL(path.join(ROOT, "lib", "rankGrade.js")).href);
  for (const [sys, n, want] of [["yds", 10, 10], ["v", 5, 12.5], ["v", -1, 9.5], ["wi", 3.5, 8.25], ["m", 8, 12.25], ["class", 3, 0], ["yds", null, 0]]) {
    if (rankGrade(sys, n) !== want) { console.error(`check:grade-parser FAILED — rankGrade("${sys}", ${n}) is ${rankGrade(sys, n)}, not ${want} (scripts/oneoff/probe-ranks-0323.sql verified ${want} in SQL).`); process.exit(1); }
  }
}

const importers = files.filter(f => /from\s+["'][^"']*lib\/grade(?:\.js)?["']/.test(fs.readFileSync(f, "utf8"))).length;
console.log(`check:grade-parser: ok — one parser and one display chain in ${SOURCE_OF_TRUTH}, ${importers} importer(s), ${ran} display cases, ${files.length} files scanned, ${RENDER_FILES.length} rendering.`);

/* Injection tests (run by hand; each must FAIL):
   1. Paste `function gradeNum(g, s) { return null; }` into scripts/pipeline/load-state.mjs
      -> fails naming that file and line.
   2. `const gradeNumX = function (g, s) { return 1; }` in any scanned file -> fails.
   3. Rename lib/grade.js's export -> fails with "no longer exports gradeNumFrom".
   4. Add every directory to SKIP -> fails with "the walk is broken" rather than passing.
   5. Change one number in lib/rankGrade.js's `wi` table -> fails naming the 'wi' table and both rows. */
