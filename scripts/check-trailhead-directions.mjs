import { fileHref } from "./lib/file-href.mjs";
import { NPX, NPX_PRE } from "./lib/npx.mjs";
// ONE way to drive to the trailhead per screen, the coordinates beside it, and a label that
// describes the value under it.
//
// #1437 moved TrailheadCard up under GETTING THERE and dropped the standalone "Directions to
// trailhead" button that used to stand there — the two resolved the same trailheadPoint(), so the
// page was offering one destination twice, and printing the road name and status twice with it.
// That fix has no gate: its check is scripts/oneoff/probe-trailhead-sits-with-getting-there.mjs,
// and nothing runs scripts/oneoff/. This is the gate.
//
// NOTHING ELSE CAN SEE THIS CLASS. check:dead-props asks whether a prop is read — both controls
// were read and both worked. check:field-renders asks whether a column reaches a screen — these
// reached it twice, which is more than enough for that guard. check:waypoint-placement asks
// whether a coordinate is DRAWABLE, not whether it is drawn once. A duplicate is invisible to
// every guard that asks "does this reach a screen"; the question has to be "how many times".
//
// COUNTING A CONTROL IS THE WHOLE PROBLEM, and both obvious methods are blind in opposite
// directions. This was measured, not reasoned about:
//   - by LABEL, over the page text: a deny-list over English. This catalog writes prose into the
//     very fields that render here, so an `approach_logistics.trailheadDirection` reading "Drive
//     here and park at the gate" makes a correct page report two controls.
//   - by DESTINATION URL, over the markup: the Plan tab's control is an <a href>, but the crag
//     Overview's is <button onClick={window.open(...)}> — React does not serialize a handler, so
//     the URL is not in the markup at all. Counting hrefs reported ZERO controls on a screen that
//     plainly has one, and a first version of this guard would have been silently blind to it.
// So it counts ANCHOR-OR-BUTTON ELEMENTS WHOSE OWN TEXT IS A DRIVE LABEL. Prose lives in a div and
// is not counted; a handler-only button is. Neither blind spot survives.
//
// Static: one esbuild bundle and five renders. No DB, no browser, so it sits in `npm run build`.
//
// Fails CLOSED: a thin render, a GETTING THERE panel that never appeared, a missing APPROACH
// heading, or a TrailheadCard that did not render are each a broken probe — every "exactly one"
// assertion here is satisfied by a page that rendered nothing at all.
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
// @tanstack/react-query MUST be --external. Bundled, esbuild inlines its own copy and the provider
// created here is a different module instance with a different React context; the render then
// throws "No QueryClient set" with a provider plainly wrapped around it.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const ok = (m) => console.log("  ok    " + m);
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const dead = (m) => { console.log("  BROKEN GUARD  " + m); process.exit(1); };

const dir = fs.mkdtempSync(path.join(ROOT, ".cm-thdir-"));
const clean = () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } };
process.on("exit", clean);
const entry = path.join(dir, "entry.js");
const out = path.join(dir, "bundle.mjs");

try {
  fs.writeFileSync(entry, `export { default as RouteDetail } from ${JSON.stringify(path.join(ROOT, "RouteDetail.jsx"))};\n`);
  // Bundle INSIDE the project: node resolves `react` from the nearest node_modules, so a bundle in
  // the OS temp dir throws ERR_MODULE_NOT_FOUND.
  execFileSync(NPX, [...NPX_PRE, "esbuild", entry,
    "--bundle", "--format=esm", "--platform=node", "--jsx=automatic",
    "--define:import.meta.env={}",
    "--external:react", "--external:react-dom", "--external:@tanstack/react-query",
    "--log-level=error", "--outfile=" + out], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
} catch {
  dead("esbuild could not bundle RouteDetail.jsx");
}

// createClient builds a RealtimeClient AT CONSTRUCTION, which needs a WebSocket constructor —
// native on node 22, absent on 20. Nothing here subscribes, so satisfying the capability check is
// enough, and doing it explicitly keeps this runnable on both rather than dying on node 20.
if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = class { constructor() { throw new Error("probe: no realtime"); } };
}

const { RouteDetail } = await import(fileHref(out + "?t=" + Date.now()));
if (typeof RouteDetail !== "function") dead("RouteDetail.jsx has no default export — ANCHOR LOST");

const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } });
const noop = () => {};
const LAT = 48.61234, LNG = -121.23456;
const COORD = "48.61234, -121.23456";
const DRIVE_NOTE = "Eleven miles up the valley from the highway.";

