#!/usr/bin/env node
// check:camping — CAMPING & BIVY must reach the Planner tab, on every discipline that can
// benight a party, and must merge its two stores into one section.
//
// Why this exists, and why a comment was not enough. This mount has ALREADY been silently
// lost once: it lived on a dense line, main changed the same line, and the merge kept main's
// copy — leaving the panel defined and rendered NOWHERE. Nothing caught it. check:dead-props
// sees props, not unmounted components; check:refs sees bindings, and every binding was fine;
// and `routes.bivy` was populated, so any data-coverage check looked healthy. The repair left
// a comment saying "confirm BIVY still reaches the screen", which is exactly the kind of
// semantic invariant this repo has learned rots. So it is asserted by rendering.
//
// It also pins the two things that were WRONG before 2026-08-13 and would otherwise regress
// quietly, because both look correct in isolation:
//   1. The panel sat on the SAFETY tab. Where you sleep is a planning decision; on Safety it
//      was behind a tab nobody opens for logistics.
//   2. SCRAMBLING was excluded from the gate. A scramble that overruns benights a party
//      exactly like an alpine route does.
//
// And it pins the MERGE: `route.bivy` and Campsite WAYPOINTS are two stores holding the same
// fact. Rendered apart, a route could show a camp pin under WAYPOINTS while this panel said
// nothing — two answers to one question.
//
// Since the sites are COLLAPSED (8d) it pins both directions of that, because a disclosure has
// two ways to be wrong and only one of them is visible: prose still in the default view means
// nothing was shortened, and prose no longer SELECTED means the disclosure did not hide it, it
// deleted it — the `descent_text` shape, populated on 1,021 routes and rendered on none.
//
// WHAT IT CANNOT PROVE, stated rather than implied: that the tap works. SSR renders initial
// state and cannot click, so this asserts the data is selected and that a labelled control
// exists to reveal it. `check:clickable` holds announced-but-inert controls at ZERO and
// requires the Enter/Space triad, and the tap itself is driven in a real browser by
// scripts/oneoff/probe-camping-expand-onscreen.mjs — collapsed shows none of the prose, the
// control found BY ACCESSIBLE NAME reveals all four fields, and a second tap closes it again.
// Re-run that probe after any change to CampSite; it needs a dev server and Chrome, which is
// why it is not in this build gate.
//
// SSR, no browser and no DB, so it sits in `npm run build` and cannot flake.

import { build } from "esbuild";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { readAppFile } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require_ = createRequire(import.meta.url);

const ENTRY = `
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import RouteDetail, { campDetail, campFromTrailhead, campingGate, climbsAPeak, campRouteOrder, campRoleLabel, campFromPrev, campOrderNote, overnightPermitOf, samePlaceCamp, campNightsOf, campNightsLabel, campWalkHrs, campReportsOf, campSleptLine, campSites, campPrimaryIndex, campsMainFirst, campNightPlan, campNightRowLabel, campStoredNights } from ${JSON.stringify(path.join(ROOT, "RouteDetail.jsx"))};
export { campDetail, campFromTrailhead, campingGate, climbsAPeak, campRouteOrder, campRoleLabel, campFromPrev, campOrderNote, overnightPermitOf, samePlaceCamp, campNightsOf, campNightsLabel, campWalkHrs, campReportsOf, campSleptLine, campSites, campPrimaryIndex, campsMainFirst, campNightPlan, campNightRowLabel, campStoredNights };
const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const noop = () => {};
export function render(route, tab) {
  return renderToStaticMarkup(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(RouteDetail, {
        route, initialSubTab: tab, onBack: noop, onSubTab: noop,
        contribs: [], myReports: [], connections: [], comments: {},
        hzVotes: {}, sunReports: {}, gearEdits: {}, diffRatings: {},
        crewsForRoute: [], myStars: {}, presence: null,
      })));
}
`;

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-camp-")), "bundle.cjs");
await build({
  stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" },
  bundle: true, format: "cjs", platform: "node", jsx: "automatic",
  loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" },
  outfile: out, logLevel: "error",
});
const { render, campDetail, campFromTrailhead, campingGate, climbsAPeak, campRouteOrder, campRoleLabel, campFromPrev, campOrderNote, overnightPermitOf, samePlaceCamp, campNightsOf, campNightsLabel, campWalkHrs, campReportsOf, campSleptLine, campSites, campPrimaryIndex, campsMainFirst, campNightPlan, campNightRowLabel, campStoredNights } = require_(out);

// renderToStaticMarkup ESCAPES: "CAMPING & BIVY" is emitted as "CAMPING &amp; BIVY".
// Un-escape before matching, or the heading reads as absent and a false NO looks like a
// real defect. Same helper shape as check:bare, for the same reason.
const text = (html) => html.replace(/<style[\s\S]*?<\/style>/g, " ")
  .replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");

const HEAD = "CAMPING & BIVY";
// The AREA TYPE is a parameter now, not a constant. It used to be hardcoded "peak" on every
// fixture route — harmless while the gate read only the discipline, and instantly vacuous once
// "trad is alpine when it climbs a peak" made peak-ness load-bearing: every crag assertion below
// was being made against a route the catalog calls a peak. A fixture that cannot express the
// distinction cannot test it.
const route = (discipline, extra, areaType) => Object.assign({
  id: "probe_" + discipline, name: "Probe " + discipline, grade: "5.6", gradeSystem: "yds",
  discipline, pitches: 4, mountainId: "probe_area",
  _dbArea: { id: "probe_area", name: "Probe Area", areaType: areaType || "crag", region: "Washington" },
}, extra || {});

const SITE = { name: "Boston Basin", elev: 1890, capacity: "6 tents", water: "snowmelt", permit: "NPS permit", notes: "Toilet at the lower camp." };
const WP = { name: "Sahale Glacier Camp", type: "Campsite", lat: 48.48, lng: -121.06, elev: 2360, directions: "Above the moraine." };

// Every discipline that can benight a party. SCRAMBLING is the one that was missing.
const GATED = ["alpine", "mountaineering", "scrambling", "ice", "mixed"];
// catOf() folds `rock` into trad/sport, so these are the crag shapes that must NOT show it.
const CRAG = ["trad", "sport", "bouldering"];

let failures = 0;
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const ok = (m) => console.log("  ok    " + m);
const has = (d, tab, extra, areaType) => text(render(route(d, extra, areaType), tab)).includes(HEAD);

