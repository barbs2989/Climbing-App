// Grade strings in the catalog often carry a qualifier along with the grade
// itself — "Class 3 (short 4th-class crux)", "5.11b/c (6c+ French, E4 6a
// British)", "4th class, described by guidebook sources as 'probably low 5th
// to most'". That reads fine in a detail panel but blows out the compact spots
// that only have room for the grade: the route rows on an area page and the
// route page's header pill/stat strip.
//
// shortGrade() keeps just the grade for those spots; gradeDetail() returns the
// qualifier so the route page can show it instead of dropping it.

// First qualifier boundary wins, so "Class 3-4 scrambling with one short,
// exposed step (Wikipedia lists…)" cuts at " scrambl", not at the later comma.
const CUTS = [" (", ",", ";", " scrambl", " with ", " on the ", " at the ", " for the ", " overall", " per ", " described ", " escaping ", " finishing ", " -- ", " — ", " – "];

function asStr(raw) { return typeof raw === "string" ? raw.trim() : raw == null ? "" : String(raw).trim(); }

/* `routes.grade_num` is the normalized, sortable grade. Both finder RPCs read it
   (`routes_in_subtree` / `_count`, 0018/0019): they sort `grade_num ... nulls last` and
   filter `grade_num >= min_grade`. A route with a null one therefore sorts behind the whole
   catalog, and would be dropped outright by a range filter.
   #814 built the add-a-route approval path and does not set it, so every community-approved
   route landed with a null. This is the parser that fills it.

   WHY IT LIVES HERE AND NOT IN SQL. The obvious fix is to compute it inside
   `approve_new_route`, which would be a SECOND implementation — and there are already FOUR
   copies of this function in the pipeline (load-state, load-wa-rock-safe, import-alpine,
   oneoff/import-class2-3-routes). A fifth, in a different language, is the drift this
   codebase keeps paying for. So the number is computed here and passed into the RPC, which
   still owns the write because `routes` has no client INSERT/UPDATE policy at all — only
   "routes public read" (0001). Keeping the write in the RPC is deliberate; only the
   arithmetic moved.

   Lifted verbatim from scripts/pipeline/load-state.mjs so an approved route sorts among the
   catalog on the catalog's own scale rather than a near-miss of it — verified against real
   rows by scripts/oneoff/verify-grade-num-parity.mjs, which replays this against every
   populated (grade, discipline, grade_num) triple in WA rather than trusting the copy. */
const AGRADE = { F: 1, PD: 2, AD: 3, D: 4, TD: 5, ED: 6 };
const RGRADE = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7 };

// Discipline -> grading system. The UI twin is `gradeSystemFor` in ClimbMatchCore.jsx; this
// is a copy rather than an import because lib/ must not depend on the app bundle. They must
// agree, and the parity script asserts the RESULT against the live column, which catches a
// divergence here as surely as one in the parser.
export function gradeSystemForDiscipline(disc) {
  if (disc === "bouldering") return "v";
  if (disc === "scrambling" || disc === "mountaineering" || disc === "hiking") return "class";
  if (disc === "trad" || disc === "sport" || disc === "alpine" || disc === "toprope" || disc === "rock") return "yds"; // rock: the seed catalog's internal bucket
  if (disc === "ice") return "wi";
  if (disc === "mixed") return "m";
  if (disc === "aid") return "aid";
  return null;
}

/* HIGHEST WINS. Scan EVERY match the branch's pattern makes and keep the largest, rather than
   returning the first.

   THIS REMOVES A DIALECT RATHER THAN ADDING ONE, which is the only reason it is allowed to
   happen at all — the standing objection recorded below is that "a fifth dialect is the problem,
   not the fix". The app already answered "how hard is a range grade" TWICE, in opposite
   directions: the grade FILTER (`routeBandIdx` in ClimbMatchCore.jsx) parses the same string and
   takes the MAXIMUM, deliberately — "Difficulty=crux, so a range route surfaces when you filter
   for its top grade" — while this parser took the FIRST match, so `"Class 3-4"` filtered as 4 and
   sorted as 3. One fact, two derivations, disagreeing on exactly the range rows. This makes the
   sortable column agree with the filter the app already ships.

   THE RANGE CAPTURE IS NOT OPTIONAL, and "just take the max" is the trap. `"5.4-5.6"` is already
   TWO separate 5.x matches, so YDS needs nothing extra — but `"Class 3-4"` is ONE match of
   /class\s*(\d)/ and a bare max over that pattern still scores 3. The systems that write a range
   as a single token (class, V, WI/AI, M, aid) capture BOTH ends.

   THE V BRANCH IS CASE-INSENSITIVE SINCE 2026-09-23, and that was a SEPARATE change with its own
   before/after — the note here used to say case sensitivity was "preserved deliberately" and that
   the lowercase rows were "reported separately", which stopped being true the day they were fixed.
   `v11`/`v6` scored null, so those routes sorted behind the WHOLE catalog and were dropped
   outright by any range filter. Measured over all 205,382 graded routes before it shipped:
   12 RESCUED, 0 CHANGED, 0 LOST — strictly additive, which is the only shape a widening here may
   have. See scripts/oneoff/{measure-unreadable-grades,verify-v-case-widening}.mjs. */
function maxOf(g, rx, val) {
  let m, best = null;
  rx.lastIndex = 0; // module-level /g literals carry lastIndex between calls.
  while ((m = rx.exec(g)) !== null) for (const v of val(m)) if (v != null && (best == null || v > best)) best = v;
  return best;
}
/* THE LETTERS OF ONE NUMBER STAY INSIDE IT: a .25, b .5, c .75, d .9 (2026-11-18). d used to be +1, which
   stored 5.10d as 11 — the same number as a bare 5.11, 5.11- and 5.11+ (89 such routes at Leavenworth alone).
   So the grade chart, which buckets floor(grade_num), filed every 5.10d under 5.11, and a "5.10a–5.10d" range
   took in every bare 5.11: Leavenworth's 5.10 bar said 347 and opened 435. Climbing's own convention puts a
   d inside its number (YDS_CONV below, Mountain Project: 5.10+ is a 5.10d, 5.11- is a 5.11a), and .9 keeps the
   order: 5.10c < 5.10d < bare 5.11 < 5.11a. picker_grade_num (0464) is the SQL twin and moves with it. */
const YDS_LETTER = { a: 0.25, b: 0.5, c: 0.75, d: 0.9 };
const ydsLetter = (l) => (l && YDS_LETTER[l]) || 0;
/* A BARE OR ± GRADE FROM 5.10 UP SITS INSIDE ITS NUMBER TOO (2026-11-18, 0466). It was stored at the whole number,
   so 5.10-, 5.10 and 5.10+ all sorted BELOW 5.10a and a "5.10c and up" search dropped every 5.10+. There is no
   official mapping, but the common reading is 5.10- ≈ a/b, 5.10 ≈ b/c, 5.10+ ≈ c/d (Mountain Project's forum
   threads on +/- grades), and every reading agrees on the order - < bare < +. A split grade is stored at its
   FIRST letter, as "5.10b/c" already is (10.5), so: - = a (.25), bare = b (.5), + = c (.75); d (.9) stays the
   top. Below 5.10 there are no letters, so 5.9-, 5.9 and 5.9+ stay 9. A "-" before a number is a range ("5.10-11",
   "5.9-5.10"), not a minus. */