const ROUTE = (extra) => Object.assign({
  id: "probe_route", name: "Probe Route", grade: "5.8", discipline: "alpine", pitches: 4,
  mountainId: "probe_area", areaType: "peak",
  approach: "From the trailhead, walk the old grade for two miles.",
  road: { name: "Probe River Road (FR 99)", status: "Gravel to the trailhead", driveNote: DRIVE_NOTE },
  approachLogistics: { trailhead: "Probe Trailhead", trailheadLat: LAT, trailheadLng: LNG, trailheadDirection: "From the highway, turn north." },
  waypoints: [{ name: "Probe Trailhead", type: "Trailhead", lat: LAT, lng: LNG, elev: 2400 }],
}, extra || {});

const render = (route, tab) => renderToStaticMarkup(
  React.createElement(QueryClientProvider, { client: qc },
    React.createElement(RouteDetail, {
      route, initialSubTab: tab, onBack: noop, onSubTab: noop,
      contribs: [], myReports: [], connections: [], comments: {},
      hzVotes: {}, sunReports: {}, gearEdits: {}, diffRatings: {},
      crewsForRoute: [], myStars: {}, presence: null,
    })));

const CRAG = (extra) => ROUTE(Object.assign({ discipline: "sport", areaType: "crag", pitches: 1, _dbArea: { id: "probe_area", name: "Probe Crag", lat: 48.7, lng: -121.1 } }, extra || {}));
/* Every field hasPlanContent() reads, cleared. Anything that resolves a trailhead coordinate is in
   that list, which is why a crag Overview can never carry a drive control — see section 1. */
const BARE = { road: undefined, approach: undefined, approachLogistics: undefined, waypoints: [], descent: undefined, descentText: undefined, rappels: undefined, driveMinSLC: undefined };