// ── 0. The probe must be able to FAIL. If a fixture carrying camping data cannot produce the
//    heading on any tab, every assertion below is vacuous and the run proves nothing.
const anyTab = ["overview", "planner", "safety", "forecast", "conditions"].some(t => has("alpine", t, { bivy: [SITE] }));
if (!anyTab) {
  console.log("  FAIL  ANCHOR LOST: a route WITH bivy data renders no '" + HEAD + "' on any tab.");
  console.log("        Either the heading was renamed or the panel is unmounted. Nothing below was checked.");
  process.exit(1);
}
ok("probe is live — a route with camping data renders the section somewhere");

// ── 1. It reaches the PLANNER tab, on every gated discipline.
for (const d of GATED) {
  if (has(d, "planner", { bivy: [SITE] }, "peak")) ok(`${d}: renders on the Planner tab`);
  else fail(`${d}: CAMPING & BIVY does NOT reach the Planner tab`);
}

// ── 2. It LEFT the Safety tab, and never sat on Overview. Both directions matter: a panel on
//    two tabs double-renders, and #769 records the shape where "either mount" reads as fine.
for (const tab of ["safety", "overview"]) {
  if (has("alpine", tab, { bivy: [SITE] })) fail(`CAMPING & BIVY still renders on the ${tab} tab — it belongs only on Planner`);
  else ok(`not left behind on the ${tab} tab`);
}

// ── 3. Crag routes are not offered it. Camping on a sport pitch is noise.
for (const d of CRAG) {
  if (has(d, "planner", { bivy: [SITE] })) fail(`${d}: crag route should not render CAMPING & BIVY`);
  else ok(`${d}: correctly absent`);
}

// ── 4. THE MERGE. A Campsite waypoint with no `bivy` row must still produce the section —
//    this is the half that did not render at all before.
if (has("alpine", "planner", { waypoints: [WP] })) ok("a Campsite WAYPOINT alone produces the section");
else fail("a Campsite waypoint does not reach CAMPING & BIVY — the two stores are not merged");

// ── 5. Dedupe. A site recorded in BOTH stores must list once, not twice.
//    Count INSIDE the panel, not across the tab. The Planner also renders ROUTE TRACK and its
//    map legend, which name the same waypoint legitimately — a whole-tab count reads 2 for
//    correct code and sends you hunting a dedupe bug that is not there. (It did, on the first
//    run of this script.) The panel ends where the next section heading begins.
{
  const t = text(render(route("alpine", {
    bivy: [SITE], waypoints: [{ name: "Boston Basin", type: "Campsite", lat: 48.4, lng: -121.0 }],
  }), "planner"));
  const start = t.indexOf(HEAD);
  // The panel ends at the next section heading. Since 2026-11-18 the alpine Plan tab puts ROUTE TRACK
  // (the map) ABOVE the climb, and CAMPING & BIVY is followed by CROWDS & SOLITUDE (when mounted) and then
  // the recent tracks list, so bound on whichever of those comes first after the panel's heading. ROUTE TRACK
  // and WAYPOINTS are NOT ends any more: a site note naming them would cut the slice short.
  const NEXT = ["CROWDS", "Recorded tracks", "Recent tracks", "Recent logged climbs"]; // "Recorded tracks" since 2026-12-02 (Plan keeps only GPS tracks; the reports are on Conditions)
  const afters = NEXT.map((h) => t.indexOf(h, start + HEAD.length)).filter((i) => i > start);
  const after = afters.length ? Math.min(...afters) : -1;
  if (start < 0) fail("dedupe case: the panel did not render at all");
  else if (after < 0) fail("ANCHOR LOST: no section heading (" + NEXT.join(", ") + ") follows the panel — this slice cannot be bounded");
  else {
    const panel = t.slice(start, after);
    const n = (panel.match(/Boston Basin/g) || []).length;
    if (n === 1) ok("a site held in both stores lists exactly once inside the panel");
    else fail(`a site held in both stores rendered ${n} times inside the panel (want 1) — dedupe is broken`);
  }
}

// ── 6. The count in the heading is the MERGED count, not either store's.
{
  const t = text(render(route("alpine", { bivy: [SITE], waypoints: [WP] }), "planner"));
  if (t.includes(HEAD + " · 2")) ok("the heading counts both stores (· 2)");
  else fail("the heading does not show the merged count of 2 — " + (t.match(/CAMPING & BIVY · \d+/) || ["no count found"])[0]);
}

// ── 7. TWO ELEVATION CONVENTIONS. Measured on the live catalog: of 175 bivy sites, 77 carry
//    `elev` (feet), 55 carry ONLY `elevM` (metres), 43 carry neither, and ZERO carry both.
//    uElev() takes feet, so reading `elev` alone rendered no elevation at all for 31% of
//    sites — present in the data, absent from the screen, and invisible to any coverage
//    check because the column is populated. Wing Lake is the real row: elevM 2103 = 6,900 ft.
{
  const t = text(render(route("alpine", { bivy: [{ name: "Wing Lake", elevM: 2103 }] }), "planner"));
  if (/6,9\d\d ft/.test(t)) ok("a site carrying only elevM renders its elevation in feet");
  else fail("elevM-only site rendered no usable elevation — " + (t.match(/Wing Lake[^☾]{0,40}/) || ["not found"])[0]);
  // And feet must NOT be re-converted: 5900 ft stays 5,900, not 19,357.
  const f = text(render(route("alpine", { bivy: [{ name: "Glacier Basin camp", elev: 5900 }] }), "planner"));
  if (f.includes("5,900 ft")) ok("a site carrying elev (feet) is not double-converted");
  else fail("feet were mangled — " + (f.match(/Glacier Basin camp[^☾]{0,40}/) || ["not found"])[0]);
}

// ── 8. `type` (camp | bivy | hut on 77 of 175 sites) is the one field that says WHICH of the
//    two merged things a row is, so it must reach the screen.
{
  const t = text(render(route("alpine", { bivy: [{ name: "Sulphide camp", type: "camp" }, { name: "Notch bivy", type: "bivy" }] }), "planner"));
  if (t.includes("Camp") && t.includes("Bivy")) ok("site `type` renders as a chip");
  else fail("site `type` does not reach the screen");
  // `camp` must NOT be labelled "Established camp": dispersed basin sites and developed
  // campgrounds share that type, so the stronger word is a false claim on every dispersed one.
  if (!t.includes("Established camp")) ok("`camp` is labelled neutrally, not as 'Established camp'");
  else fail("a dispersed site would be labelled 'Established camp' — overclaims what it is");
}

