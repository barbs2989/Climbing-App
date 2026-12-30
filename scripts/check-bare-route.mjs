#!/usr/bin/env node
// check:bare — render the route detail for a route that has NO enrichment, and assert the
// screen tells the truth about what it does not know.
//
// Why this exists. check:ui walks one route detail, and the route it samples is an enriched
// one (in production it resolves to a Washington alpine route with full approach data). But
// enrichment reaches ~648 of 5,477 alpine-scope routes; the other 88% are name + grade +
// pitches, and catalog-wide it is 204,469 of 205,492. So the shape almost every route
// actually has was the one shape nothing ever rendered. Two bugs shipped through that hole:
//
//   #641  scarfHrs() coerces its inputs (`+distKm||0`), so "no approach data" and "a zero
//         approach" were the same value. Total, Est. summit and Est. return silently added a
//         0.0hr hike leg and painted the return tile GREEN — an affirmative claim you are
//         down before dark, with the walk in and the walk out both counted as zero. The
//         "After dark" warning could not fire.
//   #655  The discipline safety advice written for sport/trad/bouldering lived behind the
//         Safety tab, which is hidden for exactly those three disciplines.
//
// Both are invisible to a guard that only ever renders a fully-populated route.
//
// This renders the real component with react-dom/server, so it exercises the true render
// tree rather than parsing source. Effects do not run under renderToStaticMarkup, so
// anything animated (CountUp) renders its initial value — never assert on those numbers.

import { build } from "esbuild";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require_ = createRequire(import.meta.url);

const ENTRY = `
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import RouteDetail from ${JSON.stringify(path.join(ROOT, "RouteDetail.jsx"))};
const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const noop = () => {};
export function render(route, tab, extra) {
  return renderToStaticMarkup(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(RouteDetail, {
        route, initialSubTab: tab, onBack: noop, onSubTab: noop,
        contribs: [], myReports: [], connections: [], comments: {},
        hzVotes: {}, sunReports: {}, gearEdits: {}, diffRatings: {},
        crewsForRoute: [], myStars: {}, presence: null, ...(extra || {}),
      })));
}
`;

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-bare-")), "bundle.cjs");
await build({
  stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" },
  bundle: true, format: "cjs", platform: "node", jsx: "automatic",
  loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" },
  outfile: out, logLevel: "error",
});
const { render } = require_(out);

// ── The shape 88% of alpine routes and 99.5% of the catalog actually have.
const bare = (discipline, grade) => ({
  id: "probe_" + discipline, name: "Probe " + discipline, grade, gradeSystem: "yds",
  discipline, pitches: 6, mountainId: "probe_area",
  _dbArea: { id: "probe_area", name: "Probe Area", areaType: "crag", region: "Colorado" },
});
// TOPROPE and AID are crag routes too (owner decision, 2026-10-01): RouteDetail's CRAG_CATS. Before
// that they fell into the alpine layout and a bare one printed "Season TBD" under its name.
const CRAG = ["trad", "sport", "toprope", "aid", "bouldering"];
const ALPINE = ["alpine", "mountaineering", "ice", "mixed"];
const TABS = ["overview", "forecast", "conditions", "photos", "partners", "planner", "safety"];
const GREEN_BG = "#1c2717"; // C.greenBg — the "you're fine" affirmation

const text = (html) => html.replace(/<style[\s\S]*?<\/style>/g, " ")
  .replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");

let failures = 0;
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const ok = (m) => console.log("  ok    " + m);

// 1. Nothing throws, and no placeholder leaks into rendered copy.
let rendered = 0;
const cache = new Map();
for (const d of [...CRAG, ...ALPINE]) {
  for (const tab of TABS) {
    let html;
    try { html = render(bare(d, "5.9"), tab); }
    catch (e) { fail(`${d}/${tab} threw: ${e.message.split("\n")[0].slice(0, 120)}`); continue; }
    cache.set(d + "/" + tab, html);
    rendered++;
    const t = text(html);
    for (const bad of ["NaN", "undefined", "[object Object]"]) {
      if (t.includes(bad)) fail(`${d}/${tab} rendered "${bad}" in visible copy`);
    }
  }
}
ok(`${rendered} route-detail renders, no throw, no NaN/undefined/[object Object]`);

// 2. #641 — with no approach data, a time figure must be marked as a lower bound, and the
//    return tile must not be painted green. Alpine keeps the planner, so assert there.
const plan = cache.get("alpine/planner");
if (!plan) fail("could not render alpine/planner at all");
else {
  const t = text(plan);
  // Anchor check first: if the tiles are renamed this guard must break, not silently pass.
  if (!t.includes("Est. return")) fail("ANCHOR LOST: 'Est. return' no longer rendered — update this guard");
  else if (!/≥/.test(t)) fail("a route with no approach data shows unmarked time figures (#641 regressed)");
  else ok("no-approach-data times are marked as lower bounds (≥)");

  if (!t.includes("Lower bounds only")) fail("the lower-bounds explanation is missing (#641 regressed)");
  else ok("the reason is stated in place");

  if (plan.includes(GREEN_BG)) fail("a green 'you are down before dark' tile is painted with no approach data (#641 regressed)");
  else ok("no green safety affirmation without the data to back it");
}

// 2b. PARTIAL data is the harder case, and the one that shipped. `hasHikeInputs` is an OR, so
//     one component was enough to render a confident total while scarfHrs charged the missing
//     ones as 0 — 325 of the 950 routes that show an estimate. A route is only allowed to
//     present an unmarked figure when dist, gain AND loss are all present.
const PARTIALS = [
  ["dist+gain, no loss", { distKm: 8, gainM: 1200 }],
  ["gain only", { gainM: 1200 }],
  ["dist only", { distKm: 8 }],
];
const alpineBase = { ...bare("alpine", "5.8"), mountainId: "probe_peak" };
for (const [label, extra] of PARTIALS) {
  let html;
  try { html = render({ ...alpineBase, ...extra }, "planner"); }
  catch (e) { fail(`partial "${label}" threw: ${e.message.split("\n")[0].slice(0, 100)}`); continue; }
  const t = text(html);
  if (!/≥/.test(t)) fail(`partial "${label}": confident unmarked estimate with a missing component`);
  else if (html.includes(GREEN_BG)) fail(`partial "${label}": green tile despite a missing component`);
  else ok(`partial "${label}": marked as a lower bound, not painted green`);
}
// And the complete case must NOT be downgraded — otherwise the fix above is just "mark
// everything", which would be useless noise on the routes that do have full data.
{
  const html = render({ ...alpineBase, distKm: 8, gainM: 1200, lossM: 1200 }, "planner");
  if (/≥/.test(text(html))) fail("a route with dist+gain+loss is wrongly marked as a lower bound");
  else ok("a fully-populated route still shows a plain estimate");
}

// 3. The per-discipline safety boxes ("Spotting & landing", "Clipping & lowering", … and
//    "Watch out for on this type of climb") were REMOVED by user decision: the same canned
//    lines on every route of a discipline, i.e. advice about climbing in general rather than
//    about this climb. #655 once made them reachable for crag routes; this now pins that they
//    stay gone, on every discipline, so a revert cannot quietly put them back.
for (const d of [...CRAG, "alpine"]) {
  const html = cache.get(d + "/safety") || render(bare(d, d === "alpine" ? "5.6" : "5.8"), "safety");
  const t = text(html);
  const hit = ["What matters most for this discipline", "Watch out for on this type of climb", "Watch out for on this climb", "Spotting & landing", "Clipping & lowering", "Gear & anchors"].filter((p) => t.includes(p));
  if (hit.length) fail(`${d}: generic discipline safety box is back on Safety (${hit.join(", ")})`);
  else ok(`${d}: no generic discipline safety box`);
}

