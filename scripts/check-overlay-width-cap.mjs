#!/usr/bin/env node
// Every opaque full-screen view must be drawn in the app's own 520px column.
//
// The app has NO responsive layout: one width media query in the whole codebase
// (prefers-reduced-motion) and zero :hover rules. It is a single 520px column, centred, declared
// in ClimbMatch.jsx's App root and mirrored by #cm-boot in index.html. But `position:fixed` is
// positioned against the VIEWPORT, not that column -- so an opaque full-screen view with no width
// cap stretches the whole window on a desktop while the app behind it is a 520px strip. 21 of
// them did, including Manage areas, Edit profile, Calendar, Messages and the guide screens.
//
//   npm run check:overlay-width-cap
//
// Three properties are required, and the third is the one that is easy to miss. `max-width` sizes
// the CONTENT box, and this app sets no global `* { box-sizing: border-box }` -- index.html's
// reset covers html/body/button only. So a capped view that also carries padding renders at
// 520 + padding*2. Measured in Chrome: two full-screen views (since removed) came back at 552px while
// a scan that checked only maxWidth+margin reported them as capped. Requiring box-sizing is what
// makes the static check agree with the rendered box.
//
// A GATE rather than a probe, because this fix changes only style PROPERTIES and no identifier:
// audit:silent-reverts tracks named definitions and says in its own closing caveat that "a merge
// that kept a name and dropped its guard clause is invisible here". A stale-base squash could put
// every one of these back to full-bleed with no name moved and every other guard green.
//
// Proven in a browser rather than argued: scripts/oneoff/probe-overlay-width-cap.mjs measures the
// rendered rect at 1440 and at 390 (14 measurements, 520px at left 460, 390px on a phone).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { componentFiles } from "./lib/guard-sources.mjs";
import { expandPopupFrames } from "./lib/popup-frame.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CAP = 520;

// lib/*.jsx is IN SCOPE, and leaving it out is how this was undercounted the first time round.
// CLAUDE.md's own "13 opaque full-screen views" is scoped to the three app files; lib/ holds nine
// more, several of them the loading and error states of screens whose wrapper lives in core.
// Capping a wrapper and not its loading state makes the screen jump width as the chunk lands.
const FILES = ["ClimbMatch.jsx", "ClimbMatchCore.jsx", "RouteDetail.jsx"]
  .concat(componentFiles(ROOT, { guard: "check:overlay-width-cap" }));

// Full-bleed ON PURPOSE. A media surface takes the whole window in this app -- the photo
// lightboxes already do -- so the fire map is not a column. Each entry states its reason, and a
// STALE entry (one that no longer matches any full-screen view) FAILS: an exemption is a claim
// about the code, and this repo has had exemption lists rot into descriptions of code that is gone.
const EXEMPT = [
  {
    key: "fire-map",
    why: "the fire map is a MAP -- spatial content, full-bleed like the photo lightboxes",
    // Its zIndex is a variable (`zIndex: Z`), so there is no literal to key on: match the file.
    match: (style, file) => /FireMap\.jsx$/.test(file),
  },
  {
    key: "fire-map-fallback",
    why: "its Suspense fallback, which MUST match it or the screen jumps width as the chunk lands",
    match: (style) => /zIndex:3000/.test(style) && /alignItems:"center"/.test(style),
  },
  {
    key: "route-map",
    // GPXMap's fullscreen branch. Same reason as the fire map, and the CONSISTENCY is the point:
    // capping this one would put two maps in one app at two different widths, which is a worse
    // desktop/phone difference than the one the cap exists to fix. Reached only since the detector
    // learned to read a ternary style -- it was outside this guard's census entirely before that.
    // The AREA map's full screen (NearMePanel, lib/DbAreaBrowser.jsx) is the same view drawn the
    // same way since the owner asked for it to work like the route map's (2026-10-23).
    // The route map's 3D VIEW (lib/Route3DView.jsx, 2026-10-24) is the same map tilted, drawn the same way.
    why: "the route map and the area map are MAPS -- spatial content, full-bleed like the fire map and the lightboxes",
    match: (style) => /zIndex:\s*9700/.test(style) && /flexDirection:\s*"column"/.test(style),
  },
  {
    key: "trail-draw",
    // TrailDrawMap's full-screen branch (lib/TrailDrawMap.jsx, 2026-11-05): the Add-the-trail drawer
    // and the desktop Draw approach tool. A line is drawn BY EYE, point by point, and the owner asked
    // for the whole screen to do it in. Same class as the route map; it sits at 10000 because the
    // GPS submission sheet it opens from is a 9999 overlay, so the route map's 9700 would be under it.
    why: "the trail drawer is a MAP -- spatial content, full-bleed like the route map, and a line drawn by eye needs the whole screen",
    match: (style, file) => /TrailDrawMap\.jsx$/.test(file) && /zIndex:\s*10000(?!\d)/.test(style),
  },
  {
    key: "waypoint-picker",
    // WaypointMapPicker's full-screen branch (src/components/WaypointMapPicker.tsx, owner 2026-12-02: "one map kit
    // everywhere"): a pin is put down BY EYE on a ledge or a junction, so it gets the route map's whole screen. It sits
    // at 100001 because the edit sheets it opens from are 100000 overlays.
    why: "the waypoint picker is a MAP -- spatial content, full-bleed like the route map and the trail drawer",
    match: (style, file) => /WaypointMapPicker\.tsx$/.test(file) && /zIndex:\s*100001(?!\d)/.test(style),
  },
  {
    key: "menu-wide",
    // The Menu's WIDE branch only (≥1024px, where the desktop shell is no longer a 520px column).
    // The owner asked for the Menu to fill the screen (2026-10-21); it had been a 440px drawer.
    // Its content is centred in a 720px column by the panel's padding, so nothing stretches. Keyed
    // on the whole style so the phone branch beside it -- same zIndex, capped -- is still checked.
    why: "the desktop Menu is a full-window sheet by the owner's decision, its content centred at 720px",
    match: (style) => style === 'position:"fixed",inset:0,zIndex:1200,background:C.bg,overflowY:"auto",overscrollBehavior:"contain",boxSizing:"border-box"',
  },
  {
    key: "legal-cover",
    // The bare cover behind the Terms opened from the sign-in form (2026-12-31). It holds nothing: the page itself
    // is a capped PopupFrame drawn over it. At 520px the sign-in box's backdrop could be clicked beside the page,
    // which closed the box and lost what was typed. Keyed on the whole style, which has no way to scroll content.
    why: "an EMPTY cover that keeps clicks off the sign-in box behind the legal page; the page over it is capped",
    match: (style, file) => /ClimbMatch\.jsx$/.test(file) && style === 'position:"fixed",inset:0,background:C.bg,zIndex:100011',
  },
];