const YDS_SIGN = { "-": 0.25, "": 0.5, "+": 0.75 };
const YDS_VAL = (m) => { const n = parseInt(m[1]), s = m[2] || ""; return [n + (YDS_LETTER[s] || (n >= 10 ? YDS_SIGN[s] : 0) || 0)]; };
const ENDS = (m) => [parseInt(m[1]), m[2] ? parseInt(m[2]) : null];

/* EACH PATTERN IS THE ORIGINAL BRANCH PATTERN with a range tail appended and /g added — the same
   spacing, the same digit count, the same case flag. That exactness is the point: it makes the
   before/after provably "max instead of first" rather than a quiet widening, and `0 GAINED` in
   verify-highest-grade-equivalence a guarantee by construction rather than an accident of what
   the catalog happens to hold today.
   A first version injected `\s*` after every prefix, which reads as harmless and is not: it makes
   `"WI 2-3"` newly parseable, and `V\s*(\d+)` then reads "Grade V 5.9" as a V5 boulder problem —
   the roman-commitment-vs-technical conflation this column exists to avoid.
   DO NOT ADD THE SPACE. Measured 2026-09-23 across all five grade columns of all 205,543 routes:
   `"WI 2-3"` occurs EXACTLY ONCE catalog-wide and it is in `ice_grade`, not `grade`, on a route
   whose `grade` is "4th" and whose `grade_num` is a correct 4 — so this parser never sees it and
   the row is not mis-sorted. The widening rescues 0 rows, changes 0 and loses 0: a class of ZERO.
   That value already reaches a screen as a labelled ice grade, which needs no parsing at all.
   `\s*[-–—]\s*` — this catalog writes a range with a hyphen, an en dash and an em dash. */
const RX_YDS = /5\.(\d+)([a-d]|\+|-(?!\s*\d))?/g;
/* A SLASH IS A RANGE TOO (owner's note, third pass, 2026-10-30): "V1/2", "WI3/4", "5.9/10" and
   "5.11/5.12" are the same in-between grade as "V1-2", and they were filed at the LOWER end — the
   V branch read only "V1", the YDS branch only "5.9" — so a V1/2 sorted as V1 while the rule is
   the highest grade. The slash joins the separators wherever the range tail already captured a
   bare second number; a slashed LETTER ("5.10a/b") is not touched, since it has no number there.
   A YDS slash needs its second number within two of the first and no word after it, so "5.9 / 15m"
   (a length) is not read as 5.15.
   Measured, and the stored grade_num moved, by scripts/oneoff/fix-grade-num-to-highest-grade.mjs. */
const RX_YDS_SLASH = /5\.(\d+)[a-d]?[+-]?\s*\/\s*(\d{1,2})([a-d]?)(?![\d.\w])/g;
const YDS_SLASH_VAL = (m) => [+m[2] > +m[1] && +m[2] - +m[1] <= 2 ? parseInt(m[2]) + ydsLetter(m[3]) : null];
const ydsMax = (g) => { const a = maxOf(g, RX_YDS, YDS_VAL), b = maxOf(g, RX_YDS_SLASH, YDS_SLASH_VAL); return b == null || (a != null && a >= b) ? a : b; };
const RX_V = /V(\d+)(?:\s*[-–—/]\s*(\d+))?/gi;
const RX_WI = /WI(\d+)(?:\s*[-–—/]\s*(\d+))?/gi;
const RX_M = /M(\d+)(?:\s*[-–—/]\s*(\d+))?/g;
const RX_AID = /[AC](\d)(?:\s*[-–—/]\s*(\d))?/g;
const RX_WIAI = /\b(?:WI|AI)(\d+)(?:\s*[-–—/]\s*(\d+))?/gi;
const RX_VB = /\bV(\d+)(?:\s*[-–—/]\s*(\d+))?/gi;
const RX_CLS = /class\s*(\d)(?:\s*[-–—]\s*(\d))?/gi;
const RX_CLS_ORD = /(\d)\s*(?:rd|th|nd)?\s*class/gi;
const RX_ORD = /\b(\d)(?:st|nd|rd|th)\b/gi;

/* V-BEGINNER, AND THE FIRST VALUE THIS COLUMN HAS EVER HELD BELOW ZERO.
   "VB"/"Vb" is a real Hueco grade sitting BELOW V0, and every branch above needs a digit, so
   those rows scored null — which means they sort behind the WHOLE catalog under `grade_asc`
   and `grade_desc` alike (both are `nulls last`), the same defect the lowercase-v fix removed.

   WHY -1 AND NOT 0. `V0` already maps to 0, so 0 is taken, and using it would say VB and V0 are
   the same grade. -1 is what the scale actually claims: one step below V0. Measured 2026-09-23
   by scripts/oneoff/measure-vb-grade-rows.mjs before choosing — the column holds min 0, max 17
   and ZERO negatives today, so this is a new class of value, and every consumer was read rather
   than assumed: the finder RPCs (0018/0019) declare `min_grade`/`max_grade` as `numeric default
   null` and sort `nulls last`, so a negative sorts correctly and is excluded only by a floor it
   is genuinely below; `lib/offline.js` goes through `numOrNull` + `cmpNullsLast`. NOTE that
   `techHrs(pitches,len,gradeNum)` in ClimbMatchCore.jsx is NOT a consumer of this column — its
   callers pass `gn(route.grade)`, a different parser over the grade STRING — so no time
   estimate is in frame here. Nothing does arithmetic on the stored number.

   SCOPED TO THE V SYSTEM, and that costs nothing: all 9 occurrences of a `VB` token in `grade`
   are `bouldering`, and there are 0 in rock/ice/alpine/aid_grade or `commitment`. So the safer
   scoping is also the complete one, and a system-agnostic fallback would buy no row while
   putting "VB" in reach of a grade string that meant something else.

   NO /g FLAG, deliberately: this is used with `.test()` rather than `maxOf`, and a /g regex
   carries `lastIndex` between calls — the trap `maxOf` resets for every other pattern here. */
/* "V-easy" (Mountain Project's name for the same beginner band) is VB too. It has no digit, so it
   used to fall through to the roman-numeral last resort, which read its leading "V" as commitment
   grade V and scored it 5 — 2,250 bouldering rows sorted between V4 and V6. */
const RX_VBEG = /\bV(?:B\b|-?\s*easy\b)/i;
const VBEG = -1;