// 4. PLAN is gated on CONTENT, not discipline; SAFETY is offered on every route. The two are
//    deliberately different and both ends of each have to hold.
//    Plan: a bare crag route must still get no Plan tab (an empty Plan tab promises an approach
//    and a descent and delivers a blank), and a crag route carrying a real approach/descent must
//    get it back. Red Mountain's South Face is the route that proved this — filed `trad`, it hid
//    an approach, a descent, permits, four hazards and two watch-outs behind tabs the strip never
//    rendered, and Overview showed none of it.
//    Safety: always offered, because that tab is never empty even for a route with no safety
//    fields of its own — the forecast links and the nearby-fire panel all
//    render regardless. Gating it meant 99.5% of the catalog had nowhere to show a live wildfire.
//    Whole-line matching, so "Plan" cannot pass on the strength of "Trip plan".
{
  const lines = (h) => text(h).split(" ").length && h.replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, "\n").split("\n").map((s) => s.trim()).filter(Boolean);
  const ADVICE = "What matters most for this discipline";
  const cragBase = { ...bare("trad", "5.8"), pitches: 3 };
  const bl = lines(render(cragBase, "overview"));
  /* Since 2026-12-02 (owner: every discipline gets Plan, "how do I do it?") a crag route HAS a Plan tab, bare or not:
     its sections are drawn empty or not (owner, 2026-11-25), as they were on the crag Overview. */
  if (!bl.includes("Plan")) fail("bare crag route: no Plan tab - its way in and climb sections have nowhere to render");
  else ok("bare crag route: Plan tab offered");
  if (!bl.includes("Safety")) fail("bare crag route: no Safety tab — the forecasts and the fire panel have nowhere to render");
  else ok("bare crag route: Safety tab offered anyway");
  // The generic discipline advice was removed; it must be on neither tab.
  const bs = lines(render(cragBase, "safety"));
  if (bl.includes(ADVICE) || bs.includes(ADVICE)) fail("bare crag route: generic discipline advice is rendering again");
  else ok("bare crag route: no generic discipline advice on Overview or Safety");

  const rich = { ...cragBase, id: "probe_rich", approach: "Walk up the gully.", descent: "Walk off west.",
    hazards: ["Loose rock in the gully"], objHaz: ["Rockfall"], watchOut: ["Steepens near the top"] };
  const rl = lines(render(rich, "overview"));
  /* 2026-10-07 to 2026-12-02 a crag route had NO Plan tab and its plan content rendered on Overview; since
     2026-12-02 (owner) it is on the crag's own Plan tab, and NOT left behind on Overview. */
  if (!rl.includes("Plan")) fail("enriched crag route: no Plan tab for its approach and descent");
  else ok("enriched crag route: Plan tab offered");
  if (!rl.includes("Safety")) fail("enriched crag route: hazards on file but no Safety tab");
  else ok("enriched crag route: Safety tab offered");
  const rp = text(render(rich, "planner"));
  if (!rp.includes("Walk up the gully") || !rp.includes("Walk off west")) fail("enriched crag route: Plan does not render its approach/descent");
  else ok("enriched crag route: approach and descent render on Plan");
  const ro = text(render(rich, "overview"));
  if (ro.includes("Walk up the gully") || ro.includes("Walk off west")) fail("enriched crag route: approach/descent are left on Overview as well as Plan");
  else ok("enriched crag route: approach and descent are not repeated on Overview");
  const rs = text(render(rich, "safety"));
  if (!rs.includes("Loose rock in the gully") || !rs.includes("Steepens near the top")) fail("enriched crag route: Safety tab drops its own hazards/watch-outs");
  else ok("enriched crag route: its own hazards and watch-outs render on Safety");
  // watchOut renders inside the KNOWN HAZARDS box; it used to be left out of that box's
  // own condition, so a route with watch-outs and no hazards printed none of them.
  const wo = text(render({ ...cragBase, id: "probe_wo", watchOut: ["Test every hold"] }, "safety"));
  if (!wo.includes("Test every hold")) fail("watch-outs alone are swallowed when a route has no hazards");
  else ok("watch-outs alone still render");
}

// 5. The nearby-fire panel lives on Safety, on EVERY route and nowhere else. That "every route"
//    is load-bearing, and it is why section 4 asserts the Safety tab is unconditional: while that
//    tab was content-gated the panel needed an Overview fallback, and a fallback is a second place
//    for it to be — which is a second place to forget. Nothing above can see this: FireNearRoute
//    renders NOTHING
//    without a coordinate (deliberately — "no fires near here" about a place we cannot locate
//    is worse than silence), and `bare()`'s area has no lat/lng, so every render so far has
//    been of a route where the panel is correctly absent. Locate the area and the question
//    becomes answerable. Under renderToStaticMarkup no effect runs, so the query is still
//    loading and the panel paints its "checking" line — which is what to match on. Do NOT
//    widen this to the panel's heading: the Safety tab's forecast list already links
//    "Fire & smoke — AirNow", so a heading match reports the panel present on Safety when it
//    is not there at all. Injection 1 below passed on exactly that until it was tightened.
{
  const at = { id: "probe_area", name: "Probe Area", areaType: "crag", region: "Washington", lat: 47.5, lng: -121.0 };
  const located = (d, extra) => ({ ...bare(d, "5.9"), id: "probe_fire_" + d, _dbArea: at, ...extra });
  const FIRE = /Checking federal fire reports/;
  const hits = (r, tab) => (text(render(r, tab)).match(FIRE) || []).length;

  if (!hits(located("alpine"), "safety")) fail("ANCHOR LOST or moved: the nearby-fire panel does not render on Safety");
  else ok("nearby fire: renders on the Safety tab");
  if (hits(located("alpine"), "overview")) fail("nearby fire: still on Overview for a route that has a Safety tab");
  else ok("nearby fire: not left behind on Overview");
  if (hits(located("alpine"), "forecast")) fail("nearby fire: duplicated onto the Conditions tab");
  else ok("nearby fire: not on Conditions");
  if (hits(located("alpine"), "conditions")) fail("nearby fire: duplicated onto the Reports tab");
  else ok("nearby fire: not on Reports");
  // REPORTS IS ITS OWN TAB (owner, 2026-12-16: on Conditions the reports sat too far down). The reports,
  // and "Been here lately?" belong to Reports (sub-tab `conditions`) and to nothing else.
  // THE TAB BAR CARRIES NO NUMBER (owner note, 2026-12-26: "Remove reports number on scrolling bar").
  // Until then Reports wore the report count ("Reports 2"), and the first cut of the split had left
  // it on Conditions ("Conditions 2", with no report on that tab). Every tab is its word and nothing
  // more; how many reports there are is said on the Reports tab itself. Read from the bar's own
  // buttons, on the two tabs the count has sat on, so a number put back on ANY tab fails here.
  const tabWords = (html) => { const at = html.indexOf("data-cm-route-tabs"); if (at < 0) return null; const bar = html.slice(at, html.indexOf("</div>", at)); return (bar.match(/<button[\s\S]*?<\/button>/g) || []).map((b) => text(b).trim()); };
  {
    const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    const ACT = [{ user: "Maya Chen", date: day(3), text: "Snow to the notch.", avatar: "", condTags: ["Dry"] },
                 { user: "Leo Park", date: day(9), text: "Dry and warm.", avatar: "", condTags: ["Dry"] }];
    for (const d of [...CRAG, ...ALPINE]) {
      const r = { ...bare(d, "5.9"), activity: ACT };
      const repHtml = render(r, "conditions"), condHtml = render(r, "forecast");
      const rep = text(repHtml), cond = text(condHtml);
      const bars = [tabWords(repHtml), tabWords(condHtml)];
      const numbered = bars.flatMap((b) => b || []).filter((w) => /\d/.test(w));
      const leaks = ["Been here lately?", "Maya Chen", "Trip Reports", "Send Reports"].filter((k) => cond.includes(k));
      if (!rep.includes("Been here lately?") || !rep.includes("Maya Chen") || !rep.includes("Leo Park")) fail(`${d}: the Reports tab does not list the route's reports`);
      else if (leaks.length) fail(`${d}: the Conditions tab still shows what climbers reported (${leaks.join(", ")})`);
      else if (bars.some((b) => !b || !b.some((w) => /^Reports\b/.test(w)) || !b.some((w) => /^Conditions\b/.test(w)))) fail(`${d}: could not read the route page's tab bar (no [data-cm-route-tabs] buttons named Conditions and Reports), so the no-number rule was not checked`);
      else if (numbered.length) fail(`${d}: the tab bar prints a number on a tab (${[...new Set(numbered)].join(", ")}); a tab is its word only`);
      else ok(`${d}: reports on Reports, none on Conditions, and no number on the tab bar`);
    }
  }
  // The bare crag route is the case the whole design turns on — it is 99.5% of the catalog, and
  // it is the one that had nowhere to put a wildfire while the Safety tab was gated on content.
  for (const d of CRAG) {
    if (!hits(located(d), "safety")) fail(`nearby fire: a bare ${d} route cannot see it — no Safety tab, or the panel is not on it`);
    else if (hits(located(d), "overview")) fail(`nearby fire: bare ${d} route renders it on Overview as well`);
    else ok(`nearby fire: on Safety for a bare ${d} route, and only there`);
  }
  // Position (owner, 2026-10-24: "Forecast should be at the top of safety tab"): the FORECAST
  // opens the tab on every route, the fire panel comes straight after it, and the float plan —
  // a dropdown now — closes it. The forecast is asserted PRESENT on this alpine fixture, which
  // also has a Conditions tab: before 2026-10-24 it was left off Safety for such routes.
  const st = text(render(located("alpine"), "safety"));
  const iF = st.search(FIRE), iB = st.indexOf("Committing objective"), iW = st.indexOf("Weather & mountain forecasts");
  // Since 2026-11-11 (owner) the forecast is NOT repeated on Safety for a route whose Conditions tab
  // carries it (this alpine fixture has one), and "Got beta?" is off Safety on every route.
  if (iB < 0) fail("ANCHOR LOST: the Safety tab's float-plan banner was renamed — update this guard");
  else if (iW >= 0) fail("forecast: duplicated onto the Safety tab of a route that has a Conditions tab");
  else if (/Got beta\?|Know this (route|climb|problem)\?/.test(st)) fail("\"Got beta?\" is back on the Safety tab");
  else if (!(iF < iB)) fail("Safety order broke: the fire panel, then the float plan");
  else ok("Safety order: no repeated forecast, no Got beta, the fire panel above the float plan");
}