let plan, tilesProbe, factsProbe, noCoord, cragOv, cragOvOnly, cragDup, gateOnly, itinOutback, rawKm100, rawKm40, estPoint, gapDir, gapDup, gapNone, gapIce, gapPin, gapCragDir, lapsed;
try {
  plan = render(ROUTE(), "planner");
  // No coordinate anywhere: no pin, no logistics lat/lng. trailheadPoint() resolves nothing.
  noCoord = render(ROUTE({ approachLogistics: { trailhead: "Probe Trailhead" }, waypoints: [] }), "planner");
  /* A crag route owns GETTING THERE on OVERVIEW only when no Plan tab is offered to host it —
     showPlan is `!cragOnly || hasPlanContent(route)`, so for a crag it IS hasPlanContent. A crag
     that HAS plan content renders the panel on Plan and must not repeat it on Overview; that is
     cragDup below. Measured on the pre-#1493 tree, the same crag rendered GETTING THERE and a
     drive control on BOTH tabs — one destination offered twice on one page, the #1437 defect one
     level out. */
  /* SINCE 2026-12-02 EVERY CRAG HAS A PLAN TAB (owner): GETTING THERE renders there, bare or not, and Overview no longer
     draws it (cragOvOnly below). The two fixtures keep their names: the crag with no plan content, and the one with it. */
  cragOv = render(CRAG(BARE), "planner");   // no plan content: the crag Plan tab still draws the panel
  /* From 2026-10-07 to 2026-12-02 a crag had no Plan tab and its Overview held all of this; cragDup is the crag WITH
     plan content, on its Plan tab, the one tab that hosts it now. */
  cragDup = render(CRAG(), "planner");      // has plan content: Plan is its only home
  cragOvOnly = render(CRAG(), "overview");  // ...and Overview must not repeat it
  // A seasonal gate with NO road status — the one shape that could have lost the gate when
  // TrailheadCard's own road line was dropped.
  gateOnly = render(ROUTE({ road: { name: "Probe River Road (FR 99)", seasonalGate: "Gated 1 Nov to 1 Jun" } }), "planner");
  // Section 7: every input the old stat tiles read -- pin elevation, a distance, a peak coordinate.
  tilesProbe = render(ROUTE({ distKm: 10, approachLogistics: { trailhead: "Probe Trailhead", trailheadLat: LAT, trailheadLng: LNG, trailheadDirection: "From the highway, turn north.", peakLat: 48.7, peakLng: -121.1 } }), "planner");
  // Section 10: the three trailhead facts, one of them blank.
  factsProbe = render(ROUTE({ approachLogistics: { trailhead: "Probe Trailhead", trailheadLat: LAT, trailheadLng: LNG, trailheadDirection: "From the highway, turn north.", trailheadPass: "Probe Pass", trailheadParking: "Gravel probe lot for about 20 cars.", trailheadFacilities: "  " } }), "planner");
  // Section 11: what GETTING THERE says when it has less than a full road block.
  const LOG = { trailhead: "Probe Trailhead", trailheadDirection: "From the highway, turn north." };
  gapDir = render(ROUTE({ road: undefined, waypoints: [], approachLogistics: LOG }), "planner");
  gapDup = render(ROUTE({ road: undefined, waypoints: [], approachLogistics: LOG, approach: "From the highway, turn north. Then walk the old grade." }), "planner");
  gapNone = render(ROUTE({ road: undefined, waypoints: [], approachLogistics: undefined }), "planner");
  gapIce = render(ROUTE({ road: undefined, waypoints: [], approachLogistics: undefined, _dbArea: { id: "probe_area", name: "Probe Flow", areaType: "crag", parkingNote: "Probe pullout note." } }), "planner");
  gapPin = render(CRAG(Object.assign({}, BARE, { _dbArea: { id: "probe_area", name: "Probe Crag", areaType: "crag", lat: 48.7, lng: -121.1, parkingLat: 48.71, parkingLng: -121.11 } })), "planner");
  gapCragDir = render(CRAG(Object.assign({}, BARE, { approachLogistics: LOG, _dbArea: { id: "probe_area", name: "Probe Crag", areaType: "crag", lat: 48.7, lng: -121.1, coordsApprox: true } })), "planner");
  lapsed = render(ROUTE({ road: { name: "Probe Road", status: "Closed through January 2, 2020 by a fire order." } }), "planner");
  // Section 8's outback fixture: its column holds the ROUND TRIP of a 31 mi each-way itinerary.
  itinOutback = render(ROUTE({ distKm: 100, itinerary: { days: [{ miles: 31 }, { miles: 31 }] } }), "planner");
  /* Section 8's PAIRS: each fixture against a CONTROL identical but for the itinerary, which is
     the state effDistKm hands back untouched. The itinerary reaches the estimate through
     effDistKm and nothing else (gainCoversWholeOuting reads gain/loss, publishedIsWholeDay reads
     timing, sectionsCoveredByItinerary touches only the published-times block), which is what
     makes any movement attributable to this one change.

     THE POINT-TO-POINT PAIR'S STORED COLUMN IS 70, AND THAT NUMBER IS LOAD-BEARING -- the
     injection is what found it. Its itinerary totals 62 mi (99.8 km), so a SHAPE-BLIND halving
     yields 49.9 km. Against a 30 km control that is still LONGER, so the assertion below passed
     against exactly the over-reach it exists to reject. A control BETWEEN the halved and the full
     figure separates them: 99.8 > 70 only when the recorded trip shape is honoured. */
  rawKm100 = render(ROUTE({ distKm: 100 }), "planner");
  rawKm40 = render(ROUTE({ distKm: 40 }), "planner");
  estPoint = render(ROUTE({ distKm: 70, outingShape: "point", itinerary: { days: [{ miles: 31 }, { miles: 31 }] } }), "planner");
} catch (e) { dead(`RouteDetail threw while rendering: ${String(e && e.message).slice(0, 200)}`); }

for (const [n, h] of [["planner", plan], ["no-coordinate", noCoord], ["crag overview", cragOv], ["crag duplicate-check", cragDup], ["crag overview-only", cragOvOnly], ["gate-only", gateOnly]]) {
  // cragOvOnly is here because section 1's two crag-Overview checks are ABSENCE checks: a thin or crashed Overview
  // would pass both (review of #4325).
  if (h.length < 900) dead(`the ${n} render came back thin (${h.length} chars)`);
}

/* SSR escapes: renderToStaticMarkup emits &amp; and &#x27;. Match the un-escaped words only, the
   trap [[ssr-probes-must-match-escaped-html]] records. */
const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, " ");
const pTxt = text(plan), nTxt = text(noCoord), coTxt = text(cragOv), cpTxt = text(cragDup);

/* A CONTROL, not a phrase and not a URL — see the header. An <a> or <button> whose own text IS a
   drive label. `[^<]*` keeps it to the element's own text, so a label wrapped around other markup
   is not matched and neither is a paragraph that merely says "drive here". */
/* "Google Maps" / "Apple Maps" are CragLocationCard's pair: ONE destination offered in two apps,
   counted as one offer below (cragOffer), never as two destinations. */