export function gradeNumFrom(g, s) {
  if (!g) return null;
  let m, v;
  if (s === "yds" && (v = ydsMax(g)) != null) return v;
  if (s === "v" && (v = maxOf(g, RX_V, ENDS)) != null) return v;
  // AFTER the V branch, never before: "V3, VB start" is a V3, and highest-wins already says so.
  if (s === "v" && RX_VBEG.test(g)) return VBEG;
  // "V?" is an unknown V grade, not commitment grade V (7 rows scored 5 by the last resort below).
  if (s === "v" && /^\s*V\?\s*$/i.test(g)) return null;
  if (s === "wi" && (v = maxOf(g, RX_WI, ENDS)) != null) return v;
  if (s === "m" && (v = maxOf(g, RX_M, ENDS)) != null) return v;
  if (s === "aid" && (v = maxOf(g, RX_AID, ENDS)) != null) return v;
  if ((v = ydsMax(g)) != null) return v;
  if ((v = maxOf(g, RX_WIAI, ENDS)) != null) return v;
  if ((v = maxOf(g, RX_VB, ENDS)) != null) return v;
  if ((m = g.match(/\b(TD|PD|AD|ED)\b/)) || (m = g.match(/^(D|F)[+-]?$/))) return AGRADE[m[1]];
  {
    const a = maxOf(g, RX_CLS, ENDS);
    const b = maxOf(g, RX_CLS_ORD, (mm) => [parseInt(mm[1])]);
    const c = a == null ? b : b == null ? a : Math.max(a, b);
    if (c != null) return c;
  }
  /* A BARE ordinal — "4th", "3rd", "Easy 5th", "low 5th". The branch above requires the word
     "class", so these scored null while the stored column had them right (4, 5, 3): the
     catalog was populated by an importer that handled them and this parser did not. ~40 WA
     rows. Anchored on \b…\b and requiring the ordinal SUFFIX so it cannot swallow a technical
     grade — "5.10a" has no suffix, "V4" has no suffix, and the YDS branches above run first
     regardless, so "Grade III, 5.4" is still 4 rather than 3. */
  if ((v = maxOf(g, RX_ORD, (mm) => [parseInt(mm[1])])) != null) return v;
  if ((m = g.match(/^\s*(VII|VI|IV|III|II|I|V)\b/))) return RGRADE[m[1]];
  return null;
}

/* What the approval path calls: proposal grade + discipline -> the sortable number.

   Do NOT pre-cut this with shortGrade(). That was the first version and the parity script
   caught it: `"Grade III, 5.4"` cuts at the comma to `"Grade III"`, and the roman-numeral
   branch is anchored with `^`, so the actual technical grade is thrown away and the route
   scores null instead of 5.4. The parsers above are written to scan a WHOLE catalog grade
   string and take the most specific thing in it — a commitment grade followed by a technical
   one is the normal shape here, not an exception. Removing the pre-cut moved agreement with
   the live column from 96.92% to 98.09%. shortGrade() is for DISPLAY; this is for sorting.

   The remaining 1.9% (153 of 8,021) is the STORED COLUMN disagreeing with itself, not this
   parser: `"alpine rock"` carries a stored 10 with no grade in the string at all, `"Class
   3-4"` a stored 2, `"Class 2-3"` a stored 2.5 (a midpoint convention none of the four
   importers share), `"V"` and `"III"` both a stored 4. That is what four import paths writing
   one column looks like, and it is why this matches load-state.mjs VERBATIM rather than being
   improved: a fifth dialect is the problem, not the fix.
   STALE UNTIL 2026-08-12, corrected here: this used to record a known gap — that a bare
   ordinal (`"4th"`, `"3rd"`, `"Easy 5th"`) scored null because the ordinal branch required the
   word "class" — and advised fixing it in the pipeline rather than here. That fix HAS since
   landed, in `gradeNumFrom` above, which is the single copy all five callers now share. Those
   three now return 4, 3 and 5. The advice was followed; the comment just outlived it.
   Asserted by `scripts/oneoff/probe-approval-gradenum-wiring.mjs` so it cannot rot back. */
export function gradeNumFor(grade, discipline) {
  const g = typeof grade === "string" ? grade.trim() : grade == null ? "" : String(grade).trim();
  if (!g) return null;
  const n = gradeNumFrom(g, gradeSystemForDiscipline(discipline));
  return Number.isFinite(n) ? n : null;
}

// A grade is a TOKEN, and shortGrade renders into a nowrap pill. It cuts at the qualifier
// delimiters above, but a value containing NONE of them used to pass through at any length —
// unbounded by construction, straight into a value-sized box. Its sibling seasonShort has always
// carried a hard cap; this closes the asymmetry.
//
// 48 is chosen to sit clear of BOTH bounds. Measured across 1,460
// distinct catalog grades with the long shapes deliberately over-sampled
// (scripts/oneoff/measure-grade-head-lengths.mjs), the longest shortGrade output is 34 characters
// — "Class 2 snow climb / non-technical" — and those must NOT be truncated, they are real
// compound grades that fit. And it stays clear of the other end too: check:token-boxes calls a
// box a paragraph past 60 characters, so a cap at 60 would emit 60 + an ellipsis = 61 and the
// capped value would trip the very guard it exists to satisfy. Anything past 48 is prose in the
// wrong column, and gradeDetail renders it in full beside the pill, so nothing is lost. Guard
// the reader, not the data that happens to exist today.
const MAX_GRADE_CHARS = 48;

function gradeHead(s) {
  let cut = -1;
  for (const d of CUTS) { const i = s.indexOf(d); if (i > 0 && (cut < 0 || i < cut)) cut = i; }
  return cut < 0 ? s : s.slice(0, cut).trim();
}

// How much of `head` is actually SHOWN. Split out so gradeDetail can begin the remainder at the
// same index — otherwise a capped grade would drop the characters between the two and the
// shortening would be a loss rather than a move.
function gradeShownLen(head) {
  if (head.length <= MAX_GRADE_CHARS) return head.length;
  const w = head.lastIndexOf(" ", MAX_GRADE_CHARS);
  return w > 20 ? w : MAX_GRADE_CHARS;
}

export function shortGrade(raw) {
  const s = asStr(raw);
  if (!s) return s;
  const head = gradeHead(s);
  const n = gradeShownLen(head);
  return n >= head.length ? head : head.slice(0, n).replace(/[\s,;-]+$/, "") + "\u2026";
}

// A COMMITMENT grade is not a climbing grade, and the CRUX GRADE tile was showing one.
//
// 117 catalog routes store `grade` as a compound string that leads with the commitment grade —
// "Grade IV, 5.9", "Grade II, Class 3-4", "Grade IV-V, AI3+". shortGrade() cuts at the first
// qualifier boundary and keeps the head, which on those rows is "Grade IV". The route page's
// TECHNICAL STATS tile did `shortGrade(route.cruxGrade || route.grade)` and printed that under
// the label "Crux grade" — so Mount Stuart's North Ridge, a 5.9, told a climber its crux was
// "Grade IV", a number about how long the day is. The same panel showed COMMITMENT IV two tiles
// away, and the header pill correctly read 5.9, so one screen stated the route's grade twice and
// disagreed with itself.
//
// The remainder is where the climbing grade went, and gradeDetail() already returns it.
//
// IT TAKES THE VALUE FROM THE SAME STRING, DELIBERATELY. The obvious alternative was the app's
// shared resolver `gradeLabelRaw` (rock_grade -> ice_grade -> alpine_grade -> grade), which is
// what the header uses. Measured over 1,117 routes it is WRONG here: those columns disagree with
// `grade` on many rows — it turns "Grade III, 5.6" into "3rd-4th class" and "Grade III, 5.7" into
// "Class 3-4", and on 4 sampled routes it replaces a good "5.6" with the alpine grade "V",
// putting a commitment grade back on the tile from the other direction. Reading the remainder of
// the string the head came from cannot inherit a disagreement between two columns.
//
// Only reachable when the tile would otherwise show a commitment grade AND NOTHING ELSE, so it
// cannot change a route that already displays a climbing grade. Measured: 112 fixed, 0 regressed.
// `scripts/oneoff/probe-crux-grade-tile.mjs` is that measurement, and it exits 1 on any regression.
/* WIDENED after the column-chain work below found the same defect one surface over: the first
   version of this pattern missed 20 catalog values whose head is just as much a commitment grade —
   a "+"/"-" suffix ("IV+", "III+", "VI-", 15 routes), an "Alpine " prefix ("Alpine IV", the NCCS
   spelling, 3), and an EN-DASH range ("Grade IV–V"), which this catalog writes as often as a
   hyphen. Six routes' crux tile gained a real climbing grade — Goode's Megalodon Ridge showed
   "IV+" against a stored "IV+, 5.10", Eldorado's West Arete "Alpine IV" against
   "Alpine IV, 5.8". Strictly a widening: a value the old pattern matched still matches. */