// ── 8b. The "also a pin on the route track" line is CONDITIONAL. Only 4 of 175 catalog sites
//    carry coordinates, so stating it unconditionally sends climbers looking for absent pins.
{
  const noCoord = text(render(route("alpine", { bivy: [{ name: "Basin camp" }] }), "planner"));
  if (!/pin under ROUTE TRACK/.test(noCoord)) ok("no track-pin claim when no site is on the track");
  else fail("claims sites are pinned on the track when none are");
  // The panel's intro paragraph (which carried the track-pin sentence) was removed at the owner's
  // request on 2026-11-14; an on-track site now says so only through its own "Marked on the track" chip.
  const onTrack = text(render(route("alpine", { waypoints: [WP] }), "planner"));
  if (!/Where you can sleep on this route|pin under ROUTE TRACK/.test(onTrack)) ok("the panel carries no intro paragraph (removed 2026-11-14)");
  else fail("the camping intro paragraph is back — the owner asked for it removed (2026-11-14)");
  // A PIN WITH NO COORDINATE IS NOT ON THE MAP (2026-10-28, audit:camp-pins: 48 such pins wore the
  // chip). Neither the pin's own row nor a researched site it backs may claim it.
  const bare = { ...WP, lat: null, lng: null };
  const own = text(render(route("alpine", { waypoints: [bare] }), "planner"));
  if (!/Marked on the track/.test(own) && !/pin under ROUTE TRACK/.test(own)) ok("a pin with no coordinate does not claim to be on the track");
  else fail("a Campsite pin with no lat/lng is stamped 'Marked on the track' — the map cannot draw it");
  const backed = text(render(route("alpine", { waypoints: [bare], bivy: [{ name: WP.name, elev: 2360 }] }), "planner"));
  if (!/Marked on the track/.test(backed)) ok("a site backed by a coordinate-less pin does not borrow the chip");
  else fail("a researched site borrowed 'Marked on the track' from a pin with no coordinate");
}

// ── 8c. THE CONTRIBUTED SHAPE RENDERS. `bivy` became contributable, and structuredVal() emits a
//    specific object per site: every text key present as a STRING (empty when the climber left it
//    blank) and `elev` as a number or null. That is not the shape enrichment writes — enrichment
//    omits keys it has nothing for. If the panel rendered empty chips for blank strings, every
//    contributed site would carry three or four blank pills, and no fixture built from enrichment
//    data would ever show it.
{
  const contributed = [{ name: "Climber's camp", type: "bivy", elev: null, capacity: "", water: "", permit: "", notes: "" }];
  const t = text(render(route("alpine", { bivy: contributed }), "planner"));
  const start = t.indexOf(HEAD), after = t.indexOf("ROUTE TRACK", start);
  if (start < 0) fail("a contributed-shape site did not render at all");
  else {
    const panel = t.slice(start, after > 0 ? after : start + 2000);
    if (panel.includes("Climber's camp")) ok("a site in the CONTRIBUTED shape renders");
    else fail("a site in the contributed shape did not render its name");
  }
  // Blank strings must produce no detail row. This USED to be a markup scan for "Water:" chips,
  // and the collapse silently made it vacuous — the chips are gone, so the count is 0 whatever
  // campDetail() does, and a broken selector would have read as a pass. Asked of the pure
  // function instead, where it is a real question again.
  const blank = campDetail({ name: "Climber's camp", capacity: "", water: "", permit: "", notes: "" });
  if (blank.length === 0) ok("blank contributed strings select no detail rows");
  else fail(`a blank contributed site produced ${blank.length} detail row(s): ${JSON.stringify(blank)}`);
}

// ── 8d. THE COLLAPSE. `capacity`, `water` and `permit` hold PROSE — median 130 / 136 / 297
//    characters on the live catalog, up to 1,386 — and they used to render as rounded chips,
//    which put a paragraph inside a pill on 5,001 / 5,008 / 5,020 of 5,083 sites. The panel ran
//    to 15,796 characters on one route, always fully expanded on a 390px phone.
//
//    Two directions, and BOTH matter. The prose must be out of the collapsed view (or nothing
//    was shortened) and it must still be SELECTED for display (or the disclosure did not hide
//    it, it deleted it — the `descent_text` shape: populated on 1,021 routes, rendered on none).
{
  const LONG = { name: "Prose camp", type: "camp", elev: 5000,
    capacity: "CAPACITY_PROSE about how many tents fit and where they sit relative to the moraine.",
    water: "WATER_PROSE about a melt stream that runs until late August and then stops entirely.",
    permit: "PERMIT_PROSE about a quota area that must be booked well in advance of the trip.",
    notes: "NOTES_PROSE about the walk in." };
  // EVERY site starts collapsed (owner 2026-12-16: "keep all dropped down at start"); the first
  // site used to open on its own, so the collapse is asserted on the first site too.
  const FIRST = { name: "Opened camp", type: "camp", elev: 4800, water: "OPENING_STREAM_TEXT about the creek below camp." };
  const t = text(render(route("alpine", { bivy: [FIRST, LONG] }), "planner"));
  const start = t.indexOf(HEAD), after = t.indexOf("ROUTE TRACK", start + 1);
  const panel = t.slice(start, after > start ? after : start + 3000);
  if (!panel.includes("OPENING_STREAM_TEXT")) ok("the first site is collapsed too — no camp opens before a tap");
  else fail("the first site's detail renders before any tap — every camp must start collapsed");

  const leaked = ["CAPACITY_PROSE", "WATER_PROSE", "PERMIT_PROSE", "NOTES_PROSE"].filter(k => panel.includes(k));
  if (!leaked.length) ok("prose fields are collapsed out of the default view");
  else fail(`the panel still renders prose before any tap: ${leaked.join(", ")} — the collapse is not doing its job`);

  // The name, the elevation and the type are the AUTHORED, STRUCTURED fields and must survive
  // the collapse — a row reduced to a chevron is not a summary.
  for (const [what, needle] of [["the site name", "Prose camp"], ["the elevation", "5,000 ft"], ["the type", "Camp"]]) {
    if (panel.includes(needle)) ok(`${what} survives the collapse`);
    else fail(`${what} is missing from the collapsed row — nothing identifies this site`);
  }

  // And the prose must still be selected, so a tap has something to reveal.
  const sel = campDetail(LONG).map(r => r[0]).join(",");
  if (sel === "Capacity,Water,Permit") ok("capacity, water and permit are still selected for the expanded view");
  else fail(`campDetail selected "${sel}" — the prose a tap should reveal is not being selected`);

  // There must be a way IN. A collapsed row with no labelled control is data behind no door,
  // and this app announces controls by their accessible name, so the label must name the site.
  const raw = render(route("alpine", { bivy: [LONG] }), "planner");
  // Since 2026-12-02 the row has no aria-label: its accessible name is its own visible text (WCAG 2.5.3,
  // axe label-content-name-mismatch), so the door is an aria-expanded control whose CONTENT names the site.
  if (/aria-expanded="(?:true|false)"[^>]*>(?:(?!aria-expanded)[\s\S]){0,8000}?Prose camp/.test(raw)) ok("the site row is an expand control (aria-expanded) whose own text names the site");
  else fail("no expand control (aria-expanded) whose own text names the site — the prose is unreachable and unannounced");
}