const DRIVE_LABEL = /^(?:Directions to (?:trailhead|crag) \(Google Maps\)|Google Maps|Apple Maps)$/;
const cragOffer = (html) => { const c = driveControls(html); return c.length === 2 && c.includes("Google Maps") && c.includes("Apple Maps"); };
const driveControls = (html) => [...html.matchAll(/<(a|button)\b[^>]*>([^<]*)<\/\1>/g)]
  .map((m) => m[2].replace(/&amp;/g, "&").trim())
  .filter((t) => DRIVE_LABEL.test(t));

// The panels must exist, or every count below is a statement about a page that never rendered.
if (!/GETTING THERE/.test(pTxt)) dead("the Plan tab's GETTING THERE panel did not render — ANCHOR LOST");
if (!/GETTING THERE/.test(coTxt)) dead("a plan-content-free crag's Plan GETTING THERE panel did not render — ANCHOR LOST");
if (/GETTING THERE/.test(text(cragOvOnly))) fail("a crag's GETTING THERE renders on Overview as well as Plan — one destination offered twice on one page");
else ok("a crag's GETTING THERE is on its Plan tab only");
// ...and no drive control either: a Google/Apple Maps button left on crag Overview without its heading is the same
// destination offered twice (review of #4238: the heading test alone would pass it).
if (driveControls(cragOvOnly).length) fail(`a crag's Overview still carries drive control(s) ${JSON.stringify(driveControls(cragOvOnly))} — the drive is on its Plan tab`);
else ok("a crag's Overview carries no drive control");
if (!/GETTING THERE/.test(cpTxt)) dead("a crag with plan content rendered no GETTING THERE on its Plan tab — ANCHOR LOST");
if (!/TRAILHEAD/.test(pTxt)) dead("TrailheadCard did not render — ANCHOR LOST, and the duplication assertions below would be vacuous");
if (!/APPROACH/.test(pTxt)) dead("the APPROACH heading did not render — ANCHOR LOST, nothing bounds the panel");
if (!driveControls(plan).length && !driveControls(cragOv).length) dead("no drive control found on ANY screen — the control detector matches nothing");
ok("both GETTING THERE panels, TrailheadCard and the APPROACH heading render, so the counts below mean something");

// ── 1. one drive control per screen, and it is with GETTING THERE ────────────────────────────────
/* "crag Overview" is NOT in this list: since 2026-12-02 every crag has a Plan tab, which owns GETTING THERE and its
   drive offer, and section 1 above asserts the crag Overview carries no drive control at all. Section 1b holds the
   crag Plan tab to one offer. */
for (const [n, html] of [["Plan tab", plan]]) {
  const c = driveControls(html);
  if (cragOffer(html)) ok(`${n}: one drive offer, in two apps (Google Maps + Apple Maps to one destination)`);
  else fail(`${n}: ${c.length} drive control(s) — ${JSON.stringify(c)}. One destination must be offered once, as the Google Maps + Apple Maps pair.`);
}

// ── 1b. one PAGE, one GETTING THERE — a crag says it once, on its Plan tab ───────────────────────
/* #1437 fixed one destination offered twice on ONE SCREEN; #1493 fixed it across a crag's two
   sub-tabs. From 2026-10-07 a crag had no Plan tab and Overview held it; since 2026-12-02 every crag has a Plan tab
   and that is the only home, whether or not the route carries plan content — and it must say GETTING THERE exactly once, with exactly one drive
   offer (CragLocationCard's Google Maps + Apple Maps pair, to one destination), and keep the panel
   whether the route has data or not (an empty one is a placeholder, not an absence). */
for (const [n, html] of [["a crag with plan content", cragDup], ["a crag with none", cragOv]]) {
  const t = text(html), nG = (t.match(/GETTING THERE/g) || []).length;
  if (nG === 1) ok(`${n}: GETTING THERE renders once on its Plan tab`);
  else fail(`${n}: GETTING THERE renders ${nG} time(s) on its Plan tab — it must render exactly once`);
  if (cragOffer(html)) ok(`${n}: one drive offer (Google Maps + Apple Maps to one destination)`);
  else fail(`${n}: drive controls ${JSON.stringify(driveControls(html))} — expected exactly the Google Maps + Apple Maps pair`);
}

/* ABOVE THE APPROACH HEADING is how "with GETTING THERE" is asserted without a character window:
   the control renders inside TrailheadCard, which sits between the road panel and APPROACH, so
   slicing a fixed number of characters after the heading would encode a guess about the panel's
   size — the trap this repo records for the camping panel and the Logbook badge. The ORDER of the
   two headings is the invariant. */