const COMMITMENT_ONLY = /^(?:Alpine\s+|Grade\s+)?[IVX]+[+-]?(\s*[-–—/]\s*[IVX]+[+-]?)?$/i;
export function cruxGrade(raw) {
  const head = shortGrade(raw);
  if (!COMMITMENT_ONLY.test(head)) return topOfRange(head);
  const rest = gradeDetail(raw);
  // No remainder to promote: keep the head. A blank tile under a label is worse than a wrong one,
  // because it reads as "this route has no crux" rather than as something to go and check.
  return rest ? topOfRange(shortGrade(rest)) : head;
}

export function gradeDetail(raw) {
  const s = asStr(raw);
  if (!s) return "";
  // Starts where shortGrade stopped SHOWING, not at the length of what it returned — those
  // differ once a cap applies, because the returned string carries an ellipsis.
  const n = gradeShownLen(gradeHead(s));
  if (n >= s.length) return "";
  let rest = s.slice(n).trim().replace(/^[\s,;:—–-]+/, "");
  // Unwrap a remainder that is one whole parenthetical, so the note reads as a
  // sentence rather than "(…)". Anything with more structure is left intact.
  if (rest.startsWith("(") && rest.endsWith(")") && rest.indexOf(")") === rest.length - 1) rest = rest.slice(1, -1).trim();
  if (/^[a-z]/.test(rest)) rest = rest[0].toUpperCase() + rest.slice(1);
  return rest;
}

// A COMMITMENT GRADE IS NOT A CLIMBING GRADE — and until now it was the headline on 30 routes.
//
// cruxGrade() above fixed that for the TECHNICAL STATS tile, where the cause was a compound
// `grade` string whose head is the commitment grade. The route header pill, the stat strip, the
// sibling rows and every area-list row have the same defect from the other direction: they resolve
// the grade by walking a chain of COLUMNS, and `alpine_grade` sits ahead of `grade` in it. 517
// routes carry an `alpine_grade` and 274 of those hold a bare NCCS roman numeral — which is a
// commitment grade, not a difficulty. On 30 of them no rock or ice grade shadows it, so it is what
// the app displayed:
//
//   Slesse Mountain, NE Buttress    header pill "V"      while `grade` holds "5.9 A2"
//   Mount Alberta, Japanese Route   header pill "V"      while `grade` holds "5.6"
//   Bugaboo Spire, East Ridge       header pill "III"    while `grade` holds "5.7"
//   Eldorado Peak, East Ridge       header pill "Grade II" while `grade` holds "Grade II, Class 3, glacier"
//
// Slesse is the sharpest: the header pill read "V" while the CRUX GRADE tile a few inches below it
// — already fixed by cruxGrade() — read "5.9 A2". One screen stating the route's grade twice and
// disagreeing with itself, which is the sentence cruxGrade's own note opens with.
//
// THE APP'S OWN FORM SAYS A BARE ROMAN NUMERAL IS A COMMITMENT GRADE, so this is not a judgement
// about climbing imported from outside: the contribute sheet offers `commit` as exactly
// ["I","II","III","IV","V","VI"], and `alpineGrade` as the French difficulty scale
// (F/PD/AD/D/TD/ED), which is a real difficulty and must keep displaying. Until 2026-12-23 it offered
// the romans too; 0671 moved every stored one to `commitment` and a CHECK keeps them out.
//
// THE TEST IS POSITIVE — does the value carry a CLIMBING grade — never a deny-list of commitment
// spellings. A deny-list is defeated by one more noun, and this catalog has them: "Grade II glacier
// climb", "Grade II-III glacier", "Grade II, moderate snow" are all commitment grades wearing a
// terrain word, and a pattern anchored on the numeral alone misses every one.
//
// IT IS NOT `gradeNumFrom`, DELIBERATELY, and the difference is the whole point. That parser has a
// last-resort branch that scores a bare roman numeral, so a commitment-only route still SORTS among
// the catalog rather than falling behind all of it. That is right for sorting and is exactly the
// case display has to reject. `scripts/oneoff/verify-climbing-grade-vocabulary.mjs` measures the two
// against every distinct grade value in the catalog, so the second list cannot drift into a fifth
// dialect: they may disagree only where the number came from that roman branch.
const CLIMBING_GRADE = [
  /5\.\d/,                                   // YDS
  /\b(?:WI|AI)\d/i,                          // water / alpine ice
  /\bM\d/,                                   // mixed
  /\bV\d/,                                   // bouldering
  /\b[AC][1-5]\b/,                           // aid
  /\b(?:TD|PD|AD|ED)\b/, /^\s*(?:D|F)[+-]?\s*$/, // French alpine difficulty
  /class\s*\d/i, /\d\s*(?:st|nd|rd|th)\s*class/i, // YDS class
  /\b\d(?:st|nd|rd|th)\b/,                   // a bare ordinal: "4th", "Easy 5th"
];
export function carriesClimbingGrade(raw) {
  const s = asStr(raw);
  return !!s && CLIMBING_GRADE.some((re) => re.test(s));
}

/* THE COLUMNS A DISPLAYED GRADE MAY COME FROM, in preference order, both spellings — a raw
   PostgREST row carries snake_case and `dbRouteToCamel` adds the camel aliases beside it, so one
   list serves the area browser and the route page. This is the chain that used to be written out
   THREE times — `gradeLabelRaw` in ClimbMatchCore.jsx, `rowGrade` in lib/DbAreaBrowser.jsx, and a
   third inside `climbRowItem` that only check:grade-parser's new section found. All three agreed
   on all 8,365 WA rows, which is what a hand-copy looks like before it drifts, and all three were
   wrong in the same way. */
const GRADE_SOURCES = ["rockGrade", "rock_grade", "iceGrade", "ice_grade", "alpineGrade", "alpine_grade", "grade", "commitment"];

export function gradeSources(route) {
  if (!route) return [];
  return GRADE_SOURCES.map((k) => route[k]).filter((v) => v != null && String(v).trim() !== "");
}