// ── 10. EVERY SITE SAYS WHERE IT IS: its elevation, its gain from the trailhead, and its
//    distance from the trailhead — and says nothing at all where the catalog records none of
//    those. The silence is the half worth guarding: two of these three numbers are the shape this
//    catalog keeps fabricating, and a plausible number is worse than a blank.
{
  // The trailhead carries COORDINATES, because a real trailhead pin does. Without them the
  //     anti-fabrication case (d) is inert: a derived great-circle distance needs two points, so
  //     a coordinate-less fixture made the guard go green on an app that WAS deriving one.
  //     Found by injection case 7 missing, not by reading this.
  const TH = { name: "Cascade Pass Trailhead", type: "Trailhead", elev: 1000, distMi: 0, lat: 48.475, lng: -121.075 };
  const HIGH = { name: "High camp", elev: 3500, notes: "On the moraine." };
  const LOW = { name: "Marble Creek Campground", elev: 400, notes: "Valley car campground." };

  // (a) A site above the trailhead states the gain, in words, against the trailhead.
  const up = text(render(route("alpine", { bivy: [HIGH], waypoints: [TH] }), "planner"));
  if (/above the trailhead/.test(up)) ok("a site above the trailhead states its gain from the trailhead");
  else fail("a site above the trailhead does NOT state its gain — the number reaches no screen");

  // (b) A site BELOW the trailhead must never render as a negative gain. 16% of real sites sit
  //     below theirs and they are overwhelmingly valley car-campgrounds, so "-600 ft" would be
  //     both ugly and the wrong framing for somewhere you drive to.
  //     Scoped to the PANEL for the negative-number test, and the reason is worth keeping: the
  //     tab renders the trailhead pin's LONGITUDE (-121.075), so a tab-wide scan for a minus sign
  //     reports a correct app as broken. Second time in this one section — the slice is not
  //     optional here, it is the difference between a real finding and a coordinate.
  const downAll = text(render(route("alpine", { bivy: [LOW], waypoints: [TH] }), "planner"));
  const d0 = downAll.indexOf(HEAD), d1 = downAll.indexOf("ROUTE TRACK", d0 + 1);
  const down = d0 < 0 ? "" : downAll.slice(d0, d1 > d0 ? d1 : d0 + 2000);
  if (d0 < 0) fail("ANCHOR LOST: the panel did not render for the below-trailhead fixture");
  else if (/below the trailhead/.test(down)) ok("a site below the trailhead is worded 'below', not shown as a negative gain");
  else fail("a site below the trailhead does not say 'below the trailhead'");
  if (/-\s?\d|\u2212\s?\d/.test(down.replace(/[^\S\n]+/g, " "))) fail("a NEGATIVE number rendered on a below-trailhead site");
  else ok("no negative number renders anywhere in the below-trailhead PANEL");

  // (c) A campsite WAYPOINT carrying a trail distance shows it. This is the only store that has
  //     one, so a failure here means the distance half is wired to nothing.
  const wpDist = Object.assign({}, WP, { distMi: 4.2, elev: 3000 });
  const dist = text(render(route("alpine", { waypoints: [TH, wpDist] }), "planner"));
  if (/4\.2 mi/.test(dist)) ok("a campsite waypoint's recorded TRAIL distance reaches the screen");
  else fail("a campsite waypoint's distMi does not reach the screen");

  // (d) THE ANTI-FABRICATION ASSERTION. A researched bivy site carries a coordinate on 4 of 5,083
  //     rows and a distance on NONE, so a distance must never appear for one. The tempting bug is
  //     computing a straight line from lat/lng: a trail cannot be shorter than its own chord, so
  //     that number would be wrong AND look authoritative. This site has coordinates and no
  //     distance; anything mileage-shaped on screen means somebody started deriving it.
  const coordSite = { name: "Boston Basin", elev: 3000, lat: 48.48, lng: -121.06 };
  const noDist = text(render(route("alpine", { bivy: [coordSite], waypoints: [TH] }), "planner"));
  const camp = noDist.slice(noDist.indexOf("Boston Basin"), noDist.indexOf("Boston Basin") + 220);
  if (/\d+(\.\d+)?\s?(mi|km)\b/.test(camp)) fail("a DISTANCE rendered for a bivy site that records none — it is being derived, and a chord is not a trail");
  else ok("a bivy site with coordinates but no recorded distance shows NO distance");

  // (e) No trailhead elevation → no gain. Not a zero, not a dash: silence.
  //     Scoped to the PANEL, never the tab: the Planner legitimately says "trailhead" in
  //     TrailheadCard and APPROACH, and a tab-wide match reports correct code as broken. This
  //     guard's own header already records that mistake being made once; this is it a second time.
  const noThAll = text(render(route("alpine", { bivy: [HIGH] }), "planner"));
  const s0 = noThAll.indexOf(HEAD), s1 = noThAll.indexOf("ROUTE TRACK", s0 + 1);
  if (s0 < 0) fail("ANCHOR LOST: the panel did not render for the no-trailhead fixture");
  else {
    const panel = noThAll.slice(s0, s1 > s0 ? s1 : s0 + 2000);
    if (/the trailhead/.test(panel)) fail("a gain rendered with no trailhead elevation to measure from");
    else ok("no trailhead elevation renders no gain — silence, not a zero");
  }

  // (f) The pure helper, where the cases real data may not reach can still be pinned.
  if (campFromTrailhead({ distMi: null, gainFt: null }) === "") ok("a site with neither number says nothing");
  else fail("campFromTrailhead invents a string for a site with no numbers");
  if (campFromTrailhead({ distMi: null, gainFt: -1250 }) === "1,250 ft below the trailhead") ok("the below-trailhead wording is exact");
  else fail(`below-trailhead wording drifted: ${JSON.stringify(campFromTrailhead({ distMi: null, gainFt: -1250 }))}`);
  // It has to stay a CHIP. check:token-boxes calls anything over 60 characters a paragraph, and
  // this string sits inside a rounded pill.
  const longest = campFromTrailhead({ distMi: 88.88, gainFt: -12345 });
  if (longest.length <= 60) ok(`the longest string it can emit is ${longest.length} chars — still a token`);
  else fail(`campFromTrailhead can emit ${longest.length} chars, which is a paragraph in a pill`);
}