// A style object is an opaque full-screen view when it is fixed, stretched to every edge, and
// painted with the app background. A SCRIM (rgba(...)) is deliberately not one: it is meant to
// cover the whole window, and its inner panel carries its own maxWidth.
//
// IT ANCHORS ON `style={`, NOT ON `style={{`, AND THAT ONE BRACE WAS A BLIND SPOT. The first
// version matched a LITERAL style object, so a style written as a TERNARY --
// `style={fullscreen?{position:"fixed",inset:0,...}:{position:"relative"}}` -- was invisible to
// it. The full-screen route map is written exactly that way, so this guard's census read 23 views
// when the app has 24, and the missing one was a genuine member of the class. A coverage hole in a
// guard prints identically to a clean tree, which is why it was found by asking the geometric
// question independently (scripts/oneoff/measure-ternary-style-blind-spot.mjs) rather than by
// reading the guard. Measured: the widening is strictly additive -- 81 fixed style objects to 82,
// 23 views to 24, and exactly one newly reachable view.
//
// Each top-level object inside the expression is judged SEPARATELY. Judging the union of a
// ternary's branches would be wrong in the dangerous direction: one branch can carry the cap while
// the other is the full-bleed one, and the union would read as capped.
function balance(src, at) {
  let d = 0, q = null;
  for (let i = at; i < src.length; i++) {
    const c = src[i], p = src[i - 1];
    if (q) { if (c === q && p !== "\\") q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }   // `1px solid ${C.border}`
    if (c === "{") d++;
    else if (c === "}") { d--; if (!d) return i; }
  }
  return -1;
}

function objectsIn(expr) {
  const out = [];
  let q = null;
  for (let i = 0; i < expr.length; i++) {
    const c = expr[i], p = expr[i - 1];
    if (q) { if (c === q && p !== "\\") q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === "{") { const e = balance(expr, i); if (e < 0) return out; out.push({ style: expr.slice(i + 1, e), at: i }); i = e; }
  }
  return out;
}

