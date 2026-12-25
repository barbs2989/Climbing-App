// check:fire — the honesty invariants of the wildfire surfaces, enforced.
//
// Why this exists at all. The fire map (#714), its review fixes (#731) and the
// per-route panel (#758) were each verified by hand in a browser against live
// federal services, and every one of those runs was throwaway. What they proved is
// not the *rendering* — check:ui and check:zero cover that — it is a set of rules
// about what the screens are allowed to CLAIM. Those rules are invisible to every
// other guard in the repo, they were each broken at least once already, and a
// wildfire screen is the worst place in the app to quietly re-break them.
//
// The specific defects this locks down, all of them real and all of them shipped:
//
//   #714  `uDistMi` treated as a boolean, so every metric user was shown miles and
//         the km branch was unreachable. Nothing caught it: the prop IS read and IS
//         bound, so dead-props and refs both pass, and imperial is the default.
//   #714  `resultRecordCount` sent with no `orderByFields` while the UI said it was
//         "showing the largest" — the server returns an arbitrary OBJECTID slice, and
//         truncation is the NORMAL case on the default viewport.
//   #714  `onset` fetched and then dropped, so a Red Flag Warning starting tomorrow
//         rendered as current danger. 15 of 48 live products had a future onset.
//   #714  the perimeters query left at `where: "1=1"`, contradicting the prescribed-burn
//         exclusion two functions above it — dormant out of burn season.
//   #714  `Date.parse(z.ends || 0)` → the year 2000, so a product with no end time
//         outranked every real one and became the headline.
//   #758  near-miss: `placeholderData: prev => prev` on the per-ROUTE query, which
//         would print the previous route's fires under the current route's heading.
//
// Static on purpose. No browser, no dev server, and no calls to NIFC or NOAA — so it
// sits in `npm run build` with the other gates, cannot flake, and does not hammer a
// public federal service on every commit. What it cannot check (does the panel
// actually appear; do the numbers match reality) is what check:ui and a hand-run
// browser pass are for. This checks the rules, not the pixels.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assertCovered, readAppFile } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GUARD = "check:fire";

// The fire surfaces. Named rather than walked, because this guard is about three
// specific files and a missing one must be fatal, not a quietly shorter list —
// the #547 failure mode that guard-sources.mjs exists to prevent.
const DATA = "lib/fire.js";
const MAP = "lib/FireMap.jsx";
const PANEL = "lib/FireNearRoute.jsx";
// RouteDetail.jsx is here for reachability only. Everything above can be perfect and
// mounted nowhere — the dead-UI class this repo has already shipped (descent_text was
// populated on 1,021 routes and rendered on none). Measured: neutering the mount left
// this guard green, because every other assertion is about the panel's own contents.
const HOST = "RouteDetail.jsx";
// Since 2026-12-09 the feed readers and the rules live in the edge functions' shared folder, so
// the send-push fire-scan runs the same code as the app; lib/fire.js keeps the hooks and
// re-exports the rest. Every assertion about "lib/fire.js" reads the two as ONE text (below).
const CORE = "supabase/functions/_shared/fireData.js";
const FILES = [DATA, CORE, MAP, PANEL, HOST];

let fails = 0;
const fail = (msg) => { console.error("  FAIL  " + msg); fails++; };
const ok = (msg) => console.log("  ok    " + msg);

// Coverage first. An empty or short read makes every assertion below vacuous, and a
// vacuous pass on a safety surface is worse than no guard.
const abs = FILES.map((f) => path.join(ROOT, f));
const missing = FILES.filter((f) => !fs.existsSync(path.join(ROOT, f)));
if (missing.length) {
  console.error(`\n${GUARD} FAILED — the fire surface(s) ${missing.join(", ")} are missing.`);
  console.error("If they were renamed, update this guard; a guard cannot report green about");
  console.error("source it never read.\n");
  process.exit(1);
}
// `required` is compared as given while `files` is normalised to root-relative, so
// the required list must be relative too.
assertCovered(abs, ROOT, GUARD, FILES);
const raw = {};
for (const f of FILES) {
  raw[f] = f === HOST ? readAppFile(path.join(ROOT, f)) : fs.readFileSync(path.join(ROOT, f), "utf8"); // the page STITCHED (PR52 on)
  if (raw[f].length < 500) fail(`${f} is only ${raw[f].length} bytes — that cannot be the real file`);
}
ok(`read ${FILES.length} fire source(s), ${Object.values(raw).reduce((n, s) => n + s.length, 0)} bytes`);
// The data layer is two files; its assertions read them as one (hooks first, then the core).
if (!/export \* from "\.\.\/supabase\/functions\/_shared\/fireData\.js"/.test(raw[DATA])) fail(`${DATA} no longer re-exports ${CORE} — the app and the push fire-scan would run different rules`);
else ok(`${DATA} re-exports ${CORE}, so the app and the push fire-scan share one rule`);
if (/from\s+["'](react|@tanstack\/react-query)["']/.test(raw[CORE])) fail(`${CORE} imports React — the edge function cannot load it`);
raw[DATA] = raw[DATA] + "\n" + raw[CORE];

// Blank comments and string/template CONTENTS in one stateful pass, offsets preserved,
// so line numbers stay true and prose that merely mentions a pattern cannot trip a
// code assertion. Deliberately not a regex — the retired check:dead-flag-gates records that
// stripping comments by regex ate real code.
function blank(src) {
  const out = src.split("");
  const n = src.length;
  const wipe = (a, b) => { for (let k = a; k < b && k < n; k++) if (out[k] !== "\n") out[k] = " "; };
  let i = 0;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === "/" && d === "/") { let j = src.indexOf("\n", i); if (j < 0) j = n; wipe(i, j); i = j; }
    else if (c === "/" && d === "*") { let j = src.indexOf("*/", i + 2); j = j < 0 ? n : j + 2; wipe(i, j); i = j; }
    else if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < n && src[j] !== c) { if (src[j] === "\\") j++; j++; }
      wipe(i + 1, j); i = j + 1;
    } else i++;
  }
  return out.join("");
}
const code = {};
for (const f of FILES) code[f] = blank(raw[f]);

const lineOf = (f, idx) => raw[f].slice(0, idx).split("\n").length;

// Balanced-delimiter slice starting at the opener at `from`. Used to scope an
// assertion to one call's arguments or one function's body instead of the whole file,
// which is the difference between "this query is ordered" and "the word appears
// somewhere in this module".
function span(src, from, open = "(", close = ")") {
  let depth = 0, i = src.indexOf(open, from);
  if (i < 0) return "";
  for (let j = i; j < src.length; j++) {
    if (src[j] === open) depth++;
    else if (src[j] === close) { depth--; if (!depth) return src.slice(i, j + 1); }
  }
  return src.slice(i);
}

console.log("\n--- every capped query is ordered ---");
// A cap without an order is a silent lie: ArcGIS returns an arbitrary OBJECTID slice,
// and both UIs describe the retained rows as "the largest" / the nearest.
{
  // Calls only — `async function arcgis(...)` is the declaration and matches the same
  // pattern. The first draft flagged it as "a capped call with no order", which is the
  // guard being wrong rather than the code.
  const calls = [...code[DATA].matchAll(/\barcgis\s*\(/g)]
    .filter((m) => !/function\s+$/.test(code[DATA].slice(Math.max(0, m.index - 20), m.index)));
  if (!calls.length) fail(`${DATA}: no arcgis() calls found — the query layer has moved and this guard is blind`);
  else {
    let bad = 0;
    for (const m of calls) {
      const args = span(code[DATA], m.index);
      const capped = /\bCAP\.\w+|\b\d{2,}\s*\)\s*;?\s*$/.test(args) || /resultRecordCount/.test(code[DATA]);
      if (!capped) continue;
      if (!/orderByFields/.test(args)) {
        fail(`${DATA}:${lineOf(DATA, m.index)} an arcgis() call is capped but sends no orderByFields — the server picks arbitrarily while the UI says "the largest"`);
        bad++;
      }
    }
    if (!bad) ok(`all ${calls.length} arcgis() call(s) that are capped also order server-side`);
  }
  // resultRecordCount must actually be sent, or the cap is imaginary.
  if (!/resultRecordCount/.test(code[DATA])) fail(`${DATA}: no resultRecordCount — the caps in CAP are not applied to any request`);
  else ok("resultRecordCount is sent, so the caps are real");
}