// ── 11. "TRAD IS ALPINE WHEN IT CLIMBS A PEAK." Both directions, because a rule that only ever
//    ADMITS is indistinguishable from having no rule at all. wa_mount_fury_east_direct_east_ridge
//    is the case: 8,322 ft in the Pickets, 9,500 ft of gain, two camps recorded, filed `trad`
//    because that is what this catalog calls a big alpine rock route — and its camping rendered
//    nowhere. discipline says what KIND of climbing; it does not say whether a party can be
//    benighted, which is what this panel is about.
{
  for (const d of CRAG) {
    if (has(d, "planner", { bivy: [SITE] }, "peak")) ok(`${d} ON A PEAK: renders — the Fury case`);
    else fail(`${d} on a peak does NOT render CAMPING & BIVY — the trad-is-alpine rule is not wired`);
  }
  // ...and the other direction is what stops it becoming "always on". Section 3 above already
  // asserts this for a crag-typed area; this states the pairing explicitly so the two cannot be
  // read apart.
  if (has("trad", "planner", { bivy: [SITE] }, "crag")) fail("trad on a CRAG renders camping — the rule has become 'always on'");
  else ok("trad on a crag still does not render — the rule is peak-ness, not discipline-blindness");

  // The pure gate, where the seed and DB spellings can both be pinned. They are the same field
  // name on purpose (MOUNTAINS.areaType and _dbArea.areaType), so one test covers the shape.
  if (climbsAPeak({ _dbArea: { areaType: "peak" } })) ok("climbsAPeak reads a DB route's area type");
  else fail("climbsAPeak does not read _dbArea.areaType");
  if (!climbsAPeak({ _dbArea: { areaType: "crag" } })) ok("a crag-typed area is not a peak");
  else fail("climbsAPeak returns true for a crag");
  if (!climbsAPeak({}) && !climbsAPeak(null)) ok("an unknown area is not a peak — silence, not a guess");
  else fail("climbsAPeak guesses when the area type is unknown");
  if (campingGate({ discipline: "alpine" })) ok("campingGate still admits alpine with no area at all");
  else fail("campingGate stopped admitting alpine");
  if (campingGate({ discipline: "trad", _dbArea: { areaType: "peak" } })) ok("campingGate admits trad on a peak");
  else fail("campingGate does not admit trad on a peak");
  if (!campingGate({ discipline: "sport", _dbArea: { areaType: "crag" } })) ok("campingGate refuses sport on a crag");
  else fail("campingGate admits sport on a crag");
}

// ── 9. No camping data anywhere → a PLACEHOLDER, and no crash. Owner rule 2026-10-07: an empty
//    section a route can have stays on the page for climbers to fill. The gate (section 8) still
//    decides WHETHER the route can have one — a crag gets no placeholder, because it gets no section.
{
  const t = text(render(route("alpine", {}), "planner"));
  if (t.includes(HEAD) && t.includes("No camps or bivy sites yet")) ok("no camping data renders the section as an add-a-camp placeholder");
  else fail("a gated route with no camping data shows no CAMPING & BIVY placeholder");
}


// ── 12. IN THE ORDER THE WALK IN REACHES THEM (owner, 2026-10-24). One list, ordered by distance
//    from the trailhead, a site with no distance placed by its height, a site with neither last; the
//    researched `role` is a TAG on the site, never a group that would put a high camp above the valley
//    campground you sleep at first. Replaced the WHERE MOST PARTIES SLEEP / OTHER OPTIONS / NOT YET
//    SORTED groups.
{
  const names = (l) => campRouteOrder(l).map((s) => s.name).join(" > ");
  const o1 = names([{ name: "High", distMi: 6, elev: 7000 }, { name: "Low", distMi: 2, elev: 4000 }, { name: "Mid", distMi: 4, elev: 5500 }]);
  if (o1 === "Low > Mid > High") ok("sites with a distance run from the trailhead outward");
  else fail("sites with a distance are not in walking order: " + o1);
  const o2 = names([{ name: "Loose" }, { name: "High", distMi: 6, elev: 7000 }, { name: "Valley CG", elev: 1200 }, { name: "Lake", elev: 5000 }, { name: "Low", distMi: 2, elev: 4000 }]);
  if (o2 === "Valley CG > Low > Lake > High > Loose") ok("a site with only a height slots in by height; one with neither comes last");
  else fail("height-only or unplaceable sites are misplaced: " + o2);
  const o3 = names([{ name: "A", elev: 5000 }, { name: "B", elev: 5000 }]);
  if (o3 === "A > B") ok("a tie keeps the stored order");
  else fail("a tie reordered the stored list: " + o3);

  const t = text(render(route("alpine", { bivy: [
    { name: "Side Bivy", role: "route", elev: 2800 }, { name: "Base Camp Alpha", role: "main", elev: 2000 }, { name: "Loose Site" },
  ] }), "planner"));
  const a = t.indexOf("Base Camp Alpha"), b = t.indexOf("Side Bivy"), c = t.indexOf("Loose Site");
  if (a >= 0 && b > a && c > b) ok("the page draws the sites in walking order, not stored or use order");
  else fail(`the page did not draw the sites in walking order (alpha ${a}, side ${b}, loose ${c})`);
  if (!/WHERE MOST PARTIES SLEEP|OTHER OPTIONS|NOT YET SORTED/.test(t)) ok("no use-group heading splits the walking order");
  else fail("a use-group heading is back, splitting the list out of walking order");
  if (/Where most parties sleep/.test(t.slice(a, b)) && /Other option/.test(t.slice(b, c)) && !/Where most parties sleep|Other option/.test(t.slice(c))) ok("each site carries its use as a tag, and an unsorted site claims none");
  else fail("the use tags are missing, on the wrong site, or an unsorted site claims a use");
  // The on-screen "Listed in the order you reach them" sentence went with the intro (2026-11-14);
  // campOrderNote stays as a helper and is checked directly below.
  if (campOrderNote([{ name: "x" }, { name: "y" }]) === "" && campOrderNote([{ name: "x", elev: 1 }]) === "") ok("no order claim when nothing can be placed, or for one site");
  else fail("the order note claims a walking order it could not establish");

  const step = campFromPrev({ name: "B", distMi: 5, elev: 6000 }, { name: "A", distMi: 2, elev: 4500 });
  if (/on from A · /.test(step) && /higher$/.test(step)) ok(`a site states the stretch from the camp before it ("${step}")`);
  else fail("the stretch from the previous camp is missing: " + JSON.stringify(step));
  if (campFromPrev({ name: "B", elev: 6000 }, { name: "A", distMi: 2, elev: 4500 }) === "") ok("no stretch is stated without two known distances");
  else fail("a stretch was stated from a missing distance");
}