/* ── a SPORT route must be able to say it needs natural gear ─────────────────────────────────
   RouteGearCheck used to take an early branch for `sport` and render a computed quickdraw note
   instead of the RACK box. That is right for a pure sport line — the rack IS draws — and it
   meant a sport route with one unbolted pitch had nowhere to say so. (That branch is deleted:
   RouteGearCheck is mounted only off CRAG_CATS, so once crag routes moved to CragRack it could
   never run. CragRack's rackItems are what carry the natural gear now, asserted below.)
   `wa_technicians_of_the_sacred` is a 6-pitch 5.12c whose own pitch 6 reads "Hand crack,
   natural gear; only unbolted pitch"; a party racking off that page brings draws and arrives
   with nothing to place. Measured: 3 of 2,714 WA sport routes are in that position.
   This belongs in check:bare because bare-vs-enriched is exactly the axis it fails on — the
   quickdraw note renders identically either way, so nothing else here would notice.
   Both directions are asserted: a stock rack must NOT be printed under the note, or it
   restates the note above it and re-creates the duplication mergeGearList exists to remove. */
{
  /* 2026-10-07 owner decision: a sport, trad or boulder route shows ONLY its own rack, as item +
     quantity, and no GEAR section ("What to bring", ROPEWORK, the stock per-discipline list).
     So the two directions asserted here are: a stated rack reaches the screen with its quantity,
     and a route with none renders no stock kit and no gear section.
     Later the same day the owner ruled that an EMPTY section stays on the page as a placeholder
     for climbers to fill — so a crag with no rack shows the RACK/PADS card holding only an
     "Add the rack" prompt. That is asserted too: a prompt, never a stock list. */
  const sportBase = { ...bare("sport", "5.12c"), pitches: 6 };
  const items = [{ item: "quickdraws", qty: 12 }, { item: "cams", sizes: "#0.5-#3", qty: 1 }];
  for (const d of ["sport", "trad", "bouldering"]) {
    const base = d === "sport" ? sportBase : bare(d, d === "bouldering" ? "V4" : "5.9");
    const withItems = text(render({ ...base, rackItems: d === "bouldering" ? null : items, pads: d === "bouldering" ? 3 : undefined }, "planner")); // the RACK card is on the crag Plan tab since 2026-12-02
    if (!(d === "bouldering" ? /PADS/ : /RACK/).test(withItems)) fail(`ANCHOR LOST: a ${d} route with a stated rack no longer renders the RACK card — this guard checked nothing`);
    else if (d !== "bouldering" && !(withItems.includes("quickdraws") && withItems.includes("\u00d712"))) fail(`rack: a ${d} route's rack items lose their quantity`);
    else if (d === "bouldering" && !(withItems.includes("crash pads") && withItems.includes("\u00d73"))) fail("rack: a boulder route's pads do not reach the RACK card");
    else ok(`rack: a ${d} route's own rack reaches the screen with its quantities`);
    const none = text(render(base, "planner"));
    if (/What to bring|ROPEWORK|GEAR & ESSENTIALS|Standard rack for this discipline/.test(none))
      fail(`rack: a ${d} route with no rack of its own still prints a stock gear section — the stock kit is not shown for crag routes`);
    else if (!/No rack listed yet|No quickdraw count yet|No pad count yet/.test(none))
      fail(`rack: a ${d} route with no rack of its own shows no placeholder to add one`);
    else ok(`rack: a ${d} route with no rack of its own shows an add-the-rack placeholder and no stock kit`);
    /* Owner note 2026-10-21, "add back the beta section": an empty crag BETA returned null and
       left no place for beta at all. It is an EmptySection now; a route WITH beta prints it. */
    const noneOv = text(render(base, "overview")); // BETA stays on Overview
    if (!/BETA/.test(noneOv) || !noneOv.includes("No beta yet")) fail(`beta: a ${d} route with no beta shows no BETA section to add it`);
    else if (!text(render({ ...base, beta: ["Stem the corner to the rest."] }, "overview")).includes("Stem the corner to the rest.")) fail(`beta: a ${d} route's own beta no longer reaches the BETA section`);
    else ok(`beta: a ${d} route shows its BETA section, empty or not`);
    /* Owner note 2026-12-25: where the crux is left the facts card and heads BETA, on every discipline.
       Once on Overview, after the BETA heading; and an empty one is still addable there. */
    const CX = "ZZCRUXZZ the bulge above the ledge";
    const cxOv = text(render({ ...base, crux: CX }, "overview"));
    const cxAt = cxOv.indexOf("ZZCRUXZZ");
    if (cxOv.split("ZZCRUXZZ").length - 1 !== 1) fail(`crux: on a ${d} route where the crux is renders ${cxOv.split("ZZCRUXZZ").length - 1} times on Overview, not once`);
    else if (cxAt < cxOv.lastIndexOf("BETA", cxAt) || cxOv.lastIndexOf("BETA", cxAt) < 0) fail(`crux: on a ${d} route where the crux is does not sit in the BETA section`);
    else if (!/\+ Crux/.test(noneOv)) fail(`crux: a ${d} route with no crux on file shows no "+ Crux" in BETA to add it`);
    else ok(`crux: a ${d} route says where the crux is once, in BETA, and can add it when empty`);
  }
  /* ...and the same on the disciplines that block does not loop: no Crux row in TECHNICAL STATS, THE CLIMB or the facts card. */
  for (const d of ["toprope", "aid", "scrambling", ...ALPINE]) {
    const base = bare(d, d === "ice" ? "WI4" : d === "mixed" ? "M5" : d === "mountaineering" ? "Class 2" : d === "scrambling" ? "Class 4" : "5.8");
    const t = text(render({ ...base, crux: "ZZCRUXZZ the gully low on the route" }, "overview"));
    const at = t.indexOf("ZZCRUXZZ"), n = t.split("ZZCRUXZZ").length - 1;
    if (n !== 1) fail(`crux: on a ${d} route where the crux is renders ${n} times on Overview, not once`);
    else if (t.lastIndexOf("BETA", at) < 0 || /TECHNICAL STATS|THE CLIMB|FACTS/.test(t.slice(t.lastIndexOf("BETA", at), at))) fail(`crux: on a ${d} route where the crux is does not sit in the BETA section`);
    else if (!/\+ Crux/.test(text(render(base, "overview")))) fail(`crux: a ${d} route with no crux on file shows no "+ Crux" in BETA to add it`);
    else ok(`crux: a ${d} route says where the crux is once, in BETA`);
  }
}