console.log("\n--- a 200-with-error body is thrown, not returned ---");
// ArcGIS reports failure as HTTP 200 with an `error` key. Returning that as data is
// how "no fires nearby" gets rendered over a failed read.
{
  const f = code[DATA];
  if (!/body\s*&&\s*body\.error/.test(f) && !/body\.error/.test(f)) {
    fail(`${DATA}: nothing inspects body.error — an ArcGIS failure arrives as HTTP 200 and would be treated as an empty result`);
  } else {
    // Scoped to the SAME LINE, not a 200-character window. The window version passed
    // an injection that deleted this throw entirely, because the next statement's own
    // `throw` sat inside the window — the guard confirmed a throw existed, just not
    // this one. Fails closed if someone splits the statement across lines, and the
    // message says why.
    const at = f.indexOf("body.error");
    const lineStart = f.lastIndexOf("\n", at) + 1;
    let lineEnd = f.indexOf("\n", at); if (lineEnd < 0) lineEnd = f.length;
    const stmt = f.slice(lineStart, lineEnd);
    if (!/throw/.test(stmt)) fail(`${DATA}:${lineOf(DATA, at)} body.error is inspected but this line does not throw — an ArcGIS failure must not fall through as data (keep the throw on the same line as the test)`);
    else ok("an ArcGIS error body throws on the spot");
  }
  if (!/Array\.isArray\(body\.features\)/.test(f)) fail(`${DATA}: the response shape is not validated, so a changed payload would read as zero features`);
  else ok("a non-array features payload throws rather than reading as zero fires");
}