// ── 12a. The contribute form's ROLE options speak the page's words: the tag a site carries is the
//    option the climber picked. They once read "Main camp" / "On the route" while the page said
//    something else, so a climber chose one vocabulary and found their camp filed under another.
//    Read from the source: the form is a modal a static render of the route page does not open.
{
  const src = readAppFile(path.join(ROOT, "RouteDetail.jsx")) /* stitched: SuggestFix lives in src/components since PR59 */;
  const sel = src.match(/aria-label=\{"Site "\+\(idx\+1\)\+" role"\}[\s\S]*?<\/select>/);
  if (!sel) { fail("ANCHOR LOST: the camping form's role <select> is gone or renamed — its labels were not checked"); }
  else {
    const opts = Object.fromEntries([...sel[0].matchAll(/<option value="([^"]*)">\{"([^"]*)"\}<\/option>/g)].map((m) => [m[1], m[2]]));
    const stems = (s) => (String(s || "").toLowerCase().match(/[a-z]+/g) || []).map((w) => w.replace(/s$/, ""));
    for (const role of ["main", "route"]) {
      const tag = campRoleLabel(role), label = opts[role];
      if (!label) fail(`the camping form offers no "${role}" role option`);
      else if (!tag) fail(`campRoleLabel gives a "${role}" site no tag`);
      else if (stems(tag).every((w) => stems(label).includes(w))) ok(`the form's "${role}" option ("${label}") names the tag the site shows (${tag})`);
      else fail(`the form's "${role}" option reads "${label}" but the site is tagged ${tag}`);
    }
    if (opts[""] != null && campRoleLabel("") === "") ok(`the form keeps an unsorted choice ("${opts[""]}"), which shows no tag`);
    else fail("the camping form lost its unsorted / not-sure role option, or an unsorted site claims a use");
  }
}

// ── 12b. A role:"hidden" stub hides the same-named Campsite PIN from the list, and itself.
{
  const t = text(render(route("alpine", {
    bivy: [{ name: "Base Camp Alpha", role: "main" }, { name: "Wrong Valley Camp", role: "hidden" }],
    waypoints: [{ name: "Wrong Valley Camp", type: "Campsite", lat: 48.4, lng: -121.0 }],
  }), "planner"));
  const start = t.indexOf(HEAD), intro = t.indexOf("pin under ROUTE TRACK", start);
  const end = t.indexOf("ROUTE TRACK", intro >= 0 ? intro + 21 : start);
  const panel = t.slice(start, end > start ? end : undefined);
  if (start >= 0 && !panel.includes("Wrong Valley Camp") && panel.includes("Base Camp Alpha")) ok("a hidden stub keeps its pin out of the camping list");
  else fail("a role:hidden stub did not hide its pin (or hid the whole panel)");
}

// ── 12c. ONE PLACE UNDER TWO SPELLINGS lists once, and the pin lends the researched site its
//    distance. The Glacier Peak shape (2026-10-22): a researched "Mackinaw Shelter camp, North Fork
//    Sauk" and a pin "Mackinaw Shelter (former shelter site)", both at 2,950 ft. And the two ways the
//    rule must REFUSE: two lakes 100 ft apart that differ by "Lower"/"Middle", and a record with no
//    height, which is never guessed into another.
{
  const th = { name: "North Fork Sauk Trailhead", type: "Trailhead", elev: 2050, distMi: 0 };
  const t = text(render(route("alpine", {
    bivy: [{ name: "Mackinaw Shelter camp, North Fork Sauk", elev: 2950, role: "route", notes: "First night." }],
    waypoints: [th, { name: "Mackinaw Shelter (former shelter site)", type: "Campsite", elev: 2950, distMi: 5, lat: 48.1, lng: -121.1 }],
  }), "planner"));
  const start = t.indexOf(HEAD), intro = t.indexOf("pin under ROUTE TRACK", start);
  const end = t.indexOf("ROUTE TRACK", intro >= 0 ? intro + 21 : start);
  const panel = t.slice(start, end > start ? end : undefined);
  const n = (panel.match(/Mackinaw Shelter/g) || []).length;
  if (start >= 0 && n === 1) ok("a site and a pin spelling one place differently list once");
  else fail(`the Mackinaw shape rendered ${n} rows naming it (want 1) — a differently spelled pin is a second camp again`);
  if (/5(\.0)? mi/.test(panel)) ok("the merged pin lends its trail distance to the researched site");
  else fail("the merged pin's distance did not reach the researched site");
  if (samePlaceCamp({ name: "Lower Blum Lake", elev: 4900 }, { name: "Middle Blum Lake", elev: 5000 })) fail("Lower and Middle Blum Lake were merged — two lakes are one camp");
  else ok("Lower and Middle Blum Lake stay two camps");
  if (samePlaceCamp({ name: "Wing Lake" }, { name: "Wing Lake camp", elev: 6923 })) fail("a record with no height was merged by name alone");
  else ok("a record with no height is never merged by name alone");
  if (samePlaceCamp({ name: "Wing Lake", elev: 6900 }, { name: "Wing Lake camp", elev: 6923 })) ok("Wing Lake / Wing Lake camp at 6,900 / 6,923 ft are one place");
  else fail("Wing Lake and Wing Lake camp were not recognised as one place");
}