/* ── A SPORT OR TRAD ROUTE ON A PEAK shows its RACK and nothing else ───────────────────────────
   Owner's note, 2026-12-02: "For sport and trad routes, remove gear and essentials section. Just keep
   rack. Also rack is generic for every route." At a crag that already held (the block above). But
   catOf() reads a trad line that climbs a PEAK as alpine, so its Plan tab mounted the alpine GEAR
   group: the stock alpine rack on every such route, the GEAR & ESSENTIALS packing list, and a
   "No gear or rack listed" note in a section of its own, apart from the card it was about.
   Asserted both ways: the trad route loses the stock rack and the packing list and keeps a prompt
   INSIDE the rack card; what its own record names still prints; and a true alpine route keeps the
   GEAR group (so the trad assertions are not passing on a page that renders no gear at all). */
{
  const peak = { ...bare("trad", "5.9")._dbArea, areaType: "peak" };
  const tradPeak = { ...bare("trad", "5.9"), id: "probe_trad_peak", _dbArea: peak };
  const none = text(render(tradPeak, "planner"));
  const alp = text(render({ ...bare("alpine", "5.8"), mountainId: "probe_peak" }, "planner"));
  if (!/GEAR & ESSENTIALS/.test(alp) || !/Standard rack for this discipline/.test(alp)) fail("ANCHOR LOST: an alpine route's Plan tab no longer renders the GEAR group with its stock rack — the trad-on-a-peak assertions checked nothing");
  else if (!/No rack recorded for this route/.test(alp)) fail("rack: an alpine route showing the stock rack no longer says, in the RACK card, that it is not this route's own");
  else if (/No gear or rack listed/.test(alp) || /No gear or rack listed/.test(none)) fail("rack: the missing-rack note is back as a section of its own, apart from the RACK card");
  else if (!/RACK/.test(none)) fail("rack: a trad route on a peak renders no RACK card on its Plan tab");
  else if (/GEAR & ESSENTIALS|Standard rack for this discipline|Light rack|No ropework notes yet/.test(none)) fail("rack: a trad route on a peak still prints the stock alpine rack, the packing list or an empty ropework prompt");
  else if (!/No rack listed yet/.test(none) || !/Add the rack/.test(none)) fail("rack: a trad route on a peak with no rack shows no add-the-rack prompt in its RACK card");
  else ok("rack: a trad route on a peak shows RACK alone, with the add-the-rack prompt inside the card and no stock kit");
  const own = text(render({ ...tradPeak, detailedRack: "Doubles from #0.4 to #3. Ice axe for the approach gully.", whatToBring: ["ZZOWNESSENTIALZZ approach shoes"] }, "planner"));
  if (!own.includes("Doubles from #0.4 to #3")) fail("rack: a trad route on a peak loses its own stated rack");
  else if (/No rack listed yet|No rack recorded for this route/.test(own)) fail("rack: a trad route on a peak with a rack of its own is still told it has none");
  else if (!own.includes("ZZOWNESSENTIALZZ") || !/Ice axe for the approach gully/.test(own)) fail("rack: what a trad route's own record names beyond the rack reaches no screen once GEAR & ESSENTIALS is gone");
  else ok("rack: a trad route on a peak prints its own rack, and what its record names beyond the rack, with no stock list");
}

/* ── GEAR BETA reaches the rack card on every roped discipline ─────────────────────────────────
   What a climber BROUGHT (a logged ascent's `gearBeta`) renders as "Rack beta" at the foot of the
   rack card, and nowhere else: #2363 took it out of CLIMBER BETA so one fact was not two boxes.
   But the only other copy for a crag route sat in a `sport` branch of RouteGearCheck, which is
   mounted only OFF CRAG_CATS — so on trad, sport, toprope and aid it reached NO screen, and nothing
   here noticed, because a bare route carries no activity. RackBetaList is now the one list, under
   RouteRackBox (alpine, on Plan) and CragRack (crag, on Overview). Bouldering is excluded on
   purpose: the log form asks for gear beta on a roped climb only.
   Both cases carry the beta with NO rack of their own, the shape most routes have, so the list
   must ride on the placeholder card too. */
{
  const GB = "ZZGEARBETAZZ doubles in the hand sizes";
  const act = [{ user: "Probe Climber", date: "2026-06-01", gearBeta: GB }];
  for (const [d, tab] of [["trad", "planner"], ["sport", "planner"], ["toprope", "planner"], ["aid", "planner"], ["alpine", "planner"]]) {
    const t = text(render({ ...bare(d, "5.9"), activity: act }, tab));
    const n = t.split("ZZGEARBETAZZ").length - 1;
    if (!/RACK/.test(t)) fail(`ANCHOR LOST: a bare ${d} route renders no RACK card on ${tab} — this check read nothing`);
    else if (n === 0) fail(`gear beta: a ${d} climber's logged gear beta reaches no screen (rack card on ${tab})`);
    else if (n > 1) fail(`gear beta: a ${d} climber's gear beta renders ${n} times on ${tab} — one fact, one box`);
    else if (!/Rack beta/.test(t)) fail(`gear beta: on a ${d} route it renders, but not under the rack card's "Rack beta"`);
    else ok(`gear beta: a ${d} route shows a climber's gear beta once, under the rack (${tab})`);
  }
  const tb = text(render({ ...bare("bouldering", "V4"), activity: act }, "overview"));
  if (tb.includes("ZZGEARBETAZZ")) fail("gear beta: a boulder problem renders gear beta — the log form never asks for it there");
  else ok("gear beta: not on a boulder problem");
}