/* The grade a route SHOWS. Takes the first column that carries a climbing grade; if none does,
   keeps the first column there is, so a route whose record genuinely holds only a commitment grade
   still shows it rather than showing nothing. cruxGrade() then does the string-level half — the
   promotion that turns "Grade II, Class 3, glacier" into "Class 3" — so the two halves of this
   defect are fixed by one expression instead of disagreeing with each other. */
/* ONE FINAL GRADE FOR A MOUNTAIN ROUTE — the one it is filtered and sorted by.
   On mountaineering / scrambling / alpine rows the record spreads difficulty over several columns
   (rock_grade, alpine_grade, commitment, prose in `grade`), and the column chain above picked
   whichever came first: Disappointment Cleaver headlined "3rd-4th class" out of a rock_grade note
   while `grade` was unreadable and grade_num null, so the route sat outside every grade filter.
   The researched pass (audits/route-grades/) writes the route's CRUX — the hardest move, top of
   any range — into `grade` as one value on one scale, with grade_system and grade_num to match.
   When `grade` is exactly that, it IS the headline; the other columns stay as the breakdown.
   Scoped to these three disciplines because elsewhere `grade` legitimately holds the free grade
   beside a separate ice/mixed headline (an MP ice route: grade "5.7", ice_grade "WI4"). */
const FINAL_GRADE_DISCS = { mountaineering: 1, scrambling: 1, alpine: 1 };
const FINAL_GRADE = {
  class: /^Class [1-4]$/,
  yds: /^5\.(?:\d|1[0-5])(?:[a-d](?:\/[a-d])?|[+-])?$/,
  wi: /^(?:WI|AI)[1-7][+-]?$/,
};
export function finalGrade(route) {
  if (!route || !FINAL_GRADE_DISCS[route.discipline]) return "";
  const re = FINAL_GRADE[route.grade_system || route.gradeSystem];
  const g = asStr(route.grade).trim();
  return re && re.test(g) ? g : "";
}

/* AN ICE OR MIXED ROUTE HEADLINES ITS OWN SCALE (owner, 2026-12-02). The chain above reads rock_grade first, so an MP
   ice route storing a rock grade beside ice_grade "WI4+" headlined the rock grade, and a mixed line's M grade lost to
   a 5.x. Ice: the first WI/AI grade in any column. Mixed: the first M grade, else WI/AI. The other grades stay in the
   grade panel. A range keeps its top, as every other headline does. */
/* A +/- is a modifier only when no digit follows it: "WI3-4" is a range, "WI4-" a grade. */
/* The second half may repeat its letters ("AI2-AI3"): read without them it headlined "AI2-" (Early Winter Couloir, 2026-12-24). */
const ICE_TOKEN = /\b(WI|AI)\s*\d+(?:[+-](?!\s*(?:\1)?\s*\d))?(?:\s*[-–—/]\s*(?:\1)?\s*\d+(?:[+-](?!\s*\d))?)?/i;
const M_TOKEN = /\bM\s?\d{1,2}(?:[+-](?!\s*\d))?(?:\s*[-–—/]\s*\d{1,2}(?:[+-](?!\s*\d))?)?(?![\w.])/;
const ICE_SOURCES = ["iceGrade", "ice_grade", "grade", "alpineGrade", "alpine_grade", "rockGrade", "rock_grade"];
export function iceHeadline(route) {
  const d = route && route.discipline;
  if (d !== "ice" && d !== "mixed") return "";
  const vals = ICE_SOURCES.map((k) => asStr(route[k])).filter(Boolean);
  for (const re of d === "mixed" ? [M_TOKEN, ICE_TOKEN] : [ICE_TOKEN]) {
    /* The protection rating written right after that grade ("WI4 R") travels with it, as on every headline; one written after
       another grade in the same column ("5.9 R WI4") belongs to that grade. Upper case only, as PROT_TOKEN reads it (a stray
       "x" is not an X rating); "WI4 (R)" and "WI5, R" count. WI and AI read upper case whatever was typed. */
    for (const v of vals) { const m = re.exec(v); if (m) { const after = v.slice(m.index + m[0].length).match(/^\s*[,(]?\s*(PG-?13|PG|R\/X|R|X)\)?(?![\w.])/); const pr = after ? splitProtection("5.0 " + after[1]).prot : ""; const g = topOfRange(cruxGrade(m[0].replace(/\s+/g, "").replace(/([-–—/])(?:WI|AI)/i, "$1").replace(/^(wi|ai)/i, (x) => x.toUpperCase()))); return pr ? g + " " + pr : g; } }
  }
  return "";
}
/* THE GRADE TILE OF TECHNICAL STATS ON AN ICE OR MIXED ROUTE (owner note, 2026-12-24: Cassin Ridge read WI4 in the header
   and "Crux grade 5.7" below it). About 155 routes store the rock grade in `grade` beside a WI/AI/M grade in ice_grade, as
   Mountain Project does ("5.8 WI4": two scales, two facts). The header already took the ice or mixed grade, so the tile
   holds the ROCK grade, and is named that; which of the two is the crux the record does not say. "Crux grade" stays for a
   stored grade on the ice or mixed scale. Returns [label, text], or null when there is nothing to print. */
const ICE_OR_MIXED = /\b(?:WI|AI)\s*\d|\bM\s?\d/i;
/** @param {any} route @returns {[string, string] | null} */
export function iceGradeTile(route) {
  const g = route && (route.cruxGrade || route.grade) ? cruxGrade(route.cruxGrade || route.grade) : "";
  if (!g) return null;
  return [ICE_OR_MIXED.test(iceHeadline(route)) && ROCK_HEADLINE.test(g) && !ICE_OR_MIXED.test(g) ? "Rock grade" : "Crux grade", g];
}
function gradeAlone(route) {
  const fin = finalGrade(route);
  if (fin) return fin;
  const ice = iceHeadline(route);
  if (ice) return ice;
  const cands = gradeSources(route);
  for (const v of cands) if (carriesClimbingGrade(v)) return topOfRange(cruxGrade(v));
  return cands.length ? topOfRange(shortGrade(cands[0])) : "";
}
/* THE PROTECTION RATING GOES WHEREVER THE GRADE GOES, right beside it (owner, 2026-11-18: "right next to
   the grade on the list and when ever a grade is mentioned on the app"). Most routes store it ON the
   grade ("5.8 PG13") and it already travelled with it. A route that states it only as its own
   Protection fact (prot_rating) printed a bare grade in every list, pill and share line; it is
   appended here, once, so every reader of displayGrade() says the pair. Only PG13 / PG / R / X / R/X
   is appended, never twice, and never to a route with no grade to sit beside. */
export function displayGrade(route) { return withProtection(withAid(gradeAlone(route), route), route); }
/* THE AID GRADE RIDES BESIDE THE FREE GRADE, free grade first (owner, 2026-12-16: Blotter is my Spotter's
   header said "5.7" while ROUTE FACTS said only "Aid A4-"). About 1,100 routes store the free grade in
   `grade` and the aid grade only in `aid_grade`, so every list, pill and share line dropped half the
   rating; the other aid routes carry both in one string ("5.8 C1") and already read this way, as
   Mountain Project and the guidebooks write it. Appended once, before the protection rating, only to
   a ROCK headline (5.x, a class or an ordinal) that names no aid grade yet, and only when aid_grade is
   a bare grade: "A2 (original ascent)" or "A4 historically..." describes a line now climbed free.
   Bouldering, ice and mixed keep their one-scale headline; the aid grade stays in the grade panel. */