const iGetting = pTxt.indexOf("GETTING THERE");
const iApproach = pTxt.indexOf("APPROACH", iGetting);
const iDrive = pTxt.indexOf("Google Maps");
if (iDrive > iGetting && iApproach > iGetting && iDrive < iApproach) ok("the Plan tab's control sits between GETTING THERE and APPROACH");
else fail(`the drive control is not with GETTING THERE (GETTING THERE @${iGetting}, control @${iDrive}, APPROACH @${iApproach})`);

// ── 2. the coordinates are beside it ─────────────────────────────────────────────────────────────
const coordRe = new RegExp(COORD.replace(/[.\-]/g, "\\$&"), "g");
const nCoord = (pTxt.match(coordRe) || []).length;
if (nCoord === 1) ok("the coordinates render exactly once on the Plan tab");
else fail(`the coordinates render ${nCoord} time(s) — they must render once, beside the drive control`);
if (nCoord === 1 && pTxt.indexOf(COORD) > iGetting && pTxt.indexOf(COORD) < iApproach) ok("...and inside GETTING THERE, not down in the approach prose");
else if (nCoord === 1) fail("the coordinates render, but not with GETTING THERE");

// ── 3. nothing is restated ───────────────────────────────────────────────────────────────────────
/* SCOPED TO THE CARD, never the tab. The Planner legitimately names the road elsewhere — GETTING
   THERE itself does — so a tab-wide count reports correct work. This repo made the tab-wide
   mistake three times in one sitting on the camping work. */