// ── 12d. CHOOSING A CAMP: the night the trip plan spends there, and the walk in at the planner pace.
{
  const itin = { days: [
    { n: 1, title: "Approach to Glacier Gap camp", objective: "Reach high camp at Glacier Gap" },
    { n: 2, title: "Ferry Basin to Queets Basin", objective: "Climb the peak and return to Low Divide" },
    { n: 3, title: "Hike out to Glacier Gap", objective: "Return to trailhead" },
  ] };
  const r = { itinerary: itin };
  const got = (nm) => JSON.stringify(campNightsOf(r, nm));
  if (got("Glacier Gap") === "[1]") ok("a day that ENDS at a camp tags its night (and the last day is never a night)");
  else fail(`Glacier Gap read as nights ${got("Glacier Gap")} (want [1])`);
  if (got("Ferry Basin") === "[]") ok("the place a day LEAVES is not tagged as that night");
  else fail(`Ferry Basin, which day 2 leaves, was tagged ${got("Ferry Basin")}`);
  if (got("Low Divide, the pass camp") === "[2]") ok("\"return to X\" tags X as that night");
  else fail(`"return to Low Divide" read as ${got("Low Divide, the pass camp")} (want [2])`);
  if (campNightsLabel([1, 2], 3) === "Nights 1\u20132 of the 3-day trip plan") ok("night label reads as a range");
  else fail("night label: " + campNightsLabel([1, 2], 3));
  const s = { distMi: 5, gainFt: 900 };
  const slow = campWalkHrs(s, { fit: "beginner", pack: 20 }), fast = campWalkHrs(s, { fit: "expert", pack: 5 });
  if (slow > fast) ok("the walk-in time moves with the planner's fitness and pack");
  else fail(`walk-in time did not respond to the planner inputs (${slow} vs ${fast})`);
  if (campWalkHrs({ distMi: 5, gainFt: null }, {}) === null) ok("no walk-in time without a gain — distance alone would read fast");
  else fail("a walk-in time printed with no gain behind it");
  const th = { name: "TH", type: "Trailhead", elev: 2050, distMi: 0 };
  const t = text(render(route("alpine", {
    itinerary: itin,
    bivy: [{ name: "Glacier Gap", elev: 7300, role: "main", notes: "High camp." }],
    waypoints: [th, { name: "Glacier Gap", type: "Campsite", elev: 7300, distMi: 15, lat: 48.1, lng: -121.1 }],
  }), "planner"));
  if (t.includes("Night 1 of the 3-day trip plan")) ok("the night tag reaches the camp card");
  else fail("the night tag did not reach the screen");
  // To the tenth, as TRIP PROFILE and Full trip time print it (campWalkIn, 2026-12-30); it was the nearest half hour.
  if (/\u2248\d+(\.\d)? h walk in at your planner pace/.test(t)) ok("the walk-in time reaches the camp card");
  else fail("the walk-in time did not reach the screen");
  if (!t.includes("Choosing a camp:")) ok("no 'Choosing a camp' explainer (removed at the owner's request, 2026-11-14)");
  else fail("the 'Choosing a camp' explainer is back — the owner asked for it removed (2026-11-14)");
}

// ── 13. OVERNIGHT PERMIT: what + where + the agency link, and only an https link.
{
  const acc = { overnight_permit: { what: "Free self-issue wilderness permit", where: "Fill one out at the trailhead kiosk.", url: "https://www.fs.usda.gov/x" } };
  const t = text(render(route("alpine", { bivy: [SITE], access: acc }), "planner"));
  const html = render(route("alpine", { bivy: [SITE], access: acc }), "planner");
  if (t.includes("OVERNIGHT PERMIT") && t.includes("Free self-issue wilderness permit") && t.includes("trailhead kiosk")) ok("the overnight permit renders what and where");
  else fail("the overnight permit did not render inside the camping panel");
  if (html.includes('href="https://www.fs.usda.gov/x"')) ok("the permit link renders");
  else fail("the permit link did not render");
  if (overnightPermitOf({ access: { overnight_permit: { what: "x", url: "javascript:alert(1)" } } }).url === null) ok("a non-https permit url is refused");
  else fail("a non-https permit url was accepted");
  if (overnightPermitOf({ access: {} }) === null) ok("no overnight permit renders nothing");
  else fail("an empty access block produced a permit");
}

// ── 20. WHERE CLIMBERS SAY THEY SLEPT (0358). The log form's WHERE DID YOU CAMP? stores cond.camps by
// the names this list uses; the panel counts reports per site by NAME (case aside, nothing fuzzier),
// once per report, and offers a camp no site carries as one to ADD — never writing it into the list.
{
  const sites = [{ name: "Boston Basin" }, { name: "Sahale Glacier camp" }];
  const acts = [
    { date: "2026-08-01", cond: { camps: ["boston basin", "Sahale Glacier camp"] } },
    { date: "2026-08-20", cond: { camps: ["Boston Basin", "Boston Basin"] } },
    { date: "2026-07-04", cond: { camps: ["Basin Creek"] } },
    { date: "2026-07-05", cond: { nights: "0" } },
  ];
  const r = campReportsOf(sites, acts);
  const bb = r.by.get(0), sg = r.by.get(1);
  if (bb && bb.n === 2 && bb.last === "2026-08-20") ok("a camp's count is of reports, once each, case aside, with the latest date");
  else fail(`campReportsOf counted Boston Basin as ${JSON.stringify(bb)} (want n 2, last 2026-08-20)`);
  if (sg && sg.n === 1) ok("a second camp in one report counts for that camp too");
  else fail("the second camp of a multi-camp report was not counted");
  if (r.extra.length === 1 && r.extra[0].name === "Basin Creek" && r.extra[0].n === 1) ok("a camp the list lacks comes back as one to add");
  else fail(`unlisted camps came back as ${JSON.stringify(r.extra)}`);
  if (campReportsOf([{ name: "Wing Lake" }], [{ cond: { camps: ["Wing Lake camp"] } }]).by.size === 0) ok("a near-miss name is not counted against a listed camp");
  else fail("a near-miss camp name was counted against a listed site");
  if (campSleptLine(null) === "" && /^Slept here in 2 trip reports/.test(campSleptLine(bb))) ok("the slept-here line reads as a count of reports");
  else fail(`campSleptLine said ${JSON.stringify(campSleptLine(bb))}`);
  const t = text(render(route("alpine", { bivy: [SITE], activity: [{ id: "a1", user: "x", date: "2026-08-01", cond: { camps: ["Boston Basin"] } }, { id: "a2", user: "y", date: "2026-08-02", cond: { camps: ["Hidden Lake"] } }] }), "planner"));
  if (t.includes("Slept here in 1 trip report")) ok("a reported night reaches the camp's card on the Planner");
  else fail("a trip report's camp did not reach the CAMPING & BIVY card");
  if (t.includes("NAMED IN TRIP REPORTS") && t.includes("Hidden Lake")) ok("an unlisted reported camp is offered on the Planner");
  else fail("an unlisted camp from a trip report was not offered to add");
}