const AID_BARE = /^[AC][0-5][+-]?(?:\s*[-–—/]\s*[0-5][+-]?)?$/;
const AID_IN_TEXT = /\b[AC][0-5](?![\w.])/;
const ROCK_HEADLINE = /5\.\d|class\s*\d|\b\d(?:st|nd|rd|th)\b/i;
const OTHER_SCALE = /\b(?:WI|AI)\s?\d|\bM\s?\d|\bV\d|\bV-?easy|\bVB\b/i;
const NO_AID_HEADLINE = { bouldering: 1, ice: 1, mixed: 1 };
function withAid(text, route) {
  const g = asStr(text);
  if (!g || !route || NO_AID_HEADLINE[route.discipline] || g.endsWith("\u2026")) return g;
  const aid = asStr(route.aidGrade ?? route.aid_grade);
  if (!AID_BARE.test(aid) || AID_IN_TEXT.test(g) || !ROCK_HEADLINE.test(g) || OTHER_SCALE.test(g)) return g;
  const sp = splitProtection(g), a = topOfRange(aid);
  return sp.prot ? sp.grade + " " + a + " " + sp.prot : g + " " + a;
}

/* THE HEADER'S GRADE IS ALWAYS IN THE GRADE PANEL (same note). The route page's grade panel draws a chip
   per breakdown column (rock_grade, commitment, alpine_grade, ice_grade, aid_grade) and fell back to
   `grade` only when none was stored, so a route with grade "5.7" and aid_grade "A4-" drew one chip,
   "Aid A4-", under a header reading 5.7; ~2,050 routes did this (an aid, commitment or alpine chip and
   no free grade). Returns the [label, text] chip to draw FIRST, or null when a chip already says the
   headline. A stored chip of the headline's own scale that shows another grade is REPLACED, not joined.
   `chips` is the panel's [label, storedText] list. The text is the free grade alone: the aid grade and
   the protection rating have their own chip and their own place. */
const YDS_TOKEN = /5\.\d{1,2}(?:[a-d](?:\/[a-d])?)?[+-]?/;
/** @param {object} route @param {[string, string][]} chips @returns {[string, string, boolean] | null} */
export function headlineChip(route, chips) {
  const head = splitProtection(gradeAlone(route)).grade;
  if (!head || head.endsWith("\u2026") || !carriesClimbingGrade(head)) return null;
  let label, text;
  const y = YDS_TOKEN.exec(head);
  if (/\b(?:WI|AI)\s?\d/i.test(head)) { label = "Ice"; text = head; }
  else if (/\bM\s?\d/.test(head)) { label = "Mixed"; text = head; }
  else if (/\bV\d|\bV-?easy|\bVB\b/i.test(head)) return null;
  else if (y) { label = "Rock"; text = y[0]; }
  else if (ROCK_HEADLINE.test(head)) { label = "Rock"; text = head.replace(/\s*\b[AC][0-5][+-]?(?:\s*[-–—/]\s*[0-5][+-]?)?(?![\w.])/g, "").replace(/\s+or\s*$/i, "").trim(); }
  else return null;
  if (!text) return null;
  /* A stored chip of the headline's own scale that SHOWS something else (2026-12-16, second pass): rock_grade
     "Loose, exposed ridge climbing; ... a few moves of 5.4-5.5" drew a chip reading "Rock Loose" under a 5.5
     header, and "Class 3 with one Class 4 step-across" drew "Class 3" under Class 4 (86 mountain routes). The
     chip takes the headline (third element true) and the panel prints the stored text whole as its note. */
  const own = chips.find((c) => c[0] === label);
  if (own) return splitProtection(singleGrade(own[1], route)).grade.includes(text) ? null : [label, text, true];
  if (label === "Rock" && !y) label = "Grade";
  if (chips.some((c) => topGrade(c[1]).includes(text) || asStr(c[1]).includes(text))) return null;
  return [label, text, false];
}
/* The same rule for a surface that prints a grade it did NOT get from displayGrade() (the stored
   `grade` in a share line or a feed row, one chip of the Composite Grade panel): the text, with the
   route's rating beside it when the text does not already say one. */
export function withProtection(text, route) {
  const g = asStr(text);
  if (!g || !route || splitProtection(g).prot) return g;
  const p = splitProtection("5.0 " + asStr(route.protRating ?? route.prot_rating).trim().toUpperCase()).prot;
  return p ? g + " " + p : g;
}

/* TAKING A DISPLAYED GRADE APART. The catalog stores the protection rating on the grade ("5.8 PG13",
   "5.10b/c R", "5.10a PG13 A0"). `grade` is the text without the rating, `prot` the rating ("PG13",
   "R", "X", "R/X", "PG") or "". Capitals only and never the first word, so a grade that is nothing
   but a letter is left alone. Used where the two are drawn as separate elements side by side (the
   route header's two pills) and where a grade is compared as a VALUE (a grade ladder lookup). */
const PROT_TOKEN = /\s+(PG-?13|PG|R\/X|R|X)(?=\s|$)/;
export function splitProtection(raw) {
  const s = asStr(raw);
  const m = s ? PROT_TOKEN.exec(s) : null;
  if (!m) return { grade: s, prot: "" };
  return { grade: (s.slice(0, m.index) + s.slice(m.index + m[0].length)).trim(), prot: m[1].replace("PG-13", "PG13") };
}

/* A CLASS RANGE IS TWO GRADES, and a route is rated by ONE: its hardest move (owner, 2026-10-23:
   "3-4th class ... should be designated as 4th class cause that's the highest grade on the route,
   but there still needs to be a notice ... if it's only a few 4th class moves and mostly 3rd").
   The YDS class rates the hardest required move, and 14ers.com, Peakbagger, Mountain Project and
   theCrag all print one grade; the spread goes in words beside it. gradeNumFrom already sorts and
   filters a range by its top (maxOf), so this makes the DISPLAY say the grade the filter uses.
   Only the HEAD of a value counts ("Class 3-4 (4th-class variations)" is 3-4); a range in the
   qualifier stays prose for gradeDetail. */
const RX_CLASS_RANGE = /^(?:class\s*([1-5])\s*(?:[-–—/]|to|or)\s*(?:class\s*)?([1-5])|([1-5])(?:st|nd|rd|th)?\s*(?:[-–—/]|to|or)\s*([1-5])(?:st|nd|rd|th)?\s*class)(?![\d.])/i;
export function classRange(raw) {
  const m = shortGrade(raw).match(RX_CLASS_RANGE);
  if (!m) return null;
  const lo = +(m[1] || m[3]), hi = +(m[2] || m[4]);
  return lo < hi ? { lo, hi } : null;
}
/* THE SAME RULE ON THE OTHER SCALES (owner's note again, 2026-10-29: "I still see routes that have 2
   grades"). "V4-5", "WI3-4", "M5-6", "A2-3", "C0-1", "5.2-5.4" — ~15,700 catalog rows, nearly all
   imported boulders and ice. gradeNumFrom already files each at its TOP (maxOf), so the headline said
   two grades while the filter used one. These ranges mean something else than a class range — a
   "V4-5" is a grade between the two, or one not yet settled, not a boulder with V4 and V5 sections —
   so they take the top grade as the class ranges do but get their own notice (techRangeNote) that
   claims no composition. "5.10a/b" is NOT one: a slashed letter is the YDS scale's own in-between grade. */