function fullScreenViews(src, fixedSeen) {
  const out = [];
  for (const m of src.matchAll(/style=\{/g)) {
    const open = m.index + m[0].length - 1;
    const end = balance(src, open);
    if (end < 0) continue;                                    // unterminated: nothing to judge
    for (const o of objectsIn(src.slice(open + 1, end))) {
      const style = o.style;
      if (!/position:\s*["']fixed["']/.test(style)) continue;  // lib/ writes styles with spaces
      fixedSeen.push(1);
      if (!/inset:\s*0/.test(style)) continue;
      if (!/background:\s*C\.bg\b/.test(style)) continue;
      out.push({ style, line: src.slice(0, m.index).split("\n").length });
    }
  }
  return out;
}

let views = 0, anyFixed = 0;
const findings = [];
const usedExempt = new Set();

for (const f of FILES) {
  let src;
  try { src = expandPopupFrames(fs.readFileSync(path.join(ROOT, f), "utf8"), f); }
  catch { console.error("check:overlay-width-cap: could not read " + f + " — nothing was analysed."); process.exit(1); }
  const fixedSeen = [];
  for (const v of fullScreenViews(src, fixedSeen)) {
    views++;
    const ex = EXEMPT.find((e) => e.match(v.style, f));
    if (ex) { usedExempt.add(ex.key); continue; }
    const missing = [];
    if (!new RegExp("maxWidth:\\s*" + CAP + "\\b").test(v.style)) missing.push("maxWidth:" + CAP);
    if (!/margin:\s*"0 auto"/.test(v.style)) missing.push('margin:"0 auto"');
    if (!/boxSizing:\s*"border-box"/.test(v.style)) missing.push('boxSizing:"border-box"');
    if (missing.length) findings.push({ f, line: v.line, missing, style: v.style.replace(/\s+/g, " ").slice(0, 96) });
  }
  anyFixed += fixedSeen.length;
}

// Named first: a stale exemption says which view went, where the floor below only says how many are left.
const stale = EXEMPT.filter((e) => !usedExempt.has(e.key));
if (stale.length) {
  console.error("check:overlay-width-cap: STALE exemption(s) — they match no full-screen view any more:");
  for (const e of stale) console.error(`  ${e.key} — ${e.why}`);
  console.error("\nEither the view was removed (drop the entry) or it was renamed (re-point it).");
  console.error("An exemption nobody can trace is a claim about code that no longer exists.\n");
  process.exit(1);
}

// Fail CLOSED. "No view was uncapped" is also exactly what a scan that matched nothing prints,
// and this one matches on a style-object shape that a reformat could change wholesale.
// TWO floors, because ONE cannot see a PARTIAL break -- and a partial break is how a shape test
// actually dies. Injection-measured: reformatting ONE file's `style={{` to `style = {{` renders
// identically in React (whitespace around a JSX attribute's `=` is legal) and is invisible to
// check:refs, and it drops that file's views silently. Reformatting ClimbMatchCore alone takes
// 24 -> 17 views, so the view floor trips on it.
//
// SINCE 2026-12-24 most views are a <PopupFrame> (scripts/lib/popup-frame.mjs writes each back out before the scan, and
// throws on one it cannot), so a hand-written loss is one view at a time and the floor is today's count, 35.
//
// Before that the floor was 34 against 36, and the fixed-style floor 110 against 124 (2026-12-09:
// views grew from 28 to 36 with the floors left behind, so a reformat of ClimbMatch.jsx -- now 6
// views and 22 fixed styles -- left 30 and 102 and passed green; inject-overlay-width-cap-cases
// caught it as brokenscan + brokenscan-firstdraft MISSED). Before that it was 26 against 28 (36 against 38 until the guide screens were removed on
// 2026-11-14, taking ten views with them; it was 20 against 24 until the views moved out of core into
// src/components/*.tsx). Injection-found blind spot: with the views spread over ~30 files, the
// old floor of 20 let a whole-file reformat of ClimbMatch.jsx (-4 views) or of core (-2) pass
// green. 26 trips on losing ClimbMatch.jsx's four; core's two are the residual below.
// It is a RATCHET -- if views are deliberately deleted below it, move the floor in the same
// commit and say why.
//
// RESIDUAL, stated rather than papered over: a file holding a SINGLE view (e.g.
// lib/DbAreaBrowser.jsx) can be reformatted without tripping either floor. A per-file expectation
// would catch it and would be hand-maintained bookkeeping that rots, which this repo has been
// burned by more than once; the floors are the cheaper trade.
if (views < 35) {
  console.error(`check:overlay-width-cap: found only ${views} opaque full-screen view(s) — expected at least 35.`);
  console.error("The scan is broken, the style shape moved, or views were deleted. NOT a clean result.");
  process.exit(1);
}
if (anyFixed < 110) {
  console.error(`check:overlay-width-cap: matched only ${anyFixed} position:fixed style object(s) — expected at least 110.`);
  console.error("The style-object scan itself is broken (a `style={{` reformat does this silently). NOT a clean result.");
  process.exit(1);
}


if (findings.length) {
  console.error("\ncheck:overlay-width-cap: full-screen view(s) that ignore the app's 520px column\n");
  for (const x of findings) {
    console.error(`  ${x.f}:${x.line}  missing ${x.missing.join(", ")}`);
    console.error(`      ${x.style}`);
  }
  console.error("\nposition:fixed is positioned against the VIEWPORT, not the app column, so without");
  console.error("these a desktop window shows this view full-bleed while the app behind it is 520px.");
  console.error("All three matter: box-sizing is required because max-width sizes the CONTENT box and");
  console.error("this app has no global border-box, so a padded view renders at 520 + padding*2.\n");
  process.exit(1);
}

console.log(`check:overlay-width-cap: ok — ${views} opaque full-screen view(s), ` +
  `${views - usedExempt.size} drawn in the ${CAP}px column, ${usedExempt.size} exempt by design ` +
  `(${[...usedExempt].join(", ")}).`);