// ── 14. NIGHT BY NIGHT, and the main camp is the one most parties sleep at (owner note
//    2026-11-26: "it's not always the main campsite where people mostly camp"). The first camp in
//    walking order is often a valley campground; the main camp (kept above Show more) must be the one most parties use, and NIGHT BY
//    NIGHT must be built from RESEARCHED nights only (bivy[].nights), never the trip plan's wording.
{
  const itin = { days: [{ n: 1, title: "Hike in" }, { n: 2, title: "Summit" }, { n: 3, title: "Out" }] };
  const valley = { name: "Valley Campground", elev: 2000, type: "camp", role: "route", nights: [0], why: "Car camp by the trailhead for an early start on day one." };
  const high = { name: "High Basin", elev: 6500, type: "camp", role: "main", nights: [1, 2], why: "Running water and flat tent sites one long day from the summit.", notes: "Rock walls on the knoll." };
  const mid = { name: "Mid Lake", elev: 4500, type: "camp", role: "route", nights: [1], why: "Halfway in; a late start or a slow party stops here." };
  const r = { itinerary: itin, bivy: [valley, mid, high] };
  const sites = campSites(r);
  const pi = campPrimaryIndex(sites, new Map());
  if (sites[pi] && sites[pi].name === "High Basin") ok("the main camp is the one most parties sleep at, not the first in walking order");
  else fail(`campPrimaryIndex chose ${sites[pi] && sites[pi].name} (want High Basin)`);
  const ord = campsMainFirst(sites, new Map()).map(i => sites[i].name).join(",");
  if (ord === "High Basin,Valley Campground,Mid Lake") ok("the camp most parties sleep at is listed FIRST, the rest in walking order (owner 2026-12-16)");
  else fail("camps listed as " + ord + " (want High Basin first, then walking order)");
  const many = campPrimaryIndex([{ name: "A", role: "main" }, { name: "B", role: "main" }], new Map([[1, { n: 3 }]]));
  if (many === 1) ok("between two main camps, the one trip reports name most is the main one");
  else fail(`two main camps: chose ${many} (want 1, the reported one)`);
  const plan = campNightPlan(sites, 3);
  const sig = plan.map(p => campNightRowLabel(p.nights) + ":" + (p.main ? p.main.name : "-") + "/" + p.alts.map(a => a.name).join(",")).join(" | ");
  if (sig === "Night before:-/Valley Campground | Night 1:High Basin/Mid Lake | Night 2:High Basin/") ok("night plan: the night before, each night's usual camp and its options");
  else fail("night plan read " + sig);
  if (!campNightPlan(campSites({ itinerary: itin, bivy: [{ name: "Hike in", role: "main" }] }), 3).length) ok("no night plan from the trip plan's wording alone");
  else fail("a night plan was built with no researched nights");
  if (JSON.stringify(campStoredNights({ nights: [5, 1, 1, "2"] }, 3)) === "[1,2]") ok("stored nights are integers inside the plan, deduped and sorted");
  else fail("campStoredNights: " + JSON.stringify(campStoredNights({ nights: [5, 1, 1, "2"] }, 3)));
  const t = text(render(route("alpine", { itinerary: itin, bivy: [valley, mid, high] }), "planner"));
  const slice = t.slice(t.indexOf(HEAD));
  if (slice.includes("NIGHT BY NIGHT") && slice.includes("Running water and flat tent sites") && slice.includes("OTHER OPTIONS")) ok("NIGHT BY NIGHT reaches the Planner with each camp's reason");
  else fail("NIGHT BY NIGHT did not render on the Planner");
  if (slice.split("Running water and flat tent sites").length === 2) ok("a planned camp's reason is printed once, not again on its open card");
  else { fail("the main camp's reason printed twice"); if (process.env.DBG) console.log(slice.slice(0, 3000)); }
  const html = render(route("alpine", { itinerary: itin, bivy: [valley, mid, high] }), "planner");
  const campCards = html.slice(html.indexOf("CAMPING &amp; BIVY"));
  if (!/aria-expanded="true"/.test(campCards.slice(0, campCards.indexOf("ROUTE TRACK") > 0 ? campCards.indexOf("ROUTE TRACK") : 20000))) ok("no camp card is rendered open (owner 2026-12-16: all start collapsed)");
  else fail("a camp card renders open before any tap");
}

console.log(failures
  ? `\ncheck:camping: ${failures} failure(s).`
  : "\ncheck:camping: ok — CAMPING & BIVY reaches the Planner tab and merges both stores.");
process.exit(failures ? 1 : 0);

// Injection-tested (re-run these after any change to the panel or its mount):
//   1. Delete the CampingPanel mount from the planner line   -> ANCHOR LOST, exits 1.
//   2. Drop "scrambling" from the gate                        -> case 1 fails naming scrambling.
//   3. Move the mount back to the safety line                 -> cases 1 and 2 both fail.
//   4. Make campSites() return only route.bivy                -> case 4 fails (waypoint half).
//   5. Remove the `seen` dedupe from campSites()              -> case 5 fails with 2 (want 1).
//   6. Render the raw gain instead of the "below" wording     -> 10b fails on the negative number.
//   7. Derive distMi from lat/lng for bivy sites              -> 10d fails (a chord is not a trail).
//   8. Make trailheadFt() return a constant instead of null   -> 10e fails (a gain with no anchor).
//   9. Revert campingGate() to the bare catOf() list           -> 11 fails naming trad on a peak.
//  10. Make climbsAPeak() return true unconditionally          -> 11 fails on trad-on-a-CRAG.
// The five collapse cases (8c/8d) are automated in
// scripts/oneoff/inject-camping-collapse-cases.mjs — 5/5, each proving its edit landed by
// checksum first. Re-run it after any change to CampSite or campDetail.