// "V1/2", "5.9/10", "5.11/5.12" are ranges as well (2026-10-30); "5.10a/b" is not (no number after the slash).
const RX_TECH_RANGE = /\b(V|WI|AI|M|A|C)(\d{1,2})[+-]?\s*[-–—/]\s*(\d{1,2})(?![\d.])/g;
const RX_YDS_RANGE = /\b5\.(\d{1,2}[a-d]?)[+-]?\s*[-–—/]\s*5\.(\d{1,2}[a-d]?[+-]?)(?![\d.])/g;
const RX_YDS_SLASH_RANGE = /\b5\.(\d{1,2})[a-d]?[+-]?\s*\/\s*(\d{1,2}[a-d]?[+-]?)(?![\d.\w])/g;
function techRanges(g) {
  const out = [], s = asStr(g);
  for (const m of s.matchAll(RX_TECH_RANGE)) if (+m[2] < +m[3]) out.push({ text: m[0], top: m[1] + m[3] });
  for (const m of s.matchAll(RX_YDS_RANGE)) out.push({ text: m[0], top: "5." + m[2] });
  for (const m of s.matchAll(RX_YDS_SLASH_RANGE)) if (+m[1] < parseInt(m[2]) && parseInt(m[2]) - +m[1] <= 2) out.push({ text: m[0], top: "5." + m[2] });
  return out;
}
function topOfRange(g) {
  const r = classRange(g);
  if (r) return "Class " + r.hi;
  let s = g;
  for (const t of techRanges(g)) s = s.replace(t.text, t.top);
  return s;
}
// A grade string as ONE grade: its display head, any range in it taken at its top.
export function topGrade(raw) { return topOfRange(shortGrade(raw)); }

// The route's headline class (or null when it is not on the class scale).
function headlineClass(route) { const m = splitProtection(gradeAlone(route)).grade.match(/^Class ([1-5])$/); return m ? +m[1] : null; }

/* One grade per chip in the route page's Composite Grade: a class range shows the route's own
   headline class when the range contains it (so the chip and the header agree), else its top. */
export function singleGrade(raw, route) {
  const r = classRange(raw);
  if (!r) return topGrade(raw);
  const n = headlineClass(route);
  return "Class " + (n != null && n >= r.lo && n <= r.hi ? n : r.hi);
}

/* The notice that keeps what the range said: how much easier the rest of the route is, or that a
   harder line exists beside the standard one. Worded from the stored range alone — it says the
   easier sections EXIST, never how much of the route they are, which no column records. */
export function gradeRangeNote(route) {
  const n = headlineClass(route);
  if (n == null) return techRangeNote(route);
  let lo = null, hi = null;
  for (const v of gradeSources(route)) {
    const r = classRange(v);
    if (r) { lo = lo == null ? r.lo : Math.min(lo, r.lo); hi = hi == null ? r.hi : Math.max(hi, r.hi); }
  }
  if (lo == null) return "";
  if (hi > n) return "Graded Class " + n + " on its standard line; some sections or variations reach Class " + hi + ".";
  if (lo < n) return "Graded Class " + n + " for its hardest moves; easier sections down to Class " + lo + ".";
  return "";
}

/* The notice for a V / WI / M / aid / YDS range: what it was rated, and that the screen shows the
   harder end. Only a range whose top the headline actually shows — one left in a breakdown column
   the header does not draw from would explain a grade nobody sees. */
function techRangeNote(route) {
  const shown = displayGrade(route), seen = new Map();
  for (const v of gradeSources(route)) for (const t of techRanges(shortGrade(v))) if (shown.includes(t.top)) seen.set(t.text.replace(/\s+/g, ""), t.top);
  return [...seen].map(([text, top]) => "Rated " + text + "; shown at the harder of the two grades, " + top + ".").join(" ");
}

/* THE SAME GRADE IN OTHER SCALES (owner's note: what OpenBeta has that we lack — its grade
   conversions). Mountain Project prints a route's grade in every system on the route page; this is
   its published comparison chart, row for row: YDS -> French, UIAA, Ewbank, and Hueco V -> Font.
   Approximate by nature, so the screen says "about". British (an adjectival grade that depends on
   the protection) and South African are left out. Only a grade that IS one table row converts: a
   compound or prose grade returns nothing rather than a guess. */
const YDS_CONV = Object.fromEntries("5.0:2-,I,4 5.1:2,II,6 5.2:3,II,8 5.3:3+,III,10 5.4:4a,IV,12 5.5:4b,IV+,13 5.6:4c,V,14 5.7:5a,V+,15 5.7+:5a,V+,15 5.8-:5b,VI-,16 5.8:5b,VI-,16 5.8+:5b,VI-,16 5.9-:5c,VI,17 5.9:5c,VI,17 5.9+:5c,VI,17 5.10a:6a,VI+,18 5.10-:6a,VI+,18 5.10a/b:6a+,VI+,19 5.10b:6a+,VII-,19 5.10:6b,VII-,20 5.10b/c:6b,VII,20 5.10c:6b,VII,20 5.10+:6b+,VII+,21 5.10c/d:6b+,VII+,21 5.10d:6b+,VII+,21 5.11a:6c,VII+,22 5.11-:6c,VIII-,22 5.11a/b:6c,VIII-,23 5.11b:6c,VIII-,23 5.11:6c+,VIII-,23 5.11b/c:6c+,VIII-,23 5.11c:6c+,VIII-,24 5.11+:7a,VIII,24 5.11c/d:7a,VIII,24 5.11d:7a,VIII,24 5.12a:7a+,VIII+,25 5.12-:7a+,VIII+,25 5.12a/b:7b,VIII+,26 5.12b:7b,VIII+,26 5.12:7b+,VIII+,27 5.12b/c:7b+,IX-,27 5.12c:7b+,IX-,27 5.12+:7c,IX,28 5.12c/d:7c,IX,28 5.12d:7c,IX,28 5.13a:7c+,IX+,29 5.13-:7c+,IX+,29 5.13a/b:8a,IX+,29 5.13b:8a,IX+,29 5.13:8a,X-,29 5.13b/c:8a+,X-,29 5.13c:8a+,X-,30 5.13+:8b,X-,30 5.13c/d:8b,X,31 5.13d:8b,X,31 5.14a:8b+,X+,32 5.14-:8b+,X+,32 5.14a/b:8c,X+,33 5.14b:8c,X+,33 5.14:8c+,XI-,34 5.14b/c:8c+,XI-,34 5.14c:8c+,XI-,34 5.14+:9a,XI,35 5.14c/d:9a,XI,35 5.14d:9a,XI,35 5.15a:9a+,XI+,36 5.15-:9a+,XI+,36 5.15a/b:9a+,XII-,37 5.15b:9b,XII-,37 5.15:9b,XII,37 5.15c:9b+,XII,38 5.15+:9b+,XII+,38 5.15c/d:9c,XIII-,38 5.15d:9c,XIII-,39".split(" ").map(r => { const [k, v] = r.split(":"); return [k, v.split(",")]; }));
const V_CONV = Object.fromEntries("V0-:4- V0:4 V0+:4+ V0-1:4+ V1-:5- V1:5 V1+:5 V1-2:5 V2-:5+ V2:5+ V2+:5+ V2-3:5+ V3-:6A V3:6A V3+:6A+ V3-4:6A+ V4-:6B V4:6B V4+:6B+ V4-5:6B+ V5-:6C V5:6C V5+:6C+ V5-6:6C+ V6-:7A V6:7A V6+:7A V6-7:7A+ V7-:7A+ V7:7A+ V7+:7A+ V7-8:7B V8-:7B V8:7B V8+:7B+ V8-9:7B+ V9-:7C V9:7C V9+:7C V9-10:7C+ V10-:7C+ V10:7C+ V10+:7C+ V10-11:8A V11-:8A V11:8A V11+:8A V11-12:8A+ V12-:8A+ V12:8A+ V12+:8A+ V12-13:8B V13-:8B V13:8B V13+:8B V13-14:8B+ V14-:8B+ V14:8B+ V14+:8B+ V14-15:8C V15-:8C V15:8C V15+:8C V15-16:8C+ V16-:8C+ V16:8C+ V16+:8C+ V16-17:9A V17-:9A V17:9A".split(" ").map(r => r.split(":")));
export function gradeConversions(grade) {
  // The free grade alone converts: a protection rating or an aid grade riding beside it ("5.7 A4- R") is not part of the table row.
  const g = splitProtection(asStr(grade).trim()).grade.replace(/\s+[AC][0-5][+-]?$/, "").replace(/\s+/g, "").replace(/[–—]/g, "-");
  const y = YDS_CONV[g];
  if (y) return [["French", y[0]], ["UIAA", y[1]], ["Ewbank", y[2]]];
  const v = V_CONV[g.toUpperCase()];
  return v ? [["Font", v]] : [];
}

