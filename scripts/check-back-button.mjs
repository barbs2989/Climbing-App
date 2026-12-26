#!/usr/bin/env node
// The phone's Back button steps back inside the app (lib/backButton.js, owner 2026-11-14), and a sideways
// swipe does NOT change the page.
//
// This file was check-page-swipe.mjs. The swipe between a page's tabs and between the bottom-bar sections
// (lib/pageSwipe.js) was removed on 2026-11-18 (owner: "Remove the swipe to go to next or previous page").
// The Back-button checks that lived beside it stay, and section 2 keeps the swipe from coming back by a
// stray import. SwipeRow (swipe a row to archive or delete) is a different gesture and is untouched.
import { readFileSync, existsSync, readdirSync } from "node:fs";

let bad = 0;
const ok = (cond, what) => { if (!cond) { bad++; console.error("✗ " + what); } };
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

// ---- 1. the phone's Back button -------------------------------------------------------------
const app = read("ClimbMatch.jsx");
ok(/useBackButton\(\{enabled:!wide,isHome:tab==="today",goHome:function\(\)\{goTab\("today"\);\}\}\);/.test(app), "App wires the phone's Back button (phone only; Home from another section)");
ok(/export function findBackControl\(\)/.test(read("lib/dialogA11y.js")), "lib/dialogA11y.js exports findBackControl, which Back taps through");
ok(/pushState\(\{ \[MARK\]: 1 \}, "", window\.location\.href\)/.test(read("lib/backButton.js")), "Back's history entry keeps the same URL (no new navigation for a reload or the service worker)");

// ---- 1b. Objectives, the Route finder and Map have a Back on a phone ------------------------
// The phone's top bar draws no Back of its own: usePageBack finds the screen's, hides it and taps it. #4594
// (2026-12-17) rendered the Climbs path bar's Back for the website only, so a phone had no way back from an
// area's Objectives, Route finder or Map (owner note, 2026-12-24).
const bar = read("lib/DbAreaBrowser.jsx");
const subBack = bar.match(/^\s*(.*)<button data-cm-step-back="true" onClick=\{\(\) => \{ if \(screen !== "areas"\) setScreen\("areas"\); else back\(\); \}\}/m);
ok(!!subBack, "the Climbs path bar draws a Back marked data-cm-step-back (Objectives, Route finder, Map)");
ok(!subBack || subBack[1] === "", "the Climbs path bar's Back is drawn at every width: the phone's top bar can only tap a Back that is on the page");
ok(!/useWideScreen/.test(bar), "lib/DbAreaBrowser.jsx does not vary its bar by screen width (a Back drawn for the website only leaves a phone with none)");

// ---- 1c. Back takes no room in a page header (owner, 2026-12-24) ----------------------------
// It had a row of its own above the climb's name on the website. The bar draws it at every width instead.
ok(/const pageBack=usePageBack\(true\);/.test(app), "the bar takes over the page's Back on the phone AND the website (usePageBack(true))");
ok(/pageBack\.label\?<button data-cm-strip-back=""/.test(app) && /* off Home the phone's Back sits in the bar's left slot (_slim, 2026-12-25: only Home keeps the four icons) */ /_slim&&\(pageBack\.label\|\|!_pgHead\)\?<div style=\{\{width:44,[^>]*>\{pageBack\.label\?<button onClick=\{pageBack\.go\}/.test(app), "both the website's tab strip and the phone's top bar draw the Back they took over");
ok(/onClick=\{onBack\} style=\{\{\.\.\.POP_BACK_MEDIA,position:"absolute"/.test(read("RouteDetail.jsx")), "the route header's Back is out of the flow, so it never pushes the climb's name down");

// ---- 2. no page swipe -----------------------------------------------------------------------
ok(!existsSync(new URL("../lib/pageSwipe.js", import.meta.url)), "lib/pageSwipe.js stays removed (owner, 2026-11-18)");
const files = ["ClimbMatch.jsx", "ClimbMatchCore.jsx", "RouteDetail.jsx", "EnrichmentPanels.jsx", "main.jsx"];
for (const dir of ["lib", "src/components"]) {
  for (const f of readdirSync(new URL("../" + dir + "/", import.meta.url))) if (/\.(jsx?|tsx?)$/.test(f)) files.push(dir + "/" + f);
}
let scanned = 0;
for (const f of files) {
  if (!existsSync(new URL("../" + f, import.meta.url))) continue;
  scanned++;
  ok(!/useSwipeTabs|pageSwipe/.test(read(f)), f + " does not change the page on a sideways swipe");
}
// The browser's own sideways "back a page" drag is off too: without this rule a right drag on Home leaves the app
// (measured 2026-11-18 with scripts/oneoff/probe-no-page-swipe.mjs, which is the proof; this only keeps the rule).
ok(/html, body, #appscroll { overscroll-behavior-x: none; touch-action: pan-y pinch-zoom; }/.test(read("index.html")), "index.html keeps the page to up-and-down panning (touch-action: pan-y pinch-zoom), so no sideways drag goes back a page");
ok(scanned > 50, "the no-swipe scan read the app's files (" + scanned + ")");

if (bad) { console.error(bad + " back-button check(s) failed."); process.exit(1); }
console.log("back button: wired, same-URL history entry; no page swipe in " + scanned + " files OK.");