console.log("\n--- prescribed burns stay excluded on BOTH layers ---");
{
  if (/where:\s*["']1=1["']/.test(raw[DATA])) fail(`${DATA}: a query still uses where "1=1" — prescribed burns would draw as wildfires`);
  else ok('no query uses where "1=1"');
  const wf = (code[DATA].match(/IncidentTypeCategory='WF'/g) || []).length;
  // Points and perimeters both need it; the raw source carries the string, so count there.
  const wfRaw = (raw[DATA].match(/IncidentTypeCategory='WF'/g) || []).length;
  if (wfRaw < 2) fail(`${DATA}: IncidentTypeCategory='WF' appears ${wfRaw} time(s) — the points and the perimeters layer must BOTH filter it`);
  else ok(`both incident and perimeter queries filter to wildfires (${wfRaw} occurrences)`);
  void wf;
}

console.log("\n--- uDistMi is called, never truthiness-tested ---");
// It is a formatter function, so `uDistMi ? x+" mi" : x+" km"` is always truthy and
// pins every user to imperial. `uDistMi ? uDistMi(x) : fallback` is the legitimate
// presence check and is allowed.
for (const f of [MAP, PANEL]) {
  const hits = [...code[f].matchAll(/uDistMi\s*\?/g)].filter((m) => !/^\s*\?\s*uDistMi\s*\(/.test(code[f].slice(m.index + "uDistMi".length, m.index + 40)));
  if (hits.length) {
    for (const h of hits) fail(`${f}:${lineOf(f, h.index)} uDistMi is used as a boolean — it is a formatter, so this branch is always taken and metric users see "mi"`);
  } else if (!/uDistMi\s*\(/.test(code[f])) {
    fail(`${f}: uDistMi is never called — distances here are not unit-aware`);
  } else {
    ok(`${f}: uDistMi is called, not branched on`);
  }
}

console.log("\n--- the per-route query never carries the previous route's answer ---");
// placeholderData is correct for the map's viewport queries (it stops a pan blinking)
// and catastrophic for a per-route query, where the key IS the route's coordinate.
// Both per-route reads: the fires near the climb, and (2026-12-02) the fire weather over it.
for (const [hook, what] of [["useFiresNear", "fires list"], ["useFireWeatherAt", "Red Flag Warning"]]) {
  const at = code[DATA].indexOf("export function " + hook + "(");
  if (at < 0) fail(`${DATA}: ${hook} is gone — the per-route panel has no ${what} query`);
  else {
    const body = span(code[DATA], code[DATA].indexOf("{", at), "{", "}");
    if (/placeholderData|keepPreviousData/.test(body)) {
      fail(`${DATA}:${lineOf(DATA, at)} ${hook} carries placeholderData — switching routes would show the PREVIOUS route's ${what} under this route's heading`);
    } else ok(`${hook} has no placeholderData, so a route switch cannot show a stale ${what}`);
  }
}

console.log("\n--- a future-onset product is not presented as current ---");
{
  if (!/export function zoneInEffect/.test(code[DATA])) fail(`${DATA}: zoneInEffect is gone — onset is no longer consulted, so a warning starting tomorrow reads as current danger`);
  else ok("zoneInEffect exists");
  if (!/\bstarts\s*:/.test(code[DATA])) fail(`${DATA}: fire-weather rows no longer carry an onset (\`starts\`), so in-effect cannot be distinguished from upcoming`);
  else ok("fire-weather rows carry their onset");
  // Scoped to the DRAWING effect, not the whole file. Mere presence passed an
  // injection that neutered the draw (`const live = true`) while leaving the
  // in-effect/upcoming split intact — so the banner still separated them and the map
  // drew a warning starting tomorrow exactly like one you are standing in.
  {
    const at = code[MAP].search(/grp\s*=\s*wxRef\.current/);
    if (at < 0) fail(`${MAP}: the fire-weather drawing effect is gone (no wxRef.current) — this guard can no longer see how zones are drawn`);
    else {
      const eff = code[MAP].slice(at, at + 1600);
      if (!/zoneInEffect\s*\(/.test(eff)) {
        fail(`${MAP}:${lineOf(MAP, at)} the fire-weather drawing effect does not call zoneInEffect — it would draw a product issued for LATER identically to one in effect now`);
      } else ok(`${MAP}: the drawing effect distinguishes in-effect from upcoming`);
    }
  }
  if (!/zoneInEffect\s*\(/.test(code[MAP])) fail(`${MAP}: zoneInEffect is never called`);
  else ok(`${MAP} calls zoneInEffect`);
  // The end-time sort fallback must not be 0: `Date.parse(x || 0)` stringifies null to
  // "0" and parses as the year 2000, so a product with no end time sorts first.
  const badSort = [...code[MAP].matchAll(/Date\.parse\(\s*\w+(?:\.\w+)*\s*\|\|\s*0\s*\)/g)];
  if (badSort.length) fail(`${MAP}:${lineOf(MAP, badSort[0].index)} Date.parse(x || 0) parses as the year 2000 — a product with no end time will outrank every real one`);
  else ok("no Date.parse(x || 0) fallback");
}

console.log("\n--- an empty result and a failed read cannot render alike ---");

// The PANEL answers this differently from the MAP since it became alert-only, and the
// difference is the point rather than an exemption. A map is a surface you OPENED to ask
// the question, so it owes you an answer and says "no active wildfires". The route panel
// is one section of a Safety tab you opened for other reasons, so on the ~all routes with
// nothing burning nearby it renders nothing at all.
//
// That silence is only honest while a failed read is LOUD. If the error branch were ever
// deleted, a dead federal service and a clean forecast would both render as an absent
// section — the precise "an empty result and a failed read render alike" defect this
// whole block exists to forbid, arrived at from the opposite direction. So the panel gets
// the same ordering rule, asserted against its `return null` instead of against a claim:
// the no-fires branch must return null, and must sit after both an error branch and a
// read of the query's .data.
{
  const s = raw[PANEL];
  const b = blank(s);
  // Since 2026-12-02 the panel also opens for FIRE WEATHER over the climb, so the silent branch
  // is `if (!fires.length && !wx) return null;` — empty only when BOTH reads found nothing.
  const nullAt = b.search(/if\s*\(\s*!\s*fires\.length\s*(?:&&\s*!\s*wx\s*)?\)\s*return\s+null\s*;/);
  const wxErrAt = b.search(/\bwq\.error\b/);
  const claim = s.match(/No active wildfire[^"'<]*/);
  if (claim) {
    fail(`${PANEL}:${lineOf(PANEL, s.indexOf(claim[0]))} the panel makes an affirmative "no wildfires" claim again — it is alert-only, so an empty result must render nothing`);
  } else if (nullAt < 0) {
    fail(`${PANEL}: the no-fires branch is not \`if (!fires.length) return null;\` — this guard cannot see how an empty result renders, so it cannot tell it apart from a failed read`);
  } else {
    ok(`${PANEL}: an empty result renders nothing (alert-only), not a "no wildfires" claim`);
    const errAt = b.search(/\.error\b/);
    const dataAt = b.search(/\.data\b/);
    if (!/not a report that nothing is burning/.test(s)) {
      fail(`${PANEL}: the error copy is gone — with no empty state left, a failed read would render an absent section exactly like a clean one`);
    } else if (errAt < 0 || errAt > nullAt) {
      fail(`${PANEL}:${lineOf(PANEL, nullAt)} the silent empty branch is not preceded by an error branch — a failed fetch would fall through to rendering nothing`);
    } else if (dataAt < 0 || dataAt > nullAt) {
      fail(`${PANEL}:${lineOf(PANEL, nullAt)} the silent empty branch is not preceded by a read of the query's .data — it cannot know the query settled`);
    } else if (/useFireWeatherAt/.test(b) && (wxErrAt < 0 || wxErrAt > nullAt)) {
      // The fire-weather read is the panel's SECOND query. If its error is not read before the
      // silent branch, a failed warning lookup beside a fire lookup that found nothing renders
      // an absent panel: "no Red Flag Warning here", said by a read that never answered.
      fail(`${PANEL}:${lineOf(PANEL, nullAt)} the silent empty branch is not preceded by the fire-weather read's error (wq.error) — a failed warning lookup would render as no warning`);
    } else if (/useFireWeatherAt/.test(b) && !/not a report that no warning is in effect/.test(s)) {
      fail(`${PANEL}: the fire-weather error copy is gone — a failed warning lookup must say it is not a report that no warning is in effect`);
    } else {
      ok(`${PANEL}: the silent empty branch sits after both an error branch (line ${lineOf(PANEL, errAt)}) and a .data read (line ${lineOf(PANEL, dataAt)})`);
    }
    // The loading branch is load-bearing for the same reason, and it is also the anchor
    // check:bare matches to prove the panel is mounted on the Safety tab at all — under
    // renderToStaticMarkup no effect runs, so "checking" is the only thing it can ever see.
    if (!/Checking federal fire reports/.test(s)) {
      fail(`${PANEL}: the loading line is gone — an in-flight query would render as an absent section, and check:bare loses its only anchor for this panel`);
    } else ok(`${PANEL}: an in-flight query still renders its checking line`);
  }
}

for (const f of [MAP]) {
  const s = raw[f];
  // The affirmative "nothing is burning" claim...
  const claim = s.match(/No active wildfire[^"'<]*/);
  if (!claim) { fail(`${f}: the empty state copy is gone — check the claim is still gated, then update this guard`); continue; }
  // ...must be accompanied by an error branch that says the opposite explicitly.
  if (!/not a report that nothing is burning/.test(s)) {
    fail(`${f}: there is an empty state but no error copy denying it — a failed fetch would read as "nothing is burning"`);
  } else ok(`${f}: the empty state is paired with an explicit "this is not a report that nothing is burning"`);
  // And it must be reachable only once a query has actually returned. Checked by
  // ORDER, not proximity: the panel gates with early returns 40 lines above the claim,
  // so a "look at the preceding 600 characters" heuristic reported a real gate as
  // missing. What matters is that both an error branch and a `.data` read come BEFORE
  // the claim in source order — whether by early return or inline condition.
  const at = s.indexOf(claim[0]);
  const b = blank(s);
  const errAt = b.search(/\.error\b/);
  const dataAt = b.search(/\.data\b/);
  if (errAt < 0 || errAt > at) {
    fail(`${f}:${lineOf(f, at)} the empty state is not preceded by an error branch — a failed fetch would fall through to "no fires"`);
  } else if (dataAt < 0 || dataAt > at) {
    fail(`${f}:${lineOf(f, at)} the empty state is not preceded by a read of the query's .data — it cannot know the query settled`);
  } else ok(`${f}: the empty state sits after both an error branch (line ${lineOf(f, errAt)}) and a .data read (line ${lineOf(f, dataAt)})`);
}

console.log("\n--- the closure limitation is stated on every fire surface ---");
// There is no national closures API. Both surfaces must say so, because a quiet map
// or a quiet panel is what would otherwise imply an open trailhead.
for (const f of [MAP, PANEL]) {
  if (!/does not show closures/i.test(raw[f])) fail(`${f}: the closure caveat is missing — silence here implies the road is open`);
  else ok(`${f} states that it does not show closures`);
}
// And the per-route panel must say what its distances are measured to.
if (!/reported point of origin/i.test(raw[PANEL])) {
  fail(`${PANEL}: the origin-vs-edge caveat is missing — a 138,000-acre fire's edge can be far closer than its reported origin`);
} else ok(`${PANEL} says its distances are to the reported point of origin`);

console.log("\n--- unreported containment is never flattered ---");
{
  const at = code[DATA].indexOf("export function fireLevel");
  if (at < 0) fail(`${DATA}: fireLevel is gone — containment no longer drives severity`);
  else {
    const body = span(code[DATA], code[DATA].indexOf("{", at), "{", "}");
    // A null containment must fall through to "active", never to contained/partial.
    if (!/c\s*!=\s*null/.test(body)) fail(`${DATA}:${lineOf(DATA, at)} fireLevel does not distinguish an unreported containment from a real one`);
    else ok("fireLevel treats unreported containment as uncontained");
  }
  if (!/containment not reported/.test(raw[DATA])) fail(`${DATA}: a missing containment figure is no longer stated as missing`);
  else ok("a missing containment figure is stated, not printed as 0%");
  if (!/size not reported/.test(raw[DATA])) fail(`${DATA}: a missing acreage is no longer stated as missing`);
  else ok("a missing acreage is stated, not printed as 0");
}

console.log("\n--- the panel is actually reachable, on every route ---");
// #769 moved the panel to the Safety tab, which is the right home for a hazard. It briefly
// needed a complementary Overview mount, because `showSafety` was CONTENT-gated and a bare
// crag route — 99.5% of the catalog — was offered no Safety tab at all. #776 removed that
// gate instead: the Safety tab is now offered on every route, so there is ONE mount and the
// fallback is gone.
//
// That makes the tab gate itself load-bearing, and it is asserted here for that reason. If
// anyone re-gates "safety" in the tab strip, the panel does not merely move — it becomes
// unreachable for almost every route in the app, with no fallback left to catch it. That is
// #655's exact shape (the right content behind a tab those very routes never see), and it
// would otherwise be a one-token change in a filter expression nobody would connect to fires.
{
  // RAW, not blanked. The sub-tab branches are `tab==="safety"?` — the discriminator is
  // a STRING LITERAL, and the blanker wipes string contents, so in blanked source every
  // branch collapses to `tab===""` and they become indistinguishable. (First run failed
  // with "gone blind" for exactly that reason.) Requiring the `?` keeps prose from
  // matching, and RouteDetail's own comments about the Safety tab do not contain it.
  const h = raw[HOST];
  if (!/\bFireNearRoute\b/.test(h)) {
    fail(`${HOST}: FireNearRoute is never referenced — the per-route fire panel exists but is mounted nowhere`);
  } else {
    // The element is built once and rendered by name, so look for the rendered symbol
    // rather than the JSX tag.
    /* THE NEAREST PRECEDING IIFE, NOT THE FIRST ONE IN THE FILE. This was a lazy match from the
       first `const X = (function () {` to `<FireNearRoute`, so ANY IIFE-assigned const added
       earlier in a 480,000-character file silently became the symbol this guard hunts for. That
       happened: a `const _avyNote=(function(){…})()` in the avalanche panel made it look for
       `{_avyNote}` on the Safety tab and report the fire panel as unmounted — accusing correct
       code, which is the direction that teaches people to ignore a guard. Search backwards from
       the tag instead, so the binding found is the one that actually builds it. */
    /* The FIRST occurrence of the tag is inside a COMMENT that explains this very hazard, so
       anchoring on it looked backwards from the wrong place. Take the first occurrence that is
       not inside a block comment, then the nearest preceding IIFE binding — the one that actually
       builds the element rather than the first in a 480,000-character file. */
    const realTagAt = (() => {
      for (const m of h.matchAll(/<FireNearRoute/g)) {
        const open = h.lastIndexOf("/*", m.index), close = h.lastIndexOf("*/", m.index);
        if (open === -1 || close > open) return m.index;   // not inside a block comment
      }
      return -1;
    })();
    const before = realTagAt >= 0 ? h.slice(0, realTagAt) : "";
    const iifes = [...before.matchAll(/const\s+(\w+)\s*=\s*\(function\s*\(\)\s*\{/g)];
    const el = iifes.length ? iifes[iifes.length - 1][1] : null;
    const sym = el || "FireNearRoute";
    /* SKIP BLOCK COMMENTS, exactly as realTagAt above already does for the tag — this locator
       did not, and that asymmetry is a latent false FAILURE rather than a false pass. A comment
       explaining this area naturally quotes the branch it is about (`{tab==="safety"?<div>…`),
       and because it sits ABOVE the code it explains, a raw search returns the PROSE; the segment
       taken from there holds no mount and the guard reports the fire panel as missing from a tab
       it is plainly on. Met for real when a comment was added above the Safety branch. Same rule
       check:ci-cancel states from the other side: a guard must not fail on documentation. */
    const firstOutsideComment = (re) => {
      for (const m of h.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"))) {
        const open = h.lastIndexOf("/*", m.index), close = h.lastIndexOf("*/", m.index);
        if (open === -1 || close > open) return m.index;   // not inside a block comment
      }
      return -1;
    };
    const safetyAt = firstOutsideComment(/tab===["']safety["']\s*\?/);
    const overviewAt = firstOutsideComment(/tab===["']overview["']\s*\?/);
    if (safetyAt < 0 || overviewAt < 0) {
      fail(`${HOST}: could not find both the safety and overview sub-tab branches — this reachability check has gone blind`);
    } else {
      // Scope each check to its own branch: from that branch to the start of the next one.
      const bounds = [safetyAt, overviewAt].sort((a, b) => a - b);
      const seg = (start) => h.slice(start, bounds.find(b => b > start) ?? Math.min(h.length, start + 30000));
      const inSafety = new RegExp("\\{\\s*" + sym + "\\s*\\}").test(seg(safetyAt));
      // Strip JSX comments before looking for a second mount: the Overview branch OPENS with a
      // `{/* … see fireEl above … */}` note explaining where the panel went, and a naive search
      // for the symbol would report that prose as a mount. Then match any single-brace expression
      // containing it, so a restored `{showSafety?null:fireEl}` is caught as well as a bare one.
      const ovSeg = seg(overviewAt).replace(/\{\s*\/\*[^]*?\*\/\s*\}/g, " ");
      const inOverview = new RegExp("\\{[^{}]*\\b" + sym + "\\b").test(ovSeg);

      if (!inSafety) fail(`${HOST}: the fire panel is not rendered on the Safety tab — that is its home (#769)`);
      else ok("the fire panel renders on the Safety tab");

      // One mount, not two. The old Overview fallback would now double-render the hazard box.
      if (inOverview) fail(`${HOST}: the fire panel is ALSO mounted on Overview — every route has a Safety tab now (#776), so this renders the hazard box twice`);
      else ok("the fire panel is mounted once, on Safety, with no leftover Overview copy");

      // And the tab that holds it is offered unconditionally. Scope this to the tab strip's own
      // filter callback — the word "safety" appears all over this file, so a file-wide search
      // would be satisfied by prose, and `showPlan` legitimately lives in the same expression.
      // Lazy `[^]*?`, not `[^\]]*`: every entry in that array ends with a `]` of its own, so a
      // negated-] class stops at the first one and the match never reaches the filter.
      //
      // The anchor deliberately does NOT require Safety to be the array's LAST entry. It used to
      // (`…["safety","Safety"]\s*\]\s*\.filter`), and reordering the strip to
      // Overview/Plan/Reports/Safety/Partners/Photos made this gate go blind — a presentation
      // change silently disabling a safety-reachability check is exactly the failure the "gone
      // blind" branch exists to prevent, so the anchor keys on the array's opener and its
      // `.filter(` instead, and Safety's PRESENCE is asserted separately below. Tab order is
      // free to change; the Safety tab existing and being ungated is not.
      const strip = h.match(/\[\s*\["overview","Overview"\][^]*?\]\s*\.filter\(([^)]*)\)/);
      if (!strip) {
        fail(`${HOST}: could not find the route sub-tab strip and its filter — this gate check has gone blind`);
      } else if (!/\["safety","Safety"\]/.test(strip[0])) {
        fail(`${HOST}: the Safety tab is no longer in the sub-tab strip at all — the fire panel's only mount is unreachable`);
      } else if (/safety/.test(strip[1])) {
        fail(`${HOST}: the Safety tab is gated again (${strip[1].trim().slice(0, 80)}) — the fire panel has no fallback since #776, so gating that tab makes it unreachable for the 99.5% of routes with no safety data of their own. #655's shape.`);
      } else {
        ok("the Safety tab is offered on every route, so the single mount is reachable everywhere");
      }
    }
  }
}

console.log("\n--- the offline path stays honest ---");
// main.jsx sets networkMode "always" globally, which is what turns an offline device
// into an error instead of React Query's paused no-data-no-error limbo. fire.js must
// not opt back out of it.
if (/networkMode\s*:\s*["']online["']/.test(code[DATA])) {
  fail(`${DATA}: networkMode "online" reintroduces paused queries — no data and no error, which every empty branch reads as "no fires"`);
} else ok('no query opts back into networkMode "online"');

// ── WHICH fires the route panel lists (owner note 2026-11-26: "we may be showing fires that are
// too far away to even be of anything of concern"). Before, every wildfire whose ORIGIN lay within
// 80 km was listed, a 0.1-acre start or a 100%-contained fire 49 miles off included. The rule is now
// one pair of functions in lib/fire.js; this runs them on concrete fires, and checks the panel
// filters through them, so the rule cannot drift back to "anything in the circle".
{
  const p = raw[PANEL];
  if (!/\.filter\(\s*fireMatters\s*\)/.test(p)) fail(`${PANEL}: the fire list is not filtered through fireMatters — every fire in the query circle would be listed again, however small, contained or far`);
  else ok(`${PANEL}: the list is filtered through fireMatters`);
  if (!/\.filter\(\s*fireIsClose\s*\)/.test(p)) fail(`${PANEL}: the red "Active fire nearby" state does not come from fireIsClose`);
  else ok(`${PANEL}: red comes from fireIsClose`);
  const F = await import(pathToFileURL(path.join(ROOT, DATA)).href);
  const at = (originMi, acres, contained) => ({ originMi, acres, contained });
  const cases = [
    [at(3, null, null), true, true, "a new fire with no size yet, 3 mi off"],
    [at(8, 0.5, null), false, false, "a half-acre start 8 mi off"],
    [at(12, 50, 10), false, false, "a 50-acre fire 12 mi off"],
    [at(20, 5000, 20), true, false, "a 5,000-acre fire 20 mi off"],
    [at(40, 100000, 5), true, false, "a 100,000-acre fire whose origin is 40 mi off (edge ~33)"],
    [at(49, 20000, 0), false, false, "a 20,000-acre fire 49 mi off"],
    [at(6, 30000, 100), false, false, "a 100%-contained fire 6 mi off"],
    [at(14, 100000, 30), true, true, "a 100,000-acre fire 14 mi off (edge ~7)"],
    [at(9, 800, 60), true, false, "an 800-acre fire, 60% contained, 9 mi off (listed, not red)"],
  ];
  for (const [f, show, red, what] of cases) {
    const s = F.fireMatters(f), r = s && F.fireIsClose(f);
    if (s !== show || r !== red) fail(`${DATA}: ${what}: listed=${s} red=${r}, expected listed=${show} red=${red}`);
  }
  if (!fails) ok(`${DATA}: fireMatters/fireIsClose decide ${cases.length} concrete fires as the rule says`);
  // STILL BURNING (owner, 2026-12-25: the map drew last summer's fires "in places where it's winter"). Real records from
  // that day's feed, judged on that day; and every surface has to ask.
  {
    const xmas = Date.parse("2026-12-25T18:00:00Z"), d = n => xmas - n * 86400000;
    const wcases = [
      [{ contained: 100, discovered: d(176), reported: d(8) }, false, "Luna, WA: 100% contained, found in July"],
      [{ contained: 0, discovered: d(123), reported: d(11) }, false, "Garda Falls, WA: 0% on file, no crew report in 11 days"],
      [{ contained: null, discovered: d(154), reported: d(142) }, false, "5-4, CA: never closed out"],
      [{ contained: 100, discovered: d(4), reported: d(4) }, false, "a new fire already 100% contained"],
      [{ contained: 96, discovered: d(179), reported: d(3) }, true, "Aspen Acres, CO: crews reported 3 days ago"],
      [{ contained: null, discovered: d(1), reported: null }, true, "a winter fire found yesterday"],
      [{ contained: null, discovered: null, reported: null }, false, "no date at all"],
    ];
    let wrong = 0;
    for (const [f, want, what] of wcases) if (F.fireIsCurrent(f, xmas) !== want) { wrong++; fail(`${DATA}: fireIsCurrent — ${what}: ${!want}, expected ${want}`); }
    if (!wrong) ok(`${DATA}: fireIsCurrent decides ${wcases.length} winter records as the rule says`);
    if (!/\.filter\(\s*f\s*=>\s*fireIsCurrent\(f\)\s*\)/.test(p)) fail(`${PANEL}: fires that are out are not left off the route panel (fireIsCurrent)`);
    const m = raw[MAP];
    for (const v of ["allFires", "allPerims"]) if (!new RegExp("showOld \\? " + v + " : " + v + "\\.filter\\(f => fireIsCurrent\\(f\\)\\)").test(m)) fail(`${MAP}: ${v} is drawn without fireIsCurrent — last summer's fires come back in winter`);
    if (!/older fires? in view/.test(m) || !/setShowOld/.test(m)) fail(`${MAP}: hidden older fires are not counted on screen with a way to show them`);
    if (!/fireNearPlace\(f, span\)/.test(m) || !/useFiresNear\(/.test(m)) fail(`${MAP}: "near" is not the shared distance rule over its own distance query`);
    // A range is one point in the catalog: a fire in it, 28 mi from that point, is near it and not near a crag there.
    const wide = { originMi: 28, acres: 60, contained: null };
    if (!F.fireNearPlace(wide, 25) || F.fireNearPlace(wide)) fail(`${DATA}: fireNearPlace does not measure from a wide place's edge`);
  }
  // The query must reach every fire the rule can list: the widest reach plus a million-acre radius.
  const widest = Math.max(...F.FIRE_REACH_MI.map(r => r[1]));
  const needKm = (widest + F.fireRadiusMi(1e6)) * 1.609344;
  if (F.NEAR_ROUTE_KM < needKm) fail(`${DATA}: NEAR_ROUTE_KM ${F.NEAR_ROUTE_KM} km cannot reach a large fire the rule lists (needs ${Math.ceil(needKm)} km)`);
  else ok(`${DATA}: the ${F.NEAR_ROUTE_KM} km query reaches every fire the ${widest} mi rule can list`);
}

console.log("\n--- objective alerts fire on the RED cases only, and never on a read that did not answer ---");
// 2026-12-09: Home's Notifications say when a saved objective has fire trouble (fireAlertsFor in
// lib/fire.js, wired as _fireNotifs in ClimbMatch.jsx). Only what the route panel paints red: an
// uncontained fire close by, or a Red Flag WARNING in effect now. A watch, a warning issued for
// later, a farther or contained fire, and a read with no answer (null) make no alert.
{
  const F = await import(pathToFileURL(path.join(ROOT, DATA)).href);
  const now = Date.parse("2026-08-10T18:00:00Z"), H = 3600e3;
  const place = { key: "47.5,-121.0", lat: 47.5, lng: -121.0, routes: [{ id: "r1", name: "A Route" }] };
  // `daysAgo` is when the fire was discovered (default yesterday). An ALERT needs a CURRENT fire (fireIsCurrent):
  // discovered in the last FIRE_ALERT_FRESH_DAYS, or with a crew report in the last FIRE_REPORT_DAYS.
  const fire = (id, originMi, acres, contained, daysAgo = 1, reportedAgo = null) => ({ id, name: id, originMi, acres, contained, discovered: now - daysAgo * 24 * H, reported: reportedAgo == null ? null : now - reportedAgo * 24 * H });
  const zone = (kind, startsIn, endsIn) => ({ kind, label: kind === "warning" ? "Red Flag Warning" : "Fire Weather Watch", starts: new Date(now + startsIn * H).toISOString(), ends: new Date(now + endsIn * H).toISOString(), url: "u-" + kind + startsIn, eventKey: "KSEW.FW." + (kind === "warning" ? "W" : "A") + ".00" + (40 + startsIn) });
  const kinds = r => F.fireAlertsFor([{ place, ...r }], now).map(a => a.kind).sort().join(",");
  const acases = [
    [{ fires: [fire("near", 3, null, null)], zones: [] }, "fire", "an uncontained new fire 3 mi off"],
    [{ fires: [fire("far", 20, 5000, 20)], zones: [] }, "", "a fire the panel LISTS but does not paint red (5,000 acres, 20 mi)"],
    [{ fires: [fire("done", 4, 3000, 100)], zones: [] }, "", "a contained fire 4 mi off"],
    [{ fires: [fire("stale", 2, 0.3, null, 19)], zones: [] }, "", "a fire found 19 days ago that reports NO containment (a record never closed out)"],
    [{ fires: [fire("old-but-worked", 3, 5000, 20, 60, 1)], zones: [] }, "fire", "a 60-day-old fire whose crews reported yesterday, 20% contained"],
    [{ fires: [fire("winter", 3, 400, 0, 123, 11)], zones: [] }, "", "a 123-day-old fire still on file at 0%, last crew report 11 days ago (Garda Falls, seen 2026-12-25)"],
    [{ fires: [fire("no-date", 3, 50, null, NaN)], zones: [] }, "", "an unreported fire with no discovery date"],
    [{ fires: [fire("unlisted", 7, null, null, 1)], zones: [] }, "", "a fresh fire of unknown size 7 mi off — red by distance, but the panel does not LIST it (5 mi reach)"],
    [{ fires: [], zones: [zone("warning", -1, 6)] }, "rfw", "a Red Flag Warning in effect now"],
    [{ fires: [], zones: [zone("warning", 10, 20)] }, "", "a Red Flag Warning issued for later"],
    [{ fires: [], zones: [zone("watch", -1, 6)] }, "", "a Fire Weather Watch in effect"],
    [{ fires: null, zones: null }, "", "two reads that did not answer"],
    [{ fires: [fire("near", 3, null, null)], zones: [zone("warning", -1, 6), zone("warning", -2, 3)] }, "fire,rfw,rfw", "a close fire AND two DIFFERENT warnings (two events): one alert each"],
  ];
  let bad = 0;
  for (const [r, want, what] of acases) { const got = kinds(r); if (got !== want) { bad++; fail(`${DATA}: fireAlertsFor — ${what}: alerts "${got}", expected "${want}"`); } }
  if (!bad) ok(`${DATA}: fireAlertsFor decides ${acases.length} concrete cases as the rule says`);
  // One alert per EVENT across all of a climber's places (review 2026-12-09: a warning over twelve peaks was twelve pushes),
  // named for the nearest objective and counting the rest; an id that survives an update; an ended warning is over.
  const placeB = { key: "47.9,-121.4", lat: 47.9, lng: -121.4, routes: [{ id: "r2", name: "B Route" }, { id: "r3", name: "C Route" }] };
  const w = zone("warning", -1, 6);
  const both = F.fireAlertsFor([{ place, fires: [], zones: [w] }, { place: placeB, fires: [], zones: [{ ...w, url: "other-url" }] }], now);
  if (both.length !== 1 || both[0].place.routes.length !== 3) fail(`${DATA}: one warning over two places made ${both.length} alert(s) naming ${both[0] && both[0].place.routes.length} route(s) — expected ONE alert counting all 3 objectives`);
  else ok(`${DATA}: one warning over several places is ONE alert, counting every objective it covers`);
  const fNear = fire("F9", 2, null, null), fFar = { ...fire("F9", 4, null, null) };
  const nearFirst = F.fireAlertsFor([{ place: placeB, fires: [fFar], zones: [] }, { place, fires: [fNear], zones: [] }], now);
  if (nearFirst.length !== 1 || nearFirst[0].place.routes[0].id !== "r1" || nearFirst[0].fire.originMi !== 2) fail(`${DATA}: one fire near two places is not ONE alert named for the NEAREST objective (${JSON.stringify(nearFirst.map(a => [a.place.routes[0].id, a.fire.originMi]))})`);
  else ok(`${DATA}: one fire near several places is ONE alert, named for the nearest objective at its distance`);
  const upd = F.fireAlertsFor([{ place, fires: [], zones: [{ ...w, starts: new Date(now + 20 * H).toISOString(), ends: new Date(now + 30 * H).toISOString(), url: "updated" }] }], now + 22 * H);
  if (!upd.length || upd[0].id !== both[0].id) fail(`${DATA}: an update to the same warning (new URL, onset the next day) changed its id ${both[0] && both[0].id} -> ${upd[0] && upd[0].id} — the phone would buzz again`);
  else ok(`${DATA}: a warning keeps its id through an update that crosses midnight (VTEC event, not onset)`);
  const ended = F.fireAlertsFor([{ place, fires: [], zones: [zone("warning", -8, -1)] }], now);
  if (ended.length) fail(`${DATA}: a warning whose end has passed still alerts`);
  else ok(`${DATA}: a warning past its end makes no alert`);
  // Places: objectives on one spot share ONE pair of requests, and the count is capped.
  const objs = [{ id: "a", name: "A", lat: 47.501, lng: -121.001 }, { id: "b", name: "B", lat: 47.502, lng: -121.002 }, { id: "c", name: "C", lat: 46.8, lng: -121.7 }, { id: "x", name: "no coordinate" }];
  const ps = F.firePlaces(objs);
  if (ps.length !== 2 || !ps.some(p => p.routes.length === 2)) fail(`${DATA}: firePlaces grouped ${objs.length} objectives into ${ps.length} places (${ps.map(p => p.routes.length).join("/")}), expected 2 places with 2 + 1 routes`);
  else ok(`${DATA}: firePlaces groups objectives on one spot into one place, and skips one with no coordinate`);
  const many = Array.from({ length: 40 }, (_, i) => ({ id: "m" + i, name: "M", lat: 40 + i * 0.2, lng: -110 }));
  if (F.firePlaces(many).length !== F.FIRE_ALERT_PLACES) fail(`${DATA}: firePlaces is not capped at FIRE_ALERT_PLACES (${F.FIRE_ALERT_PLACES})`);
  else ok(`${DATA}: firePlaces caps the reads at ${F.FIRE_ALERT_PLACES} places`);
  // Wiring: App derives the rows through the hook, under the Objectives switch, and fetches nothing when muted.
  const app = fs.readFileSync(path.join(ROOT, "ClimbMatch.jsx"), "utf8");
  if (!/useObjectiveFireAlerts\(\s*_firePlaces\s*,[^;]*notifPrefs\.objectives\s*!==\s*false/.test(app)) fail(`ClimbMatch.jsx: useObjectiveFireAlerts is not gated on the Objectives switch — a muted alert would still fetch, or the alerts are gone`);
  else ok("ClimbMatch.jsx: objective fire alerts are read only while the Objectives switch is on");
  if (!/_fireNotifs=useMemo\([\s\S]{0,1400}?cat:"objectives"[\s\S]{0,40}?\},\[_fireAlerts/.test(app)) fail(`ClimbMatch.jsx: _fireNotifs rows are not filed under cat:"objectives" — the Settings switch would not mute them`);
  else ok("ClimbMatch.jsx: the rows are filed under the Objectives switch");
  if (!/\.\.\._fireNotifs\b/.test(app)) fail(`ClimbMatch.jsx: _fireNotifs is never added to the notification list — the alerts are computed and shown nowhere`);
  else ok("ClimbMatch.jsx: _fireNotifs reaches the notification list");
}

console.log("\n--- the PHONE push runs the bell's own rule, reads each place once, and cannot break a deploy ---");
// 0592 (2026-12-09): pg_cron calls push_fire_scan() hourly -> a signed { kind: "fire-scan" } call to send-push ->
// runFireScan (supabase/functions/_shared/fireScan.js) -> push_fire_alert -> push_enqueue. Run here in Node with fakes.
{
  const SCAN = "supabase/functions/_shared/fireScan.js", MIG = "supabase/migrations/0592_push_fire_at_objectives.sql", FN = "supabase/functions/send-push/index.ts";
  for (const f of [SCAN, MIG, FN]) if (!fs.existsSync(path.join(ROOT, f))) fail(`${f} is missing — the objective fire push has no ${f.endsWith(".sql") ? "schedule" : "code"}`);
  const S = await import(pathToFileURL(path.join(ROOT, SCAN)).href);
  const now = Date.parse("2026-08-10T18:00:00Z"), H = 3600e3;
  // Two climbers; three objectives on ONE peak between them, one elsewhere; one with no coordinate.
  const targets = [
    { user_id: "u1", route_id: "a", route_name: "North Ridge", lat: 47.501, lng: -121.001 },
    { user_id: "u1", route_id: "b", route_name: "West Face", lat: 47.502, lng: -121.002 },
    { user_id: "u2", route_id: "a", route_name: "North Ridge", lat: 47.501, lng: -121.001 },
    { user_id: "u2", route_id: "c", route_name: "Far Crag", lat: 44.0, lng: -110.0 },
    { user_id: "u2", route_id: "d", route_name: "Nowhere", lat: null, lng: null },
  ];
  const reads = [], sent = [];
  const fetchFires = async (lat) => { reads.push("fires@" + lat); if (lat < 45) throw new Error("feed down"); return { fires: [{ id: "F1", name: "Pine Fire", originMi: 3, acres: null, contained: null, discovered: now - H }] }; };
  const fetchWx = async (lat) => { reads.push("wx@" + lat); return { zones: lat < 45 ? [] : [{ kind: "warning", label: "Red Flag Warning", starts: new Date(now - H).toISOString(), ends: new Date(now + 6 * H).toISOString(), url: "u", eventKey: "KSEW.FW.W.0042" }] }; };
  const send = async (u, id, m) => { sent.push({ u, id, m }); return true; };
  const r = await S.runFireScan({ targets, fetchFires, fetchWx, send, now });
  const peakReads = reads.filter(x => x.startsWith("fires@47.5")).length;
  if (r.places !== 2 || peakReads !== 1) fail(`${SCAN}: runFireScan read ${r.places} places, the shared peak ${peakReads}x — expected 2 places and ONE read of a peak two climbers saved`);
  else ok(`${SCAN}: one read per distinct place across every climber (2 places, the shared peak read once)`);
  const byU = u => sent.filter(s => s.u === u).map(s => s.id.split("_")[0]).sort().join(",");
  if (byU("u1") !== "fire,rfw" || byU("u2") !== "fire,rfw") fail(`${SCAN}: alerts sent u1=[${byU("u1")}] u2=[${byU("u2")}], expected a fire and a Red Flag Warning each (and nothing from the failed far read)`);
  else ok(`${SCAN}: each climber gets the bell's alerts for their own objectives; a failed read sends nothing`);
  if (r.failedReads !== 1) fail(`${SCAN}: failedReads=${r.failedReads}, expected 1 (the far place's fire feed)`);
  const u1 = sent.find(s => s.u === "u1" && s.id.startsWith("rfw"));
  if (!u1 || !/and 1 more of your objectives/.test(u1.m.body) || u1.m.url !== "?route=a") fail(`${SCAN}: the push for two objectives on one peak does not name the first and count the other, or does not open it (${u1 && JSON.stringify(u1.m)})`);
  else ok(`${SCAN}: a push names the objective, counts the others on that spot, and opens the route`);
  if (sent.some(s => /\b\d{1,2}:\d{2}\b|until |from (Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(s.m.body))) fail(`${SCAN}: a push states a TIME — the server does not know the climber's time zone or date setting`);
  else ok(`${SCAN}: no push states a time the server cannot localise`);
  // The rfw id must not follow the product URL (re-issued several times a day): a new URL, the same alert.
  const z2 = await S.runFireScan({ targets: targets.slice(0, 1), fetchFires: async () => ({ fires: [] }), fetchWx: async () => ({ zones: [{ kind: "warning", label: "Red Flag Warning", starts: new Date(now - H).toISOString(), ends: new Date(now + 6 * H).toISOString(), url: "another-url", starts: new Date(now + 20 * H).toISOString(), ends: new Date(now + 30 * H).toISOString(), eventKey: "KSEW.FW.W.0042" }] }), send: async (u, id) => { sent.push({ u, id, m: {} }); return true; }, now: now + 22 * H });
  const rfwIds = new Set(sent.filter(s => s.u === "u1" && s.id.startsWith("rfw")).map(s => s.id));
  if (z2.sent !== 1 || rfwIds.size !== 1) fail(`${SCAN}: a re-issued warning (new URL) made a NEW alert id — it would buzz the phone again on every update`);
  else ok(`${SCAN}: a re-issued warning keeps its alert id, so it is pushed once`);
  // Speed (review 2026-12-09): pg_net stops waiting after 5 s, and one-place-at-a-time reads took ~0.3 s a place.
  // The scan must read places CONCURRENTLY, and send-push must let a long scan finish after replying.
  let inFlight = 0, peak = 0;
  const slow = async () => { inFlight++; peak = Math.max(peak, inFlight); await new Promise(r => setTimeout(r, 15)); inFlight--; return { fires: [], zones: [] }; };
  const many = Array.from({ length: 20 }, (_, i) => ({ user_id: "u", route_id: "r" + i, route_name: "R", lat: 40 + i * 0.3, lng: -110 }));
  await S.runFireScan({ targets: many, fetchFires: slow, fetchWx: slow, send: async () => true, now });
  if (peak < 4) fail(`${SCAN}: runFireScan reads at most ${peak} request(s) at once — one place at a time is ~0.3 s each, and pg_net gives up after 5 s`);
  else ok(`${SCAN}: places are read concurrently (${peak} requests in flight at peak)`);
  const fnSrc = fs.readFileSync(path.join(ROOT, FN), "utf8");
  if (!/EdgeRuntime[\s\S]{0,120}waitUntil\(work\)/.test(fnSrc)) fail(`${FN}: a long fire scan is not handed to EdgeRuntime.waitUntil — when pg_net stops waiting, the scan can be cut short before it sends`);
  else ok(`${FN}: a long scan finishes after the reply (EdgeRuntime.waitUntil)`);
  // The migration: safe on a database without the push tables, and unable to abort a deploy.
  const mig = fs.readFileSync(path.join(ROOT, MIG), "utf8");
  if (/create or replace function[^;]*language\s+sql/i.test(mig.replace(/--[^\n]*/g, ""))) fail(`${MIG}: a function is LANGUAGE SQL — its body is checked at creation and fails where the push tables do not exist yet`);
  else ok(`${MIG}: every function is plpgsql, so the migration applies where the push tables are not live yet`);
  if (!/push_fire_scan\(\)[\s\S]*?to_regclass\('public\.push_subscriptions'\) is null then return false/.test(mig)) fail(`${MIG}: push_fire_scan does not stop when the push tables are missing`);
  // Scoped to EACH do-block: a handler in the next block must not vouch for this one (an injection proved it did).
  const blocks = [...mig.matchAll(/\ndo \$\$([\s\S]*?)\n\$\$;/g)].map(m => m[1]);
  const guarded = re => { const b = blocks.find(x => re.test(x)); return !!b && /exception when others then/.test(b); };
  if (!guarded(/create extension if not exists pg_cron/) || !guarded(/cron\.schedule\(/)) fail(`${MIG}: creating pg_cron or the schedule can abort the migration — a refused extension would stop every later deploy`);
  else ok(`${MIG}: pg_cron and the schedule cannot abort the migration`);
  if (!/'\.fire-scan\.'/.test(mig) || !/kind === "fire-scan"/.test(fs.readFileSync(path.join(ROOT, FN), "utf8"))) fail(`the scan's signature kind does not match between ${MIG} and ${FN}`);
  else ok("push_fire_scan signs kind 'fire-scan', and send-push checks that kind");
  if (!/push_enqueue\(p_user, 'objectives'/.test(mig)) fail(`${MIG}: push_fire_alert does not go through push_enqueue under the objectives switch`);
  else ok(`${MIG}: each alert goes through push_enqueue under the Objectives switch`);
}

console.log("\n--- a warning's event key: the same warning through every update, a NEW one each year ---");
// The real mapping (fireZone, via fetchFireWeatherAt) fed the live layer's field names through a stand-in fetch. VTEC event
// numbers restart at 0001 every January, so the key carries the year; 0000 is no number (review 2026-12-09).
{
  const D = await import(pathToFileURL(path.join(ROOT, "supabase/functions/_shared/fireData.js")).href);
  const feat = (event, issuance, url) => ({ type: "Feature", geometry: null, properties: { prod_type: "Red Flag Warning", sig: "W", phenom: "FW", wfo: "KLOX", event, onset: issuance, issuance, ends: "2027-01-03T00:00:00-08:00", url } });
  const realFetch = globalThis.fetch;
  const keysFor = async (features) => { globalThis.fetch = async () => new Response(JSON.stringify({ type: "FeatureCollection", features })); try { return (await D.fetchFireWeatherAt(34, -118)).zones.map(z => z.eventKey); } finally { globalThis.fetch = realFetch; } };
  const [upd1, upd2] = await keysFor([feat("0001", "2026-08-10T09:00:00-07:00", "a"), feat("0001", "2026-08-11T02:11:00-07:00", "b")]);
  const [y26, y27] = await keysFor([feat("0001", "2026-08-10T09:00:00-07:00", "a"), feat("0001", "2027-01-02T09:00:00-08:00", "c")]);
  const [z0] = await keysFor([feat("0000", "2026-08-10T09:00:00-07:00", "only-url")]);
  if (!upd1 || upd1 !== upd2) fail(`${CORE}: one warning updated after midnight (new URL, new onset) got two event keys: ${upd1} / ${upd2}`);
  else ok(`${CORE}: a warning keeps its event key through an update that crosses midnight`);
  if (y26 === y27) fail(`${CORE}: warning #0001 of 2027 has the key of #0001 of 2026 (${y26}) — dismissed or "sent" a year early`);
  else ok(`${CORE}: next year's warning #0001 is a different event from this year's`);
  if (z0 !== "only-url") fail(`${CORE}: an event number of 0000 became a shared key (${z0}) instead of the product's URL`);
  else ok(`${CORE}: an event number of 0000 is treated as none (the URL is the key)`);
}

console.log("\n--- randomized: the alert rule's invariants hold on 500 seeded scenarios, bell and phone alike ---");
// 2026-12-09 (owner: "you keep finding bugs ... review test and audit again"). Each review had found what the fixtures above
// could not, so this checks the RULES rather than cases: random climbers, objectives in shared and separate places, fires
// of every size, age, containment and distance, warnings and watches at every time, and failed reads. A fixed seed keeps a
// run reproducible; scripts/oneoff can raise N. Inputs follow the catalog: a route has ONE coordinate and a climber saves
// it at most once (objectives' primary key), so neither invariant can be broken by data production cannot hold.
{
  const D = await import(pathToFileURL(path.join(ROOT, "supabase/functions/_shared/fireData.js")).href);
  const S = await import(pathToFileURL(path.join(ROOT, "supabase/functions/_shared/fireScan.js")).href);
  let seed = 20261209; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const H = 3600e3, DAY = 24 * H, now = Date.parse("2026-08-10T18:00:00Z");
  const key = (lat, lng) => Math.round(lat * 100) / 100 + "," + Math.round(lng * 100) / 100;
  const qualifies = f => D.fireMatters(f) && D.fireIsClose(f) && D.fireIsCurrent(f, now);
  const zoneQualifies = z => z.kind === "warning" && D.zoneInEffect(z, now) && !(z.ends && Date.parse(z.ends) <= now);
  const broken = {};
  const bad = (k, m) => { (broken[k] ||= []).push(m); };
  const N = 500;
  for (let n = 0; n < N; n++) {
    // Up to 24 places and 40 routes, so a climber is often past the 15-place cap (the review that found the bell and the
    // phone keeping DIFFERENT 15 places had no case past 15).
    const big = rnd() < 0.35;
    const cells = Array.from({ length: big ? 30 : 1 + Math.floor(rnd() * 6) }, () => ({ lat: 40 + Math.floor(rnd() * 300) / 100, lng: -120 + Math.floor(rnd() * 300) / 100 }));
    const routes = Array.from({ length: big ? 60 : 12 }, (_, i) => { const c = pick(cells); return { id: "r" + i, name: "R" + i, lat: c.lat + 0.001 * Math.floor(rnd() * 3), lng: c.lng }; });
    const climbers = Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, u) => ({ u: "u" + u, objs: routes.filter(() => rnd() < (big ? 0.7 : 0.4)) })).filter(c => c.objs.length);
    const feed = {};
    for (const c of cells) {
      feed[key(c.lat, c.lng)] = {
        fires: rnd() < 0.15 ? null : ["F1", "F2", "F3", "F4"].filter(() => rnd() < 0.5).map(id => ({ id, name: id, originMi: Math.floor(rnd() * 400) / 10,
          acres: pick([null, 0.3, 50, 800, 5000, 100000]), contained: pick([null, null, 0, 20, 100]), discovered: pick([now - DAY, now - 10 * DAY, now - 30 * DAY, now - 200 * DAY, null]), reported: pick([null, now - DAY, now - 11 * DAY]) })),
        zones: rnd() < 0.15 ? null : ["KSEW.FW.W.0001", "KSEW.FW.W.0002", "KSEW.FW.A.0003"].filter(() => rnd() < 0.5).map(ek => ({ kind: ek.includes(".W.") ? "warning" : "watch", label: "x", eventKey: ek,
          url: "u" + Math.floor(rnd() * 9), starts: pick([new Date(now + pick([-5, -1, 2, 10]) * H).toISOString(), null]), ends: pick([new Date(now + pick([-1, 3, 12]) * H).toISOString(), null]) })),
      };
    }
    const pushIds = {}, pushMsgs = {};
    await S.runFireScan({
      // the phone reads rows in date-saved order, and a page boundary can deliver one row twice
      targets: climbers.flatMap(c => { const rows = c.objs.map(o => ({ user_id: c.u, route_id: o.id, route_name: o.name, lat: o.lat, lng: o.lng })); if (rows.length && rnd() < 0.2) rows.push(rows[0]); return rows; }),
      fetchFires: async (lat, lng) => { const f = feed[key(lat, lng)]; if (!f || f.fires === null) throw new Error("down"); return { fires: f.fires }; },
      fetchWx: async (lat, lng) => { const f = feed[key(lat, lng)]; if (!f || f.zones === null) throw new Error("down"); return { zones: f.zones }; },
      send: async (u, id, m) => { (pushIds[u] ||= []).push(id); (pushMsgs[u] ||= {})[id] = m; return true; }, now,
    });
    for (const c of climbers) {
      // the bell gets the objectives in whatever order the database returns them
      const shuffled = c.objs.map(o => [rnd(), o]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
      const places = D.firePlaces(shuffled), results = places.map(p => ({ place: p, ...feed[p.key] }));
      const alerts = D.fireAlertsFor(results, now), ids = alerts.map(a => a.id), mine = new Set(c.objs.map(o => o.id));
      if (new Set(ids).size !== ids.length) bad("one alert per event", ids.join(","));
      for (const a of alerts) {
        if (a.kind === "fire" && !qualifies(a.fire)) bad("every fire alert is listed, red and current", a.id);
        if (a.kind === "rfw" && !zoneQualifies(a.zone)) bad("every warning alert is a warning in effect and not ended", a.id);
        const rids = a.place.routes.map(r => r.id);
        if (new Set(rids).size !== rids.length || rids.some(id => !mine.has(id))) bad("an alert's routes are the climber's own, once each", a.id + " " + rids);
        if (a.kind === "fire") { const ds = results.filter(r => r.fires).flatMap(r => r.fires.filter(f => f.id === a.fire.id && qualifies(f)).map(f => f.originMi)); if (a.fire.originMi !== Math.min(...ds)) bad("a fire is named at its nearest objective", a.id); }
      }
      for (const r of results) for (const f of (r.fires || []).filter(qualifies)) if (!alerts.some(x => x.id === "fire_" + f.id && r.place.routes.every(rt => x.place.routes.some(y => y.id === rt.id)))) bad("every qualifying fire is alerted, with every objective it touches", f.id);
      const sig = as => as.map(a => a.id + ":" + a.place.routes.map(r => r.id).sort().join("+")).sort().join("|");
      if (sig(D.fireAlertsFor([...results].reverse(), now)) !== sig(alerts)) bad("the order of the places does not change the alerts", sig(alerts));
      if ((pushIds[c.u] || []).slice().sort().join(",") !== ids.slice().sort().join(",")) bad("the bell and the phone send the same alert ids", c.u);
      // ...and the same WORDS: the phone's message is the one the bell's alert would make (same objective named,
      // same "and N more", same link). A route read twice across pages, or a different place order, changes it.
      for (const a of alerts) { const m = (pushMsgs[c.u] || {})[a.id]; if (m && JSON.stringify(m) !== JSON.stringify(S.firePushMessage(a))) bad("the phone says what the bell's alert says", a.id + ": " + m.body + " VS " + S.firePushMessage(a).body); }
    }
  }
  const ks = Object.keys(broken);
  for (const k of ks) fail(`${CORE}: randomized — "${k}" broke ${broken[k].length}x in ${N} scenarios (e.g. ${String(broken[k][0]).slice(0, 120)})`);
  if (!ks.length) ok(`${CORE}: 7 invariants of the alert rule hold on ${N} seeded random scenarios, the bell and the phone sending the same ids`);
}

console.log("");
if (fails) {
  console.error(`${GUARD}: ${fails} problem(s) — a wildfire surface is claiming something it cannot support.\n`);
  process.exit(1);
}
console.log(`${GUARD}: ok — the fire surfaces state what they know and admit what they do not.\n`);

// Injection-tested, 13/13 caught and each naming its own defect. Cases:
//   1.  lib/fire.js  — delete `orderByFields` from fetchActiveFires  → "capped but sends no orderByFields"
//   2.  lib/FireMap.jsx — `uDistMi(...)` → `uDistMi ? …" mi" : …" km"` → "used as a boolean"
//   3.  lib/fire.js  — add `placeholderData: p => p` to useFiresNear  → "carries placeholderData"
//   4.  lib/fire.js  — perimeters `where` back to "1=1"              → 'where "1=1"'
//   5.  lib/FireMap.jsx — `Date.parse(a.ends)||Infinity` → `Date.parse(a.ends||0)` → "year 2000"
//   6.  lib/fire.js  — swallow the throw after body.error            → "this line does not throw"
//   7.  lib/FireNearRoute.jsx — delete the closure caveat            → "closure caveat is missing"
//   8.  rename lib/fire.js                                           → coverage failure, not a pass
//   9.  lib/FireMap.jsx — `const live = zoneInEffect(z)` → `= true`  → "drawing effect does not call zoneInEffect"
//   10. lib/fire.js  — drop `c != null` from fireLevel               → "does not distinguish an unreported containment"
//
// TWO of those started as false passes, and both were scope mistakes rather than
// missing rules — worth knowing before widening anything here:
//   - Case 6 passed because the check looked for `throw` within 200 characters of
//     `body.error`, and the NEXT statement's throw sat inside that window. The guard
//     confirmed a throw existed, just not the one it was asking about. Now same-line.
//   - Case 9 passed because the check only asked whether `zoneInEffect` appeared in the
//     file. Neutering the DRAW while leaving the in-effect/upcoming split intact kept the
//     name present, so a warning starting tomorrow drew exactly like one in effect. Now
//     scoped to the drawing effect.
//   11. RouteDetail.jsx — drop `{fireEl}` from the safety branch    → "not rendered on the Safety tab"
//   12. RouteDetail.jsx — add a second `{fireEl}` on Overview       → "ALSO mounted on Overview"
//   13. RouteDetail.jsx — restore `{showSafety?null:fireEl}`        → "ALSO mounted on Overview"
//   14. RouteDetail.jsx — re-gate the strip, `x[0]==="safety"?!cragOnly:true`
//                                                                    → "the Safety tab is gated again"
//   15. RouteDetail.jsx — rename the strip's `["safety","Safety"]`  → "gone blind"
//   (12 and 13 must BOTH trip: the search strips JSX comments first — the Overview branch opens
//   with a note that mentions `fireEl` — and then matches any brace expression containing the
//   symbol, so a gated fallback is caught as well as a bare one. An earlier `\{\s*fireEl\s*\}`
//   form passed case 13. Case 15 exists because this gate check is the kind that fails OPEN: a
//   renamed tab strip makes the regex miss and every conclusion below it vacuous.)
//
// Both of the false passes above are the "injection logged, counter didn't move" shape:
// presence is not use, and proximity is not scope.
//
// Cases 11-13 exist because the first version of this guard had the SAME hole one level
// up: it asserted a great deal about the panel's contents and nothing about whether the
// panel was mounted. Measured, not assumed — neutering the mount left the guard green,
// which is the descent_text shape (populated on 1,021 routes, rendered on none). The
// reachability block reads RAW source, because the sub-tab discriminator is a string
// literal (`tab==="safety"`) and the blanker wipes string contents, collapsing every
// branch to `tab===""`.