/* THE ROUTE FINDER'S GRADE RANGES, one per scale (0550 route_grade_fits, line for line). The offline
   finder and the area page's own list run this; the database runs the SQL. A climb passes when it
   carries a grade on at least one scale searched, every searched scale it carries is inside its range,
   and every range with a minimum is carried. So a range with no minimum is a cap: "up to Easy Snow"
   keeps a climb with no snow grade, as long as it fits another range.
   `ranges` is { yds: [lo, hi], snow: [null, 1], … }, each bound a gradeNumFrom number or null. */
const RX_COMMIT = /^\s*(?:grade\s+)?(VII|VI|IV|V|III|II|I)\b\+?(?:\s*[-/–]\s*(VII|VI|IV|V|III|II|I)\b)?/i;
/** The NCCS commitment grade a `commitment` value opens with ("III", "II-III" -> 3, "Grade IV" -> 4); prose -> null. */
export function commitmentNum(t) {
  const m = typeof t === "string" ? t.match(RX_COMMIT) : null;
  return m ? Math.max(RGRADE[m[1].toUpperCase()], m[2] ? RGRADE[m[2].toUpperCase()] : 0) : null;
}
/** The highest CLASS a Class row's label names ("Class 2-3" 3, "4th class" 4, "Easy 5th" 5), from the class patterns
    alone — gradeNumFrom's class branches without the 5.x / WI / roman branches it tries first. Used where a Class row's
    number is EMPTY (the offline fallback below, the backfill); 0555 class_grade_num is its SQL twin, line for line. */
export function classNumFrom(g) {
  if (typeof g !== "string" || !g) return null;
  const a = maxOf(g, RX_CLS, ENDS), b = maxOf(g, RX_CLS_ORD, (mm) => [parseInt(mm[1])]);
  const c = a == null ? b : b == null ? a : Math.max(a, b);
  return c != null ? c : maxOf(g, RX_ORD, (mm) => [parseInt(mm[1])]);
}
// The disciplines whose 5.x free grade lives in rock_grade_num (0550 backfill, 0555 trigger).
const FREE_GRADE_DISCS = { alpine: 1, mountaineering: 1, scrambling: 1, ice: 1, mixed: 1, aid: 1 };
const fitNum = (v) => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const ROCK_DISCS = { sport: 1, trad: 1, toprope: 1, rock: 1 };
/* The number each scale reads on a row. rock_grade_num is the 5.x free grade beside another headline
   (0550). A row saved before that column existed (a state downloaded before 0550) has no such field,
   so it falls back to the 5.x in its own grade text, on the same disciplines the server fills; and
   a Class row with no number (~280 were stored so until 0550's backfill) reads its own label. */
export function routeScaleNums(r) {
  const gs = r.grade_system;
  let gn = fitNum(r.grade_num), rk = fitNum(r.rock_grade_num);
  if (rk == null && r.rock_grade_num === undefined && gs !== "yds" && FREE_GRADE_DISCS[r.discipline]) { const t = [r.grade, r.rock_grade].find(x => typeof x === "string" && /5\.\d/.test(x)); if (t) rk = gradeNumFrom(t, "yds"); }
  if (gn == null && gs === "class" && typeof r.grade === "string") gn = fitNum(classNumFrom(r.grade));
  return {
    yds: ROCK_DISCS[r.discipline] || gs === "yds" ? gn : rk,
    class: gs === "class" ? gn : null,
    // 0689: a boulder problem graded in 5.x alone ("5.11", relabelled yds) has no V grade to read.
    v: gs === "v" || (r.discipline === "bouldering" && gs !== "yds") ? gn : null,
    wi: fitNum(r.ice_grade_num) ?? (gs === "wi" ? gn : null),
    m: fitNum(r.mixed_grade_num) ?? (gs === "m" ? gn : null),
    aid: fitNum(r.aid_grade_num) ?? (gs === "aid" ? gn : null),
    snow: fitNum(r.snow_grade_num) ?? (gs === "snow" ? gn : null),
    nccs: commitmentNum(r.commitment),
  };
}
/** Every type a climb is: its first (`discipline`) and any it also lists (`disciplines`). 0689 route_is_of is the SQL
    twin. `alpine` on a boulder problem only records that it sits high in the mountains, so it is not a type of it. */
export function routeTypes(r) {
  const d = r && r.discipline, more = r && Array.isArray(r.disciplines) ? r.disciplines.filter(x => typeof x === "string" && x !== d && !(d === "bouldering" && x === "alpine")) : [];
  return d ? [d, ...more] : more;
}
/** Is the climb any of these types? The Route finder's Discipline filter, offline and on an area page's own list. */
export function routeIsOf(r, discs) { return routeTypes(r).some(t => discs.includes(t)); }
export function routeGradeFits(r, ranges) {
  const ks = Object.keys(ranges || {});
  if (!ks.length) return true;
  const v = routeScaleNums(r);
  let carried = false;
  for (const k of ks) {
    const x = v[k], lo = fitNum(ranges[k][0]), hi = fitNum(ranges[k][1]);
    if (x == null) { if (lo != null) return false; continue; }
    carried = true;
    if ((lo != null && x < lo) || (hi != null && x > hi)) return false;
  }
  return carried;
}