const cardStart = plan.indexOf(">TRAILHEAD<");
const cardEnd = plan.indexOf("ROUTE BREAKDOWN", cardStart);
const card = cardStart < 0 ? "" : plan.slice(cardStart, cardEnd > 0 ? cardEnd : plan.length);
if (!card) dead("could not locate TrailheadCard in the markup — ANCHOR LOST");
if (!/Road ·|Road &#xB7;/.test(card)) ok("TrailheadCard does not restate the road GETTING THERE already names");
else fail("TrailheadCard restates the road that GETTING THERE already names");
const nNote = (pTxt.match(new RegExp(DRIVE_NOTE.replace(/[.]/g, "\\$&"), "g")) || []).length;
if (nNote === 1) ok("the drive note is printed once");
else fail(`the drive note is printed ${nNote} time(s) on one tab`);

// ── 4. a label describes the value under it ──────────────────────────────────────────────────────
/* The crag Overview printed `road.driveNote || road.name` under the heading "Trailhead", so 249
   crag-family routes read "Roughly 25-30 minutes (about 20 miles) from Dayton, WA" as the name of
   the trailhead — a description of the DRIVE, under the name of the place you drive to.

   A crag's road renders on its Plan tab since 2026-12-02 (under GETTING THERE), so the label is asserted
   there: "Drive notes", never "Trailhead". The BARE crag carries no road, so it must print none. */
const cpIdx = cpTxt.indexOf("GETTING THERE");
const cpPanel = cpIdx < 0 ? "" : cpTxt.slice(cpIdx, cpIdx + 700);
const noteRe = (label) => new RegExp(label + "\\s+" + DRIVE_NOTE.replace(/[.]/g, "\\$&"));
if (noteRe("Drive notes").test(cpPanel)) ok('a crag Plan tab labels the drive note "Drive notes"');
else fail('a crag Plan tab does not label the drive note as the drive');
if (!noteRe("Trailhead").test(cpPanel)) ok('...and does not label it "Trailhead"');
else fail('a crag Plan tab prints the drive note under the label "Trailhead" — a description of the drive, under the name of the place you drive to');
if (!new RegExp(DRIVE_NOTE.replace(/[.]/g, "\\$&")).test(coTxt)) ok("a crag with no road prints no drive note");
else fail("a crag with no road prints a drive note it does not have");

// ── 5. no coordinate on file — no control, and it says so ────────────────────────────────────────
if (driveControls(noCoord).length === 0) ok("a route with no trailhead coordinate offers no drive control");
else fail("a route with no trailhead coordinate still offers a drive control that goes nowhere");
if (/No trailhead coordinates on file yet/.test(nTxt)) ok("...and says why, rather than going quiet");
else fail("a route with no trailhead coordinate says nothing about it");

// ── 6. the seasonal gate survived losing its second render site ──────────────────────────────────
if (/Gated 1 Nov to 1 Jun/.test(text(gateOnly))) ok("a seasonal gate with no road status still reaches the screen");
else fail("a route whose road has a seasonal gate and NO status renders the gate nowhere — it lost its only other render site");

/* -- 7. the TRAILHEAD card carries no stat tiles ---------------------------------------------
   It used to print Elevation, "Approach (one way)" and a straight-line "To the peak" bearing above
   its directions. The first two restated TECH STATS on the same page, and the user asked for them
   gone so the card answers only WHERE the trailhead is and HOW to drive there. The fixture carries
   every input those tiles read -- a placed Trailhead pin with an elevation, a distance, and a peak
   coordinate -- so a tile that came back WOULD render here.
   NON-VACUITY: the card must be found, and it must carry the coordinates, or "has no tile" passes
   against a card that did not render at all. */
const trailheadCard = (html) => {
  const t = text(html);
  const h = t.indexOf("TRAILHEAD");
  if (h < 0) return null;
  const after = t.slice(h + "TRAILHEAD".length);
  const nx = after.search(/\b[A-Z][A-Z][A-Z &’'-]{4,}\b/);
  return nx > 0 ? after.slice(0, nx) : after.slice(0, 600);
};
const tCard = trailheadCard(tilesProbe);
if (!tCard || !tCard.includes(COORD)) dead("the TRAILHEAD card did not render with its coordinates - ANCHOR LOST, so nothing in section 7 was checked");
const tileHits = ["Approach (one way)", "To the peak", "Elevation"].filter((l) => tCard.includes(l));
if (!tileHits.length) ok("the TRAILHEAD card restates none of TECH STATS' figures");
else fail("the TRAILHEAD card prints stat tiles again (" + tileHits.join(", ") + ") - those figures live in TECH STATS");

/* -- 8. the PLANNER reads the same distance TECH STATS shows ------------------------------------
   TECH STATS states the one-way approach from effDistKm. The planner is a second reader of the
   same fact on the same page and was the last one still on the raw column, so the page stated the approach two ways and computed
   Est. summit / Est. return / the "After dark" warning from the one it did not show.

   BEHAVIOURAL, NOT A SPELLING. Reverting `scarfHrs(effDistKm(route), ...)` to `route.distKm`
   moves NO identifier -- effDistKm stays imported and four other readers keep calling it -- so
   audit:silent-reverts is blind to it by its own closing caveat, and a source match would pin one
   way of writing the call and forbid a correct refactor. Instead each fixture is rendered against
   a CONTROL identical but for the itinerary: read raw, the two are byte-identical inputs and the
   estimate cannot move at all.

   BOTH DIRECTIONS, because a rule that only ever demands a SHORTER estimate is satisfied by an
   unconditional halving -- and the reason a recorded point-to-
   point fixture exists. An outback halves its itinerary total and gets SHORTER; a `point` does not
   retrace, so effDistKm is its WHOLE 62 mi (~100 km). The planner walks a point's distance ONCE,
   split at the summit (the walk is two legs since 2026-10-07), so ~50 km comes before Est. summit:
   LONGER than a 40 km one-way control. Read raw (70 km, halved: 35) or halved twice (25) it is
   shorter, so the control still separates all three readings. */
/* READ THE TOTAL TRIP, NOT EST. SUMMIT (2026-11-18). Two of the four fixtures carry a 2-day itinerary
   (it is what holds their miles), and a multi-day route now renders its SUMMIT DAY from camp
   (summitDayPlan), whose summit clock leaves the walk in out: Est. summit no longer moves with the
   distance on those two, so comparing it with a one-day control measured two different views. The
   Total trip prints on both views and carries the whole walk, up and down. It separates the same three
   readings: a point walks its ~100 km once (100) against a 40 km control walked up and down (80);
   read raw (70) or halved twice (50) it is shorter. An outback's halved 50 km each way (100) is
   shorter than its 100 km control (200). */
const estSummit = (html) => {
  const t = text(html);
  const one = /(\d+(?:\.\d+)?)hr Total trip/.exec(t), multi = /Total trip, moving, over \d+ days ≥?(\d+(?:\.\d+)?) hr/.exec(t);
  const m = one || multi;
  return m ? Math.round(Number(m[1]) * 60) : null;
};
const eOB = estSummit(itinOutback), eOBc = estSummit(rawKm100);
const ePT = estSummit(estPoint), ePTc = estSummit(rawKm40);
if (eOB == null || eOBc == null || ePT == null || ePTc == null) {
  dead("a Total trip did not render on one of section 8's four fixtures - ANCHOR LOST, so nothing in section 8 was checked");
}
if (eOB !== eOBc) ok("the planner's estimate moves with the route's own itinerary, so it reads the same source TECH STATS does");
else fail("the planner's estimate is UNCHANGED by the route's itinerary - it is reading the raw dist_km column, so this page states the approach distance one way and computes its times from another");
if (eOB < eOBc) ok("...and an out-and-back whose column holds the ROUND TRIP gets a shorter walk, not a longer one");
else fail("an out-and-back route whose stored column holds the round trip did not get a SHORTER estimate - the direction is inverted");
if (ePT > ePTc) ok("a recorded point-to-point gets a LONGER walk, so the planner is not halving unconditionally");
else fail("a recorded point-to-point route did not get a longer estimate - either the planner is reading the stored column again, or it halves unconditionally; the assertions above say which");

/* -- 9. TRAILHEAD TO SUMMIT / SUMMIT TO TRAILHEAD sit with GETTING THERE ---------------------------
   The owner (2026-10-21) asked for the two legs -- time, gain, distance -- beside the drive and the
   coordinates, the way The Mountaineers print a route's trip profile. SummitLegsCard renders them
   directly under the TRAILHEAD card. Asserted: both legs render, AFTER the coordinates and BEFORE
   ACCESS & REGULATIONS, and their times are planTimes()' -- the fixture stores approach 3 + summit 2
   + descent 2.5 with a 10 km out-and-back walk, so up reads 5 hr and down the stored 2.5 is beaten
   by the walk down (10 km and 5,000 ft is longer than 2.5 hr, and the descent is the longer of
   the two), so what is asserted is that the down leg has its own time and is not the up leg. Distance per leg is the one-way walk, ~6.2 mi. */
const legsHtml = render(ROUTE({ distKm: 10, gainFt: 5000, gainM: 1524, lossFt: 5000, lossM: 1524, timing: { approachTimeHrs: 3, summitTimeHrs: 2, descentTimeHrs: 2.5, totalHrs: 7.5 } }), "planner");
const lt = text(legsHtml);
const iCoord = lt.indexOf(COORD), iUp = lt.indexOf("TRAILHEAD TO SUMMIT"), iDown = lt.indexOf("SUMMIT TO TRAILHEAD"), iAccess = lt.indexOf("ACCESS & REGULATIONS");
if (iUp < 0 || iDown < 0) fail("the TRAILHEAD TO SUMMIT / SUMMIT TO TRAILHEAD legs did not render on a route with stored times, a gain and a distance");
else {
  if (iCoord >= 0 && iCoord < iUp && iUp < iDown && (iAccess < 0 || iDown < iAccess)) ok("the two legs render under the trailhead coordinates, before ACCESS & REGULATIONS");
  else fail("the two legs render, but not between the trailhead coordinates and ACCESS & REGULATIONS - they belong with GETTING THERE");
  const upSeg = lt.slice(iUp, iDown), downSeg = lt.slice(iDown, iDown + 200);
  /* The owner's trip-profile request (2026-10-25) puts a TIME on every leg, and the times must agree
     across sections. So each leg carries its time, gain and distance, and the time is written as
     "5.2hr" (the Full trip time card's format). The regex is not \bhr\b: a word boundary does not sit
     between a digit and "h", so that test matches nothing and passes for the wrong reason. */
  const TIME_RE = /[≥]?\d+\.\d+hr/;
  const upT = upSeg.match(TIME_RE), downT = downSeg.match(TIME_RE);
  if (/5,000 ft/.test(upSeg) && /6\.2 mi/.test(upSeg) && upT) ok("TRAILHEAD TO SUMMIT carries the whole gain, the one-way distance and a time (" + upT[0] + ")");
  else fail("TRAILHEAD TO SUMMIT does not read 5,000 ft / 6.2 mi with a time: " + upSeg.slice(0, 160));
  if (/6\.2 mi/.test(downSeg) && downT) ok("SUMMIT TO TRAILHEAD carries the one-way distance and a time (" + downT[0] + ")");
  else fail("SUMMIT TO TRAILHEAD is missing its distance or its time: " + downSeg.slice(0, 160));
  /* THE DESCENT SECTION REPEATS THE LEG, and the two must print the same time: that is the match the
     owner asked for. The second "SUMMIT TO TRAILHEAD" in the text is the DESCENT section's strip. */
  const iDescStrip = lt.indexOf("SUMMIT TO TRAILHEAD", iDown + 1);
  const descT = iDescStrip > 0 ? lt.slice(iDescStrip, iDescStrip + 200).match(TIME_RE) : null;
  if (descT && downT && descT[0] === downT[0]) ok("the DESCENT section's time matches the SUMMIT TO TRAILHEAD leg (" + descT[0] + ")");
  else fail("the DESCENT section does not print the same time as the SUMMIT TO TRAILHEAD leg (leg " + (downT ? downT[0] : "none") + ", descent " + (descT ? descT[0] : "none") + ")");
}

/* -- 10. the TRAILHEAD card carries the trailhead's own facts ---------------------------------
   Owner note 2026-11-26, "Add more detail to the trailhead": the parking pass, the parking and the
   toilet/water, stored as approach_logistics.trailheadPass / trailheadParking / trailheadFacilities.
   Each must render INSIDE the card (between the TRAILHEAD label and the coordinates), and a blank
   one must draw no label over nothing. NON-VACUITY: the card is found by its coordinates first. */
const fCard = trailheadCard(factsProbe);
if (!fCard || !fCard.includes(COORD)) dead("the TRAILHEAD card did not render in the facts probe - ANCHOR LOST, so section 10 checked nothing");
const fBefore = fCard.slice(0, fCard.indexOf(COORD));
if (/Parking pass\s*Probe Pass/.test(fBefore)) ok("the parking pass renders in the TRAILHEAD card, labelled, above the coordinates");
else fail("the TRAILHEAD card does not show approach_logistics.trailheadPass under a Parking pass label");
if (/Parking\s*Gravel probe lot for about 20 cars\./.test(fBefore)) ok("the parking note renders in the TRAILHEAD card");
else fail("the TRAILHEAD card does not show approach_logistics.trailheadParking under a Parking label");
if (!/Toilet and water/.test(fCard)) ok("a blank facilities value draws no Toilet and water label");
else fail("the TRAILHEAD card prints a Toilet and water label over a blank value");

/* -- 11. GETTING THERE claims a gap only where there is one (audit, 2026-12-25) ----------------
   410 climbs said "No driving directions yet" over a TRAILHEAD card that gave the drive; about 9,000 titled an empty
   card "Location on file"; 601 peak and ice climbs held an area parking note no screen printed. */
const NO_DRIVE = /No driving directions yet/;
const say = (cond, good, bad) => (cond ? ok(good) : fail(bad));
for (const [n, h] of [["a drive on the TRAILHEAD card", gapDir], ["a drive the approach repeats", gapDup], ["a crag climb's drive with no pin", gapCragDir]])
  say(!NO_DRIVE.test(text(h)) && /From the highway, turn north/.test(text(h)), n + ": shown, and no gap is claimed over it", n + ": the page hides the drive, or says there is none beside it");
say(NO_DRIVE.test(text(gapNone)) && /Add the trailhead/.test(text(gapNone)) && !/Location on file/.test(text(gapNone)), "nothing on file: the gap is named, the empty card offers Add the trailhead and claims no location", "a climb with no trailhead at all still reads as having a location on file, or offers no way to add it");
say(/Parking\s*Probe pullout note\./.test(text(gapIce)), "an ice climb prints its area's parking note", "an ice or peak climb drops its area's parking note");
say(/No written directions yet/.test(text(gapPin)) && !NO_DRIVE.test(text(gapPin)), "a pinned lot reads as no WRITTEN directions", "a crag with its parking pinned says nothing says how to get there");
say(/coordinates are approximate/.test(text(gapCragDir)), "directions to an approximate crag pin say so", "directions go to an approximate crag pin with no warning");
say(/An end date given here has passed/.test(text(lapsed)), "a closure past its own end date is flagged", "a closure whose end date has passed prints as if it still stood");
say(!/An end date given here has passed/.test(pTxt), "...and an undated road is not", "the lapsed-closure line shows on a road with no end date");
{ const { lapsedClosureLine: L } = await import("../lib/road.js"); const at = Date.UTC(2026, 11, 25);
  say(L(["closed through 31 October 2026"], at) && L(["order runs through at least Oct 31, 2026"], at) && !L(["closed through April 30, 2027", "an order that ran through October 31, 2026", "through October", null], at) && !L(["closed through December 25, 2026"], at),
    "lapsedClosureLine reads both date orders, and is quiet on a future date, a finished order and the last day itself", "lapsedClosureLine misjudges a date"); }

console.log("");
if (failures) {
  console.log(`check:trailhead-directions: ${failures} failure(s).`);
  console.log("A screen must offer exactly one way to drive to the trailhead, with GETTING THERE, the");
  console.log("coordinates beside it, and a label that describes the value under it.");
  process.exit(1);
}
console.log("check:trailhead-directions: ok — one drive control per screen, coordinates beside it, labels match their values.");

// Injection-tested — see scripts/oneoff/inject-trailhead-directions-cases.mjs.