// 6. ROUTE FACTS — one set of guidebook facts on every crag discipline.
//    OWNER RULE 2026-10-07: every fact the DISCIPLINE has is listed even when the route states none,
//    as "Not on file yet" with an "Add what you know" link — a placeholder for climbers to fill, never
//    an "unknown" that reads as a fact, and never a value the route does not have. Facts the
//    discipline does not have (bolts on a boulder, landing on a sport line) and facts that are not
//    a discipline question (Also called, Variations, FFA/FWA, Sun, Descent) stay absent.
//    REPUTATION (guide_stars) is on no route at all since 2026-12-24 (owner): the enriched case fails if it returns.
//    Still: no "Season TBD", and a crag route's breakdown/climate render on Overview.
{
  const FACT_LABELS = ["Reputation", "Bolts", "Descent", "Aspect", "Season", "Also called", "Variations", "First Free Ascent", "First Winter Ascent", "Sun", "Wet", "Rock quality", "Fixed gear"];
  const segs = (h) => h.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, "\n").split("\n").map((x) => x.trim()).filter(Boolean);
  // ROCK, the old CONDITIONS section (Wet, Rock quality) sits on the CONDITIONS TAB on a discipline that has one
  // (owner, 2026-11-14: "remove the CONDITIONS section, we already have a conditions subtab"). Every route has
  // a Conditions tab since 2026-12-02 (owner), aid included, so aid's ROCK left Overview too.
  const COND_TAB = ["sport", "trad", "toprope", "bouldering", "aid"];
  // Aspect, Sun and Season left it on 2026-11-25 (owner note: "season is redundant in some sections on conditions tab?
  // Same with sun aspect? Can we combine"): ASPECT & SUN and the one SEASON section state them, so a facts row would
  // say them again. FACT_LABELS still lists them, so a row that comes back is a STRAY.
  const COND_FACTS = ["Rock quality", "Wet"];
  // Its heading was ROCK & SEASON (owner, 2026-11-14: "CONDITIONS" repeated the tab's name); ROCK since its season left.
  const COND_HEAD = "ROCK";
  // Where a crag route's facts render: Overview, plus the Conditions tab where the ROCK & SEASON section lives.
  const factsHtml = (r, d, extra) => render(r, "overview", extra) + render(r, "planner", extra) + (COND_TAB.includes(d) ? render(r, "forecast", extra) : ""); // RACK and GEAR & SAFETY facts are on the crag Plan tab since 2026-12-02
  const condSegs = (r, d, extra) => { const s = segs(render(r, COND_TAB.includes(d) ? "forecast" : "overview", extra)); const i = s.indexOf(COND_HEAD); return i < 0 ? s : s.slice(i); };
  for (const d of CRAG) {
    // ROUTE FACTS is on Overview; the RACK (PADS) and GEAR & SAFETY facts are on the crag Plan tab since 2026-12-02, so read both.
    const html = (cache.get(d + "/overview") || render(bare(d, "5.9"), "overview")) + render(bare(d, "5.9"), "planner");
    const t = text(html), sg = segs(html);
    // A boulder problem's card is PROBLEM FACTS (owner's note: "we call bouldering problems not routes").
    const factsHead = d === "bouldering" ? "PROBLEM FACTS" : "ROUTE FACTS";
    if (!t.includes(factsHead)) fail(`ANCHOR LOST: ${d} overview no longer titles its facts card ${factsHead} — this section checked nothing`);
    if (d === "bouldering" && t.includes("ROUTE FACTS")) fail("bare bouldering problem: its facts card is titled ROUTE FACTS — a boulder line is a PROBLEM");
    const WANT = { bouldering: ["Location", "Landing", "Crash pads", "Start", "Rock quality", "Wet"],
      sport: ["Location", "Bolts", "Protection", "Anchor", "Rock quality", "Wet"],
      trad: ["Location", "Protection", "Anchor", "Rock quality", "Wet", "Fixed gear"],
      toprope: ["Location", "Anchor", "Rock quality", "Wet"],
      aid: ["Location", "Anchor", "Rock quality", "Wet", "Fixed gear"] }[d];
    if (!WANT) fail(`ANCHOR LOST: no expected fact list for crag discipline ${d} — add one`);
    const onTab = COND_TAB.includes(d);
    const WANT_OV = (WANT || []).filter((l) => !onTab || !COND_FACTS.includes(l));
    const OV_HEADS = ["WHERE IT STARTS", "GEAR &amp; SAFETY"].concat(onTab ? [] : [COND_HEAD]);
    // ONE LINE PER SECTION (owner, 2026-11-13): a crag route lacked 8-11 facts on 95% of 303,571 routes, so
    // the missing ones no longer get a "Not on file yet" row each. Each section lists what it has, then ONE
    // "Not on file yet" line whose every name is its own "+ <Fact>" button (one tap per gap, as before).
    const add = (l) => sg.indexOf("+ " + l);
    const missing = WANT_OV.filter((l) => add(l) < 0);
    const stray = FACT_LABELS.filter((l) => !WANT_OV.includes(l) && (sg.includes(l) || sg.includes("+ " + l)));
    const oldRows = WANT_OV.filter((l) => sg[sg.indexOf(l) + 1] === "Not on file yet");
    const lines = sg.filter((x) => x === "Not on file yet").length;
    if (missing.length) fail(`bare ${d} route: these discipline facts have no "+ <Fact>" button on a Not-on-file-yet line: ${missing.join(", ")}`);
    else if (stray.length) fail(`bare ${d} route: ROUTE FACTS offers facts that are not this discipline's (${stray.join(", ")})`);
    else if (oldRows.length) fail(`bare ${d} route: ${oldRows.join(", ")} still render as a "Not on file yet" ROW each — they belong on the section's one line`);
    else if (lines > 5) fail(`bare ${d} route: ${lines} "Not on file yet" lines — expected at most one per place (the card, WHERE IT STARTS, RACK, GEAR & SAFETY, ROCK)`);
    else if (!OV_HEADS.every((h) => sg.includes(h))) fail(`ANCHOR LOST: ${d} overview lacks a ${OV_HEADS.join(" / ").replace("&amp;", "&")} section heading`);
    else if (onTab && (sg.includes(COND_HEAD) || sg.includes("CONDITIONS"))) fail(`bare ${d} route: Overview still has a ROCK (formerly ROCK & SEASON, CONDITIONS) section — it belongs on the Conditions tab`);
    else if ([["Location", "WHERE IT STARTS"], [d === "bouldering" ? "Landing" : "Anchor", "GEAR &amp; SAFETY"]].concat(onTab ? [] : [["Rock quality", COND_HEAD]]).some(([l, h]) => add(l) < sg.indexOf(h)))
      fail(`bare ${d} route: a fact renders outside its section (Location under WHERE IT STARTS, Anchor under GEAR & SAFETY, Rock quality under ROCK)`);
    else ok(`bare ${d} route: every ${d} fact is a "+ <Fact>" on its section's one Not-on-file-yet line, and nothing else`);
    if (onTab) {
      // Since 2026-12-16 the ROCK facts sit INSIDE the score card's ROCK & DRYING (owner: "Rock needs to be near rock
      // and drying ... it seems redundant"). The card writes its headings in sentence case (CSS uppercases them), and a
      // server render never has a forecast, so here they sit under the card's fallback "Rock" heading, the one it
      // draws while the forecast loads or when it fails. Either heading counts; a SECOND one (the old standalone ROCK
      // section coming back beside the card's) is a duplicate.
      const cg = segs(cache.get(d + "/forecast") || render(bare(d, "5.9"), "forecast"));
      const ROCK_HEADS = ["Rock", "Rock &amp; drying", COND_HEAD];
      const hs = cg.map((x, i) => (ROCK_HEADS.includes(x) && cg[i + 1] !== "Not on file yet" ? i : -1)).filter((i) => i >= 0 && !(cg[i] === "Rock" && i > 0 && ROCK_HEADS.includes(cg[i - 1])));
      const h = hs.length ? hs[0] : -1;
      const off = COND_FACTS.filter((l) => cg.indexOf("+ " + l) < 0 || cg.indexOf("+ " + l) < h);
      if (h < 0) fail(`ANCHOR LOST: bare ${d} route's Conditions tab has no ROCK & DRYING (or ROCK) section heading`);
      else if (cg.filter((x) => x === COND_HEAD).length) fail(`bare ${d} route: the Conditions tab still draws the standalone ROCK section beside the score card's — its facts belong in ROCK & DRYING`);
      else if (off.length) fail(`bare ${d} route: the Conditions tab's rock section lacks a "+ <Fact>" for ${off.join(", ")}`);
      else ok(`bare ${d} route: ROCK (${COND_FACTS.join(", ")}) is in the Conditions tab's rock section, not Overview, and drawn once`);
    }
    // THE PROTECTION RATING IS NOT RACK (owner note, 2026-12-23): it grades the lead, so it sits in ROUTE FACTS on
    // Overview, filled or as its Add, and never on the Plan tab where RACK is. A rating stored on the grade
    // ("5.9 R") counts as on file.
    if (WANT.includes("Protection")) {
      const at = (r, tab) => segs(render(r, tab));
      const none = bare(d, "5.9"), own = { ...bare(d, "5.9"), protRating: "PG-13" }, welded = bare(d, "5.9 R");
      const has = (s) => s.includes("Protection"), adds = (s) => s.includes("+ Protection");
      const plan = [none, own, welded].map((r) => at(r, "planner"));
      if (!plan.every((s) => s.includes("RACK"))) fail(`ANCHOR LOST: ${d} Plan tab draws no RACK card — the protection-rating check read nothing`);
      else if (plan.some((s) => has(s) || adds(s))) fail(`${d} route: the protection rating is on the Plan tab (RACK) — it belongs in ROUTE FACTS`);
      else if (!adds(at(none, "overview"))) fail(`bare ${d} route: ROUTE FACTS has no "+ Protection"`);
      else if ([own, welded].some((r) => !has(at(r, "overview")) || adds(at(r, "overview")))) fail(`${d} route: a stated protection rating (own field, or on the grade) is missing from ROUTE FACTS or still offered as "+ Protection"`);
      else ok(`${d} route: the protection rating is in ROUTE FACTS, not RACK, and one on the grade counts as on file`);
    }
    if (t.includes("Season TBD")) fail(`bare ${d} route: header strap says "Season TBD" — a crag route states a season only when it has one`);
  }
  // CRAG-WIDE FACTS (owner, 2026-11-13: consolidate to the crag, sub-area or peak). A route with no season of its
  // own shows its area's (or an ancestor's); and where the page can open the area's editor, the missing
  // Season and Aspect are added to the AREA, while a route fact (Location) stays the route's.
  {
    const withSeason = { ...bare("sport", "5.10a"), _dbArea: { ...bare("sport", "5.10a")._dbArea, seasonMonths: [4, 5, 6, 7, 8, 9, 10] } };
    // Since 2026-11-25 the season is stated in the ONE SEASON section, not a ROCK & SEASON row (owner note: "season is
    // redundant in some sections on conditions tab ... combine").
    const seasonSegs = (r, d) => { const x = segs(render(r, ["sport", "trad", "toprope", "bouldering"].includes(d) ? "forecast" : "overview")); const i = x.indexOf("SEASON"); return i < 0 ? [] : x.slice(i, i + 4); };
    const sg1 = seasonSegs(withSeason, "sport");
    const l1 = sg1.find((x) => /\(the crag(?:'|&#x27;)s season\)/.test(x));
    if (!l1 || !/Apr/.test(l1)) fail(`crag season: a route on a crag with season_months Apr-Oct shows ${JSON.stringify(sg1)} under SEASON — expected the crag's season`);
    else if (segs(render(withSeason, "forecast")).includes("No season information for this climb yet")) fail("crag season: SEASON says it has nothing although the crag states a season");
    else ok("crag season: a route with no season of its own shows its crag's in SEASON, marked as the crag's");
    const ancestor = { ...bare("trad", "5.9"), _dbArea: { ...bare("trad", "5.9")._dbArea, areaType: "wall", seasonMonths: null, ancestorSeasonMonths: [5, 6, 7, 8, 9] } };
    const sg2 = seasonSegs(ancestor, "trad");
    if (!sg2.some((x) => /\(the area(?:'|&#x27;)s season\)/.test(x))) fail(`crag season: a wall with no season under a crag that has one shows ${JSON.stringify(sg2)} under SEASON — expected the ancestor's season`);
    else ok("crag season: a wall with none inherits its parent area's season");
    // An ice or mixed line never inherits: an area's season is researched for its rock (lib/seasonText.js).
    const ice = { ...bare("ice", "WI3"), _dbArea: { ...bare("ice", "WI3")._dbArea, seasonMonths: [6, 7, 8] } };
    if (/the crag(?:'|&#x27;)s season/.test(render(ice, "forecast"))) fail("crag season: an ICE route printed its crag's rock season as its own");
    else ok("crag season: an ice route does not inherit its crag's rock season");
    // The Season and Aspect Adds still go to the CRAG's editor when the route states none (owner, 2026-11-13). They
    // moved off the facts rows into SEASON's and ASPECT & SUN's pencils; under static render no click runs, so the
    // wiring is read from RouteDetail.jsx itself.
    const rd = fs.readFileSync(path.join(ROOT, "RouteDetail.jsx"), "utf8");
    if (!/const seasonEdit=function\(\)\{if\(String\(route\.season\|\|""\)\.trim\(\)\|\|!areaFactEdit\)openFix\("season"\);else areaFactEdit\("season_months"\);\};/.test(rd)) fail("crag-wide Add: SEASON's pencil no longer opens the crag's editor for a route with no season of its own");
    else if (!/if\(_k==="aspect"&&areaFactEdit&&!String\(route\.aspect\|\|""\)\.trim\(\)\)areaFactEdit\("aspect"\)/.test(rd)) fail("crag-wide Add: ASPECT & SUN's pencil no longer opens the crag's editor for a route with no facing of its own");
    else ok("crag-wide Add: SEASON's and ASPECT & SUN's pencils open the crag's editor when the route states none");
    const sg4 = segs(factsHtml({ ...bare("sport", "5.10a"), _dbArea: { ...bare("sport", "5.10a")._dbArea, areaType: "area" } }, "sport", { onSubmitAreaEdits: () => Promise.resolve(true) }));
    if (sg4.some((x) => / · (crag|area)$/.test(x))) fail("crag-wide Add: an area the area page does not let climbers edit (area_type 'area') still sends Season/Aspect to its editor");
    else ok("crag-wide Add: on a non-editable area type, Season/Aspect fall back to the route's own Add");
  }
  for (const d of ["sport", "trad", "toprope", "aid"]) {
    const r = { ...bare(d, "5.10a"), pitches: 2, bolts: 9, guideStars: 3, aspect: "SW", season: "Apr-Oct", descent: "Lower from chains.",
      altNames: ["ZZALTNAMEZZ"], variations: ["ZZVARIATIONZZ 5.11a"], fa: "A. Climber 1970", ffa: "B. Free 1980", fwa: "C. Winter 1990" };
    const html = factsHtml(r, d);
    const t = text(html), sg = segs(html);
    const want = ["Bolts", "Descent", "Also called", "Variations", "First Free Ascent", "First Winter Ascent"].filter((l) => !sg.includes(l));
    // Aspect and Season are NOT facts rows (2026-11-25): ASPECT & SUN and SEASON state them, once.
    const dupRows = ["Aspect", "Season", "Sun"].filter((l) => sg.includes(l));
    if (want.length) fail(`enriched ${d} route: ROUTE FACTS is missing ${want.join(", ")}`);
    else if (dupRows.length) fail(`enriched ${d} route: ${dupRows.join(", ")} is a facts row again — ASPECT & SUN / SEASON state it`);
    else if (sg.includes("Reputation") || t.includes("★★★☆")) fail(`enriched ${d} route: the guidebook stars are drawn again — the owner removed Reputation (2026-12-24)`);
    else if (!t.includes("ZZALTNAMEZZ") || !t.includes("ZZVARIATIONZZ 5.11a") || !t.includes("B. Free 1980") || !t.includes("C. Winter 1990"))
      fail(`enriched ${d} route: a ROUTE FACTS label rendered without its value`);
    else ok(`enriched ${d} route: every ROUTE FACTS row renders with its value`);
    // Aid's SEASON moved to its Conditions tab with the merge (owner, 2026-12-02); it used to sit on Overview.
    if (!(d === "aid" ? text(render(r, "forecast")) : t).includes("Apr-Oct")) fail(`enriched ${d} route: season missing`);
  }
  // NO season in the header strap, on any discipline (owner, 2026-11-18: "Remove the dates ie Oct-Apr from the
  // header"). Until then this asserted the opposite. The season is still on the page: the ROUTE FACTS row above.
  // And the protection rating stored on the grade ("5.9 PG13") is its own pill right after the grade pill.
  for (const d of ["sport", "trad", "toprope", "aid", "bouldering", "alpine"]) {
    const html = render({ ...bare(d, d === "bouldering" ? "V3 R" : "5.9 PG13"), season: "ZZSEASONZZ" }, "overview");
    // Anchored on data-header-strap: the strap's 2-line clamp is gone (it wraps now, owner note 2026-10-29: text cut off).
    const strap = (html.match(/data-header-strap="1"/g) || []).length;
    if (!strap) fail("ANCHOR LOST: the header strap's data-header-strap marker moved — update this guard");
    if (/data-header-strap="1"[^>]*>[^<]*ZZSEASONZZ/.test(html)) fail(`${d}: the header strap prints the season — it belongs to ROUTE FACTS and the Conditions tab only`);
    else ok(`${d}: no season in the header strap`);
    const [g, p] = d === "bouldering" ? ["V3", "R"] : ["5.9", "PG13"];
    if (!new RegExp(">" + g.replace(".", "\\.") + "</span><span[^>]*>" + p + "</span>").test(html)) fail(`${d}: the header does not draw the protection rating ${p} as its own pill right after the grade ${g}`);
    else ok(`${d}: protection rating ${p} is its own pill right after the grade`);
  }
  // THE FIGURES STRIP: each discipline's own set, figures only, never the walk in (owner note, 2026-12-26: "Remove
  // walk in from the upper data section on the header ... It needs to mainly be data"). Bare = every cell says Add.
  for (const [d, g, want] of [["sport", "5.9", ["Pitches", "Length", "Bolts"]], ["trad", "5.9", ["Pitches", "Length"]], ["toprope", "5.9", ["Length"]],
    ["aid", "5.9 C1", ["Pitches", "Length"]], ["bouldering", "V3", ["Height", "Pads"]], ["alpine", "5.9", ["Dist", "Gain"]]]) {
    const adds = [...render({ ...bare(d, g), pitches: null }, "overview").matchAll(/data-cm-hdr-add="([^"]+)"/g)].map((m) => m[1]);
    const exp = [...want, "★"];
    if (adds.join() !== exp.join()) fail(`${d}: a bare route's header strip asks for [${adds}], expected [${exp}]`);
    else ok(`${d}: header strip asks for ${want.join(", ")} and a rating`);
  }
  {
    const h = render({ ...bare("sport", "5.10a"), pitches: 3, routeFt: 280, bolts: 27, _dbArea: { id: "zz", areaType: "crag", approachMin: 13, approach: "Up the trail." } }, "overview");
    const strip = text(h.slice(h.indexOf('data-header-strap="1"'), h.indexOf("data-cm-route-tabs")));
    if (/walk in/i.test(strip)) fail("sport: the header prints the walk in; it belongs to the Plan tab");
    else if (!/\b3\s+Pitches\b/.test(strip) || !/\b27\s+Bolts\b/.test(strip) || !/Length/.test(strip)) fail(`sport: the filled header strip lost a figure: ${strip}`);
    else if (/3 pitches|long\b/.test(strip)) fail(`sport: pitches or length is said in the strap and again in the strip: ${strip}`);
    else ok("sport: pitches, length and bolts are header figures, said once, and the walk in is not there");
  }
  // A crag route with a breakdown and a climate box but nothing that opens Plan: the breakdown on
  // Overview, CLIMATE & SEASON on the Conditions tab (owner note 2026-10-24) and NOT on Overview.
  {
    const r = { ...bare("trad", "5.9"), pitches: 2, pitchDetail: [{ n: 1, grade: "5.8", notes: "ZZPITCHONEZZ corner" }, { n: 2, grade: "5.9", notes: "roof" }],
      climate: { typical: "ZZCLIMATEZZ dry summers." } };
    // Since 2026-12-02 the crag's ROUTE BREAKDOWN is on its Plan tab, once, and not on Overview.
    const t = text(render(r, "planner"));
    if (!t.includes("ROUTE BREAKDOWN") || !t.includes("ZZPITCHONEZZ")) fail("crag route: its ROUTE BREAKDOWN is not on the Plan tab");
    else ok("crag route: ROUTE BREAKDOWN renders on Plan");
    const withPlan = text(render({ ...r, approach: "Walk the trail." }, "planner"));
    const n1 = (withPlan.match(/ZZPITCHONEZZ/g) || []).length;
    if (n1 !== 1) fail(`crag route with an approach: breakdown x${n1} on Plan — must render exactly once`);
    else ok("crag route with an approach: breakdown renders once, on Plan");
    if ((text(render(r, "overview")).match(/ZZPITCHONEZZ/g) || []).length) fail("crag route: ROUTE BREAKDOWN is left on Overview as well");
    else ok("crag route: ROUTE BREAKDOWN is not repeated on Overview");
    // The climate (part of the one SEASON section since 2026-11-25): exactly once across the whole page, and that once on Conditions.
    // A crag's trip plan, shape and camps are its PLAN tab's since 2026-12-02 (they drew it on Overview before), so a trad
    // route is counted on Plan AND Overview: a climate left on either is a second copy (review of #4238).
    for (const [d, g, tabs] of [["trad", "5.9", ["planner", "overview"]], ["alpine", "5.6", ["planner"]]]) {
      const rr = { ...bare(d, g), approach: "Walk the trail.", climate: { typical: "ZZCLIMATEZZ dry summers." } };
      const onCond = (text(render(rr, "forecast")).match(/ZZCLIMATEZZ/g) || []).length;
      const elsewhere = tabs.reduce((n, t) => n + (text(render(rr, t)).match(/ZZCLIMATEZZ/g) || []).length, 0);
      if (onCond !== 1 || elsewhere !== 0) fail(`${d}: CLIMATE & SEASON x${onCond} on Conditions, x${elsewhere} on ${tabs.join(" + ")} — it belongs once, on Conditions`);
      else ok(`${d}: climate (in SEASON) renders once, on the Conditions tab`);
    }
    // AID gained a Conditions tab on 2026-12-02 (owner): its SEASON (and climate) moved
    // there from Overview, once, and must not be left behind on Overview as well.
    {
      const rr = { ...bare("aid", "C2"), climate: { typical: "ZZCLIMATEZZ dry summers." } };
      const onCond = (text(render(rr, "forecast")).match(/ZZCLIMATEZZ/g) || []).length;
      const ov = (text(render(rr, "overview")).match(/ZZCLIMATEZZ/g) || []).length;
      if (onCond !== 1 || ov !== 0) fail(`aid: CLIMATE & SEASON x${onCond} on Conditions, x${ov} on Overview — it belongs once, on Conditions`);
      else ok("aid: SEASON and its climate render once, on the Conditions tab");
    }
    // ONE SEASON SECTION (owner note 2026-11-25: "season is redundant in some sections on conditions tab? Same with sun
    // aspect? Can we combine if so"). The Conditions tab said the season three times (SEASONAL GUIDANCE, the Season row
    // of ROCK & SEASON, CLIMATE & SEASON) and the score card titled its climate chart "Season" too. Now: ONE heading
    // SEASON, the old three headings gone, the crag's season printed once, and its window, calendar and climate inside it.
    for (const [d, g] of [["trad", "5.9"], ["bouldering", "V3"], ["alpine", "5.6"]]) {
      const rr = { ...bare(d, g), season: d === "alpine" ? "ZZSEASONZZ July to September" : undefined,
        climate: { typical: "ZZCLIMATEZZ dry summers." },
        _dbArea: { ...bare(d, g)._dbArea, seasonMonths: [4, 5, 9, 10], aspect: "SW" } };
      const cs = segs(render(rr, "forecast"));
      const heads = cs.filter((x) => x === "SEASON").length;
      const old = ["SEASONAL GUIDANCE", "CLIMATE &amp; SEASON", "ROCK &amp; SEASON"].filter((h) => cs.includes(h));
      /* The tab BODY only: since 2026-12-02 the header above every tab carries a Season VALUE that links here (owner: "Overview keeps the value, not the section"), so the page as a whole states it twice by design. */
      const _fh = render(rr, "forecast"), _bi = _fh.indexOf("data-cm-route-tabs");
      const t = text(_bi >= 0 ? _fh.slice(_bi) : _fh);
      const seasonOnce = d === "alpine" ? (t.match(/ZZSEASONZZ/g) || []).length : (t.match(/Apr–May, Sep–Oct|Apr-May, Sep-Oct/g) || []).length;
      const si = cs.indexOf("SEASON"), ci = cs.findIndex((x) => /ZZCLIMATEZZ/.test(x));
      if (heads !== 1) fail(`${d}: the Conditions tab has ${heads} SEASON section headings — expected exactly one`);
      else if (old.length) fail(`${d}: the Conditions tab still has ${old.join(", ").replace(/&amp;/g, "&")} beside the one SEASON section`);
      else if (seasonOnce !== 1) fail(`${d}: the season window prints x${seasonOnce} on the Conditions tab — expected once, in SEASON`);
      else if (!(ci > si)) fail(`${d}: the climate does not sit inside the SEASON section`);
      else if (/\b(Aspect|Sun|Season)\b/.test(cs.slice(cs.indexOf(COND_HEAD)).join("\n").split("\n").filter((x) => x === "Aspect" || x === "Sun" || x === "Season" || x === "+ Aspect" || x === "+ Season").join(" "))) fail(`${d}: an Aspect, Sun or Season facts row is back beside ASPECT & SUN and SEASON`);
      else if (cs.includes("Wall faces")) fail(`${d}: the score card states the wall's facing again ("Wall faces"); ASPECT & SUN states it`);
      else ok(`${d}: ONE SEASON section on the Conditions tab — the window once, its calendar and climate inside, no older season heading`);
    }
  }
}

// 7. A BOULDER line is a PROBLEM, never a "route" (owner's note, 2026-10-21: "we call bouldering
//    problems not routes"). Every tab of a bare boulder problem, visible text AND the names a screen
//    reader or a tooltip reads (aria-label, title, placeholder), must not call it a route. Words
//    that are not the climb's noun stay: "route-finding", "Route finder" (the search tool).
{
  const ALLOWED = /\broute[- ]finding\b|\broute finder\b/gi;
  const attrs = (html) => [...html.matchAll(/\b(?:aria-label|title|placeholder)="([^"]*)"/g)].map((m) => m[1]).join(" · ");
  let bad = 0;
  // ...and the same problem once it HAS a description, a season and a report, which opens the
  // sections a bare row never reaches (the description card, the season note, the consensus).
  const filled = { ...bare("bouldering", "V4"), overview: "Sit start on the low jug, top out right.", season: "Fall through spring",
    activity: [{ date: new Date().toISOString().slice(0, 10), stars: 3, condTags: ["Dry"], user: "Probe climber" }] };
  for (const tab of TABS) {
    for (const [label, html] of [["bare", cache.get("bouldering/" + tab)], ["filled", (() => { try { return render(filled, tab); } catch (e) { fail(`filled bouldering/${tab} threw: ${e.message.split("\n")[0].slice(0, 120)}`); return ""; } })()]]) {
    if (!html) continue;
    const t = (text(html) + " · " + attrs(html)).replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(ALLOWED, "");
    for (const m of t.matchAll(/[^.·]{0,50}\broutes?\b[^.·]{0,40}/gi)) { fail(`${label} bouldering/${tab}: calls the problem a route — "${m[0].trim()}"`); bad++; }
    }
  }
  if (!text(render(filled, "overview")).includes("Problem description")) fail("ANCHOR LOST: a filled boulder problem's Overview has no \"Problem description\" card — section 7 never saw the description branch");
  if (!cache.get("bouldering/overview")) fail("ANCHOR LOST: no bouldering/overview render — section 7 checked nothing");
  else if (!bad) ok("bare boulder problem: no tab calls it a route");
}

// 8. EVERY SECTION THE DISCIPLINE HAS, EMPTY OR NOT, IN ONE ORDER (owner note 2026-11-25: "Not all
//    routes have a description section. We need to show the sections that we decided match the
//    discipline even if there's no info ... consistent in order of sections too per each
//    discipline"). The sections a discipline has are the ones its edit sheet offers
//    (lib/fieldScope.js); each must be drawn on a route that has nothing in it, under its heading,
//    in the order the filled page draws it. Measured 2026-11-25 against the three most-filled real
//    routes of each discipline and the same rows emptied: a mountain route lost ROUTE DESCRIPTION,
//    BETA, ROUTE BREAKDOWN (the one section for the climb since 2026-12-16; CLIMBING ROUTE was folded into it), ACCESS & REGULATIONS, KNOWN
//    HAZARDS and CLIMATE & SEASON when they were empty (that card is part of SEASON since #4002, whose
//    empty state already shows); a crag route lost ACCESS & REGULATIONS, KNOWN HAZARDS and (under a crag walk-in) the APPROACH heading. #3908 had
//    folded every empty section into one "Help fill this in" list the day before, which is what
//    made the description vanish everywhere; it is reverted.
//    Headings are read off the markers SL (data-section-head) and CardHead (data-card-head) leave,
//    and Head (data-card-head, the enrichment panels' title), so a section counts only when its HEADING is
//    drawn, not when a stray word matches.
//    Not required, on purpose (a rule, not a gap): DESCENT on a single-pitch crag line, RAPPELS on
//    a scramble or a Class 1-3 walk-up, TRIP PROFILE (computed from the pins, not a field),
//    AVALANCHE FORECAST / TODAY (need a forecast zone and snow terrain), PRO TIPS (legacy short beta).
{
  const heads = (html) => {
    const o = []; const rx = /data-(?:section|card)-head=""/g; let mm;
    while ((mm = rx.exec(html))) {
      const seg = html.slice(html.indexOf(">", mm.index) + 1, mm.index + 3000)
        .replace(/<span aria-hidden="true"[^>]*>[^<]*<\/span>/g, "").replace(/<button[\s\S]*?<\/button>/g, " ").replace(/<[^>]+>/g, "\u0001");
      const t = seg.split("\u0001").map((s) => s.trim()).filter(Boolean)[0] || "";
      o.push(t.replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/\s*·.*$/, "").toUpperCase());
    }
    return o;
  };
  // Is `want` drawn, in this order, among the headings `got` (other headings may sit between)?
  const inOrder = (got, want) => { let i = 0; const miss = []; for (const w of want) { const j = got.indexOf(w, i); if (j < 0) miss.push(w); else i = j + 1; } return miss; };
  /* A crag Overview is what the climb IS; its way in, the climb sections and the rack are its Plan tab since 2026-12-02 (owner), in the
     same walking order as a peak: the drive, access, the map, the walk in, the base, the climb, then RACK with GEAR & SAFETY. */
  const CRAG_OV = (desc) => [desc, "TOPO", "BETA", "DIFFICULTY BREAKDOWN"];
  const CRAG_PLAN = (mid) => ["GETTING THERE", "ACCESS & REGULATIONS", "CRAG MAP", "APPROACH", "WHERE IT STARTS", ...mid, "GEAR & SAFETY"];
  /* TRIP PROFILE on a route walked to a summit, empty or not (owner note, 2026-11-26: "Is trip profile on all
     routes that it should be on? Even if there's no data on it?"). Ice and mixed mount it only with legs or a
     trailhead waypoint (tripProfilePertinent), so their bare page does not draw it. */
  const PLAN = (raps, profile) => ["GETTING THERE", "ACCESS & REGULATIONS", "ROUTE TRACK", "WAYPOINTS", "APPROACH", "ROUTE BREAKDOWN", "DESCENT", ...(raps ? ["RAPPELS"] : []), "GEAR", ...(profile ? ["TRIP PROFILE"] : []), "FULL TRIP TIME", "TRIP PLAN", "CAMPING & BIVY"];
  const MTN_OV = ["ROUTE DESCRIPTION", "BETA", "TOPO"];
  /* ALPINE (owner grilling, 2026-12-09): THE OUTING, then THE CLIMB with TOPO right under it, then the description and BETA.
     The bare mountaineering and scrambling routes here are graded 5.9, which catOf() files as alpine, so they read this order too. */
  const ALP_OV = ["THE OUTING", "THE CLIMB", "TOPO", "ROUTE DESCRIPTION", "BETA"];
  const MTN_SAFE = ["KNOWN HAZARDS", "SEASONAL HAZARDS", "FLOAT PLAN"];
  const WANT = {
    trad: { overview: CRAG_OV("ROUTE DESCRIPTION"), planner: CRAG_PLAN(["ROUTE BREAKDOWN", "DESCENT", "RAPPELS"]), safety: ["KNOWN HAZARDS"], forecast: ["SEASON"] },
    sport: { overview: CRAG_OV("ROUTE DESCRIPTION"), planner: CRAG_PLAN(["ROUTE BREAKDOWN", "DESCENT", "RAPPELS"]), safety: ["KNOWN HAZARDS"], forecast: ["SEASON"] },
    toprope: { overview: CRAG_OV("ROUTE DESCRIPTION"), planner: CRAG_PLAN([]), safety: ["KNOWN HAZARDS"], forecast: ["SEASON"] },
    bouldering: { overview: CRAG_OV("PROBLEM DESCRIPTION"), planner: CRAG_PLAN([]), safety: ["KNOWN HAZARDS"], forecast: ["SEASON"] },
    aid: { overview: CRAG_OV("ROUTE DESCRIPTION"), planner: CRAG_PLAN(["DESCENT"]), safety: ["KNOWN HAZARDS"], forecast: ["SEASON"] },
    alpine: { overview: ALP_OV, planner: PLAN(true, true), safety: MTN_SAFE, forecast: ["SEASON"] },
    mountaineering: { overview: ALP_OV, planner: PLAN(true, true), safety: MTN_SAFE, forecast: ["SEASON"] },
    ice: { overview: MTN_OV, planner: PLAN(true), safety: MTN_SAFE, forecast: ["SEASON"] },
    mixed: { overview: MTN_OV, planner: PLAN(true), safety: MTN_SAFE, forecast: ["SEASON"] },
    scrambling: { overview: ALP_OV, planner: PLAN(false, true), safety: MTN_SAFE, forecast: ["SEASON"] },
  };
  let bad = 0;
  for (const [d, tabs] of Object.entries(WANT)) {
    for (const [tab, want] of Object.entries(tabs)) {
      let html = cache.get(d + "/" + tab);
      if (!html) { try { html = render(bare(d, d === "bouldering" ? "V3" : "5.9"), tab); } catch (e) { fail(`${d}/${tab} threw: ${e.message.split("\n")[0].slice(0, 100)}`); bad++; continue; } }
      const got = heads(html);
      if (!got.length) { fail(`ANCHOR LOST: no section heading markers on bare ${d}/${tab} — SL / CardHead lost data-section-head / data-card-head`); bad++; continue; }
      const miss = inOrder(got, want);
      if (miss.length) { fail(`bare ${d}/${tab}: section(s) hidden when empty, or out of order: ${miss.join(", ")} (drawn: ${got.join(" | ")})`); bad++; }
    }
  }
  if (!bad) ok("every discipline draws its sections empty, under their headings, in one order");
  // The filled page uses the same order: a filled description still sits where the empty one does.
  {
    const filled = { ...bare("alpine", "5.6"), overview: "Climb the ridge.", beta: ["A long write-up of the climbing, ".repeat(10)] };
    const miss = inOrder(heads(render(filled, "overview")), ALP_OV);
    if (miss.length) fail(`filled alpine overview: ${miss.join(", ")} missing or out of order`);
    else ok("a filled alpine route draws THE OUTING, THE CLIMB, TOPO, ROUTE DESCRIPTION, BETA in the same order");
  }
}

fs.rmSync(path.dirname(out), { recursive: true, force: true });
console.log(failures
  ? `\ncheck:bare — ${failures} problem(s).`
  : "\ncheck:bare: ok — a route with no enrichment states what it does not know.");
process.exit(failures ? 1 : 0);

// ── Injections for sections 3-5, all five confirmed caught and NAMED (a run that dies for some
//    other reason is not a catch). In RouteDetail.jsx:
//      1. re-gate the tab strip on discipline — `x[0]==="safety"?!cragOnly:true`
//         -> "bare crag route: no Safety tab"
//      2. move the fire panel back to Overview
//         -> "does not render on Safety"
//      3. render it in both places
//         -> "not left behind on Overview" / "renders it on Overview as well"
//      4. demote it below the committing-objective banner
//         -> "no longer the first section on Safety"
//      5. restore the inline CragSafetyNotes on Overview
//         -> "discipline advice duplicated onto Overview"
//    Case 2 is the one that shaped the anchor: matching the panel's "Fire & smoke" HEADING made
//    it pass, because the Safety tab's forecast list links "Fire & smoke — AirNow" and the
//    assertion was reading that. Only the panel's own loading line is unique to the panel.
