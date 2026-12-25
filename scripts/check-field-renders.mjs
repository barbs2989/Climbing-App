#!/usr/bin/env node
import { fileHref } from "./lib/file-href.mjs";
// check:field-renders — for every enriched route column, does its value actually reach a
// screen? A column can be mapped in dbRouteToCamel, offered in the fix form, and still be
// displayed nowhere. `routes.descent_text` was exactly that: populated on 1,021 routes,
// rendered on none, while the fix form invited climbers to write into it (#707). Grep does
// not find that — every identifier is referenced. Only rendering does.
//
// Method. For each field, take a REAL value out of the nightly snapshot, inject it alone onto a bare
// route, render all six sub-tabs with react-dom/server, and look for a distinctive substring
// of that value in the output.
//
// Two mistakes this deliberately avoids:
//
//   Invented shapes. The predecessor (scripts/oneoff/measure-which-tab-renders-each-field.mjs)
//   hand-wrote samples like `emergency: {rangerStation:"…"}`. If the real column is shaped
//   `{phone, sar}` the probe renders nothing and the field looks dead when it is fine. Values
//   come from real rows and go through dbRouteToCamel, so the shape is whatever ships.
//
//   Isolation false-positives. A field may only render beside another one. So each field is
//   measured twice — alone on a bare route, and again on the real route it came from. Only
//   "absent in BOTH" is reported as unrendered; "absent alone, present on the real route" is
//   reported as conditional, which is information, not a bug.
//
// Numeric-only fields (no string leaf to search for) cannot be proven this way and are
// reported as UNPROVABLE rather than quietly passed.
//
// It reads NO DATABASE (since 2026-12-24). The rows are the public nightly snapshot the app itself
// downloads for offline use (scripts/build-state-snapshots.mjs): raw PostgREST rows, every column.
// Sampling live needed 61 partial indexes on `routes` (0387) so that one query per column did not
// walk 315k rows, and those indexes were kept up to date on every write; 0678 dropped 51 of them.
//
//   npm run check:field-renders
//   npm run check:field-renders -- --snap <folder of washington-*.json.gz>   # no download
//
// Exit 1 if any field renders nowhere.
import { build } from "esbuild";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import zlib from "zlib";

const ROOT = process.cwd();          // never hardcode a worktree — the predecessor did, and
                                     // measured a different branch's code than the one you ran it in
const require_ = createRequire(import.meta.url);
const TABS = ["overview", "forecast", "conditions", "planner", "safety", "photos", "partners"];

// Column -> the camelCase field RouteDetail would read. Derived from dbRouteToCamel; a column
// whose camel name is identical is listed once.
const FIELDS = [
  ["approach", "approach"], ["descent", "descent"], ["descent_text", "descentText"],
  ["approach_logistics", "approachLogistics"], ["road", "road"], ["access", "access"],
  // `permit_url` was here and is NOT a column: routes has 95 columns and exactly one
  // permit-ish one, `permit`. Every run queried it, got HTTP 400 42703, and the old
  // `if (!r.ok) return []` turned that into "NO DATA" — so a name that had never resolved
  // sat in the results table looking like an unpopulated column. The fail-closed change
  // below surfaced it on its first honest run against a live DB.
  // Removing it is right; the reason first given for it was WRONG, and the wrong reason is
  // the dangerous part — it would justify deleting a working feature.
  //
  // What is true: there is no `permit_url` COLUMN, `lib/db.js` maps only `permits: r.permit`,
  // and this guard's subject is column -> screen. With no column there is nothing here to
  // query, which is the whole justification for dropping the entry.
  //
  // What is FALSE, and was written here: that the contribute form does not offer it and that
  // no DB route can have one. `permitUrl` IS offered — `{k:"permitUrl",label:"Permit link"}`
  // in RouteDetail's own FIELDS list (the fix form is defined there, NOT in ClimbMatch.jsx,
  // which is how the first check missed it) — it is in `SS`, and RouteDetail renders
  // `<a href={route.permitUrl}>` beside the permit prose. A DB route reaches it through the
  // CONTRIBUTION OVERLAY, which needs no column: dbContribs rows are grouped by field, gated
  // on `SS[rc.field]`, and applied onto the route object client-side once the 3-agree gate
  // passes. So the feature works end to end and must not be "cleaned up" on the strength of
  // this guard no longer listing it.
  ["permit", "permits"],
  ["waypoints", "waypoints"], ["gpx", "gpxPts"], ["elev_pts", "elevPts"],
  ["itinerary", "itinerary"], ["timing", "timing"],
  ["hazards", "hazards"], ["obj_haz", "objHaz"], ["watch_out", "watchOut"],
  ["comms", "comms"], ["emergency", "emergency"],
  ["climate", "climate"], ["season", "season"], ["best_season", "bestSeason"],
  ["seasonal_guidance", "seasonalGuidance"], ["seasonal_hazards", "seasonalHazards"],
  ["crowds", "crowds"], ["partner_requirements", "partnerRequirements"],
  ["pitch_detail", "pitchDetail"], ["rappel_detail", "rappelDetail"], ["rappel_count_note", "rappelCountNote"],
  // `difficulty` is the 5-axis profile {physical,technical,exposure,commitment,routefinding}
  // that DiffRadar draws, populated on 8,029 routes. It was never in this list, so the guard that
  // exists to catch a column reaching no screen had never asked about it.
  //
  // It was NOT unreached — an earlier version of this comment said so and was wrong.
  // `dbRouteToCamel` opens `return { ...r, ... }`, so every snake_case column arrives whether or
  // not the mapper names it; `grep` finding no reference proves nothing. Verified by running the
  // pre-change mapper: `.difficulty` came back intact. The 24,236 -> 39,027 character measurement
  // is real but measures the VALUE OF THE DATA on a route that has it, not a defect.
  ["difficulty", "difficulty"],
  // 0122's three. This list is HAND-MAINTAINED, so a new column is invisible here until someone
  // adds it — and these three were the ones most worth watching: `bivy`'s panel has already been
  // left defined and mounted NOWHERE once, by a merge that kept main's copy of the dense line the
  // mount lived on. The guard that exists to catch exactly that could not see the column.
  ["approach_variants", "approachVariants"], ["bivy", "bivy"], // climbing_route left this list 2026-12-16: its sections were folded into pitch_detail (above) and the column is empty
 
  ["gear", "gear"], ["detailed_rack", "detailedRack"], ["what_to_bring", "whatToBring"],
  ["gear_confidence", "gearConfidence"],
  ["pro_tips", "proTips"], ["pro_needs", "proNeeds"], ["beta", "beta"],
  ["overview", "overview"], ["description", "desc"], ["face", "face"],
  ["sling_rack", "slingRack"], ["rope_note", "ropeNote"], ["corrections", "corrections"],
  ["verif", "verif"], ["data_quality", "dataQuality"], ["lists", "lists"],
  // The six `0135` writes. All have ZERO populated rows, so the real-value method has nothing
  // to pull — they are judged through SENTINELS below and **no query is issued for them**.
  // Listed here so they are walked at all; before this they were absent and unguarded.
  ["prot_rating", "protRating"], ["start_type", "startType"], ["landing", "landing"],
  ["pads", "pads"], ["rock", "rock"], ["crux", "crux"],
  // ROUTE FACTS (2026-10-01). `bolts` is 0240's column. The other five are the guidebook facts
  // the owner asked for in the same pass; their migration was NOT applied with this change (see
  // the PR), and a sentinel needs no column, so the READER is proven either way. All six are
  // judged through SENTINELS — every one starts with zero populated rows.
  ["bolts", "bolts"], ["alt_names", "altNames"],
  ["variations", "variations"], ["ffa", "ffa"], ["fwa", "fwa"],
  // 0242: the route TOP anchor, judged by sentinel like the six above.
  ["anchor", "anchor"],
  // 0243: where the route starts on its wall.
  ["location", "location"],
  // guide_stars left this list 2026-12-24: the owner removed its Reputation tile; it only helps pick the area pages' classics.
];

// The route screen is NOT just <RouteDetail/>. ClimbMatch.jsx mounts sibling panels next to
// it, per sub-tab, each fed enrichRoute(selRoute) — and those panels own whole columns:
// crowds, partner_requirements, seasonal_guidance and data_quality live in EnrichmentPanels,
// emergency in EmergencyRescueCard, aspect in AspectSunPanel. A probe that renders only
// RouteDetail reports every one of them as dead. Mirror the real composition instead.
const ENTRY = `
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import RouteDetail from ${JSON.stringify(path.join(ROOT, "RouteDetail.jsx"))};
import { dbRouteToCamel } from ${JSON.stringify(path.join(ROOT, "lib/db.js"))};
import { enrichRoute, EmergencyRescueCard, C, MOUNTAINS } from ${JSON.stringify(path.join(ROOT, "ClimbMatchCore.jsx"))};
import AspectSunPanel from ${JSON.stringify(path.join(ROOT, "src/components/AspectSunPanel.tsx"))};
import ActionIcon from ${JSON.stringify(path.join(ROOT, "src/components/ActionIcon.tsx"))};
import { SeasonalGuidancePanel, CrowdsPanel, PartnerRequirementsPanel } from ${JSON.stringify(path.join(ROOT, "EnrichmentPanels.jsx"))};
const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const noop = () => {};
const h = React.createElement;
export { dbRouteToCamel };
// Mirrors the per-sub-tab sibling blocks in ClimbMatch.jsx.
function siblings(route, tab) {
  const r = enrichRoute(route);
  const mtn = MOUNTAINS.find((x) => x.id === route.mountainId) || route._dbArea;
  // Overview no longer mounts a sibling panel: DataQualityPanel (the DATA QUALITY box) was
  // removed with ProvenancePanel's DATA CONFIDENCE box — two panels grading the route's data
  // above the route itself. The data_quality column is recorded in KNOWN below as a deliberate
  // non-reader. This harness must mirror what the app actually mounts, or it measures a
  // screen nobody sees.
  if (tab === "overview") return [];
  if (tab === "planner") return [
    h(AspectSunPanel, { key: "asp", route: r, sunReports: {}, onSuggestSun: noop }),
    h(SeasonalGuidancePanel, { key: "sg", route: r, C, ActionIcon }),
    h(CrowdsPanel, { key: "cr", route: r, C, ActionIcon }),
  ];
  if (tab === "partners") return [h(PartnerRequirementsPanel, { key: "pr", route: r, C, ActionIcon })];
  if (tab === "safety") return mtn ? [h(EmergencyRescueCard, { key: "er", route: r, mountain: mtn })] : [];
  return [];
}
export function render(route, tab) {
  return renderToStaticMarkup(h(QueryClientProvider, { client: qc },
    h(RouteDetail, { route, initialSubTab: tab, onBack: noop, onSubTab: noop,
      contribs: [], myReports: [], connections: [], comments: {}, hzVotes: {}, sunReports: {},
      diffRatings: {}, crewsForRoute: [], myStars: {}, presence: null }),
    ...siblings(route, tab)));
}`;

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-fields-")), "b.cjs");
await build({ stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" }, bundle: true,
  format: "cjs", platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" },
  define: { "import.meta.env": "{}" }, outfile: out, logLevel: "error" });
const { render, dbRouteToCamel } = require_(out);

const txt = (h) => h.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ")
  .replace(/&[a-z#0-9]+;/g, " ").replace(/\s+/g, " ").trim();

// EVERY string leaf inside a value, with the key path that reached it. Testing only the
// longest leaf — which is what the predecessor did — condemns a whole column because one
// buried sub-key is not displayed: `pitch_detail` renders a visible table but its per-pitch
// `note` may sit behind a toggle, and a single-needle probe calls that "never renders".
// A field passes if ANY leaf reaches a screen; the leaves that do not are reported by path,
// which is the more useful answer anyway.
function leavesOf(v, depth = 0, keyPath = "") {
  if (depth > 4 || v == null) return [];
  if (typeof v === "string") return v.trim().length >= 14 ? [{ path: keyPath || "(self)", text: v.trim() }] : [];
  if (Array.isArray(v)) return v.flatMap((x, i) => leavesOf(x, depth + 1, keyPath ? keyPath + "[]" : "[]"));
  if (typeof v === "object") return Object.entries(v).flatMap(([k, x]) => leavesOf(x, depth + 1, keyPath ? keyPath + "." + k : k));
  return [];
}
// Dedupe by path — an array of 12 pitches yields 12 leaves at the same path, and one hit
// proves the path renders.
function leafPaths(v) {
  const byPath = new Map();
  for (const l of leavesOf(v)) if (!byPath.has(l.path) || byPath.get(l.path).text.length < l.text.length) byPath.set(l.path, l);
  return [...byPath.values()];
}
// The app splits paragraphs and re-wraps, so match on a contiguous inner slice rather than
// the whole string — a needle that spans a paragraph break would never be found.
const probe = (hay, needle) => {
  const n = needle.replace(/\s+/g, " ").trim();
  for (const piece of n.split(/(?<=[.;])\s+/)) {
    const p = piece.trim();
    if (p.length >= 14 && hay.includes(p.slice(0, 90))) return true;
  }
  return hay.includes(n.slice(0, 60));
};

// THE ROWS. Washington alone: it is the state with the most detail filled in, and measured
// 2026-12-24 its files hold at least 8 rows for every column below that is not judged by a
// sentinel. If a column ever has none there it reads NO DATA, which is printed, never passed off
// as rendered.
//
// A FAILED READ IS NOT AN EMPTY COLUMN. On 2026-08-12 a dead database made every column read NO
// DATA, and the run told its reader to delete correct entries from KNOWN. So a snapshot that does
// not arrive whole ends the run here, before any verdict exists.
const SNAP_URL = "https://barbs2989.github.io/Climbing-App/states/";
const SNAP_STATE = "Washington";
const SNAP_DIR = (() => { const i = process.argv.indexOf("--snap"); return i > 0 ? process.argv[i + 1] : null; })();

// `fetch` has no default timeout, so an accepted connection that never answers would hang the job
// with no output. Three tries, because a dropped transfer is the ordinary failure here.
async function download(file) {
  let why = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) await new Promise((res) => setTimeout(res, 2000 * attempt));
    try {
      const res = await fetch(SNAP_URL + file, { signal: AbortSignal.timeout(60000) });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
      why = `HTTP ${res.status}`;
      if (res.status === 404) break; // the file is not there: asking again cannot help
    } catch (e) { why = String((e && e.message) || e); }
  }
  console.error(`check:field-renders FAILED — could not read the nightly snapshot (${file}: ${why}).`);
  if (why === "HTTP 404") console.error("  The file is missing from the site: look at state-snapshots.yml and deploy.yml, which build and publish it.");
  // ci-db-inconclusive.mjs keys on this sentence: a site that did not answer is not a red job.
  else console.error("  this run proves NOTHING about the app. Re-run it.");
  process.exit(1);
}
async function loadRows() {
  let files, read;
  if (SNAP_DIR) {
    files = fs.readdirSync(SNAP_DIR).filter((f) => /^washington-\d+\.json\.gz$/.test(f));
    read = async (f) => fs.readFileSync(path.join(SNAP_DIR, f));
  } else {
    const index = JSON.parse((await download("index.json")).toString("utf8"));
    const entry = index.states && index.states[SNAP_STATE];
    if (!entry) { console.error(`check:field-renders FAILED — the snapshot index lists no ${SNAP_STATE}; last night's build left it out.`); process.exit(1); }
    console.log(`rows: the ${new Date(index.generatedAt).toISOString().slice(0, 10)} snapshot of ${SNAP_STATE} (${entry.routeCount} climbs)`);
    files = entry.parts.map((x) => x.file);
    read = download;
  }
  const parts = [];
  for (const f of files) parts.push(JSON.parse(zlib.gunzipSync(await read(f)).toString("utf8")));
  const areas = new Map(parts.flatMap((x) => x.areas || []).map((a) => [a.id, a]));
  // Sorted by id so the sample is the same from run to run: a verdict that depends on file order cannot be trusted.
  const routes = parts.flatMap((x) => x.routes).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (routes.length < 5000 || !areas.size) {
    console.error(`check:field-renders FAILED — the snapshot holds ${routes.length} climbs and ${areas.size} areas. That is a broken file, not a small state.`);
    process.exit(1);
  }
  return routes.map((x) => ({ ...x, areas: areas.get(x.area_id) || null })); // the shape `select=*,areas(*)` returns
}
const ROWS = await loadRows();

// A name in FIELDS that is no column at all reads as unpopulated for ever (`permit_url` did, for
// months). The generated schema says which it is; a column newer than the snapshot is only waiting.
const schemaSql = fs.readFileSync(path.join(ROOT, "SUPABASE_SCHEMA.sql"), "utf8");
const ROUTE_COLUMNS = new Set([...schemaSql.split("CREATE TABLE public.routes (")[1].split("\n);")[0].matchAll(/^ {2}([a-z_]+) /gm)].map((m) => m[1]));
const notColumns = FIELDS.map(([col]) => col).filter((col) => !ROUTE_COLUMNS.has(col));
if (notColumns.length) {
  console.error("check:field-renders FAILED — FIELDS names no such column: " + notColumns.join(", "));
  console.error("  Drop the entry or correct the name (or run npm run gen:schema, if the column is new). Do NOT touch KNOWN for this.");
  process.exit(1);
}
const rowsWith = (col) => ROWS.filter((x) => x[col] != null).slice(0, 8);

// Two bases, because whole sections are discipline-gated: RouteGearCheck (and the essentials
// box it owns) render only when cragOnly is FALSE, CragRack only when it is true, and the Plan/Safety tabs behave differently
// either side of that line. Probing alpine alone reported crag-only sections as dead — the
// same blind spot that let #655 hide the crag safety advice.
const BASES = {
  alpine: {
    id: "probe", name: "Probe Route", grade: "5.8", gradeSystem: "yds",
    discipline: "alpine", pitches: 3, mountainId: "probe_area",
    _dbArea: { id: "probe_area", name: "Probe Area", areaType: "peak", region: "Washington" },
  },
  crag: {
    id: "probe", name: "Probe Route", grade: "5.10a", gradeSystem: "yds",
    discipline: "trad", pitches: 3, mountainId: "probe_area",
    _dbArea: { id: "probe_area", name: "Probe Area", areaType: "crag", region: "Washington" },
  },
};
const BARE = BASES.alpine;

// A THIRD base, for the bouldering-only tiles. `landing`, `pads` and `start_type` are shown
// on a boulder problem and nowhere else, so probing them from `crag` reports live columns as
// dead — the same discipline-gating trap this file already records for `RouteGearCheck`.
const BOULDER = {
  id: "probe", name: "Probe Problem", grade: "V4", gradeSystem: "vscale",
  discipline: "bouldering", pitches: 1, mountainId: "probe_area",
  _dbArea: { id: "probe_area", name: "Probe Area", areaType: "crag", region: "Washington" },
};

// SENTINEL COLUMNS — the hole the real-value method cannot see, by construction.
//
// Everything above pulls a REAL value from the snapshot. A column with **zero populated rows**
// therefore has nothing to pull, reports `NO DATA`, and is never checked at all — which is
// precisely the moment you most want to know its reader is wired, i.e. just after a migration
// adds it and before any backfill. `0135` shipped the write for these six; #855 then had to
// prove they reach a screen with a 106-line ONE-OFF
// (`scripts/oneoff/probe-six-proposal-columns-render.mjs`), because this guard structurally
// could not answer it. That one-off is now folded in here and deleted: a verification nobody
// runs is not a verification, which is the rule this whole file exists to enforce.
//
// Method: inject a distinctive sentinel onto a bare route and look for it on screen. It proves
// the READER exists independently of whether any row is populated.
//
// Two traps, both inherited from #855's probe rather than rediscovered:
//   - `dbRouteToCamel` emits BOTH `rock` and `rockType` from the single `rock` column, so
//     patching one of them reports a healthy column as dead. Mimic the MAPPER, never the column.
//   - `pads` is numeric and the TECH STATS tiles render through `<CountUp/>`, which is
//     `useState(0)` reaching its target only inside a `useEffect`. Effects do not run under
//     `renderToStaticMarkup`, so a numeric tile renders **0** and its value can never be
//     asserted here. For those, assert only that the page CHANGED — never the number. Same
//     warning `check:bare` carries.
const SENTINELS = {
  prot_rating: { base: BASES.crag, patch: { protRating: "ZZPROTZZ" } },
  start_type: { base: BOULDER, patch: { startType: "ZZSTARTZZ" } },
  landing: { base: BOULDER, patch: { landing: "ZZLANDZZ" } },
  rock: { base: BASES.crag, patch: { rock: "ZZROCKZZ", rockType: "ZZROCKZZ" } },
  crux: { base: BASES.crag, patch: { crux: "ZZCRUXZZ" } },
  pads: { base: BOULDER, patch: { pads: 7 }, numeric: true },
  // ROUTE FACTS. `bolts` renders through <CountUp/> like `pads`, so its NUMBER is unassertable
  // under SSR; the "Bolts" label is the anchor, and it must be absent without the field.
  // The dbRouteToCamel spread delivers these under their snake_case names too; the readers take
  // either, and the patch mimics the camelCase the page reads first.
  bolts: { base: BASES.crag, patch: { bolts: 9 }, numeric: true, anchor: "Bolts" },
  alt_names: { base: BASES.crag, patch: { altNames: ["ZZALTNAMEZZ"] } },
  variations: { base: BASES.crag, patch: { variations: ["ZZVARIATIONZZ"] } },
  ffa: { base: BASES.crag, patch: { ffa: "ZZFFAZZ" } },
  fwa: { base: BASES.alpine, patch: { fwa: "ZZFWAZZ" } },
  anchor: { base: BASES.crag, patch: { anchor: "ZZANCHORZZ" } },
  location: { base: BASES.crag, patch: { location: "ZZLOCATIONZZ" } },
  // `difficulty` had a sentinel here, anchored on DiffRadar's "Route-finding" label, asserting
  // the seeded profile stayed wired. The owner reset the breakdown to climbers' reads only
  // (2026-09-30), so DiffRadar renders on every route and reads no column — the anchor is now
  // present with or without the field and could only ever report NEVER RENDERS. Removed with the
  // reader; the column is recorded in KNOWN below.
};

// Render a sentinel-patched route across every sub-tab and report where it landed. Numeric
// columns are judged by "did the page change", string columns by finding the sentinel itself.
function assessSentinel(col) {
  const spec = SENTINELS[col];
  const patched = Object.assign({}, spec.base, spec.patch);
  const needle = Object.values(spec.patch).map(String).find((v) => v.startsWith("ZZ"));
  const hits = [];
  let changed = false;
  for (const tab of TABS) {
    let withField = "", without = "";
    try { withField = txt(render(patched, tab)); } catch { /* shape may throw */ }
    try { without = txt(render(spec.base, tab)); } catch { /* shape may throw */ }
    if (withField && withField !== without) changed = true;
    if (needle && withField.includes(needle)) hits.push(tab);
    // An all-numeric column can still have a deterministic ANCHOR in what it renders. Requiring
    // the anchor to be absent WITHOUT the field is what makes it evidence rather than decoration.
    else if (spec.anchor && withField.includes(spec.anchor) && !without.includes(spec.anchor)) hits.push(tab);
  }
  return { hits, changed, needle };
}

// A field can be USED without being echoed: a derived readout (the old PROTECTION card's
// rackSummary, removed 2026-10-23) never prints the raw gear prose verbatim even though the column drives the screen. Without
// this baseline the probe reports such a field as dead and sends you chasing a non-bug.
const BASELINE = {};
for (const [bname, b] of Object.entries(BASES)) {
  for (const tab of TABS) { try { BASELINE[bname + ":" + tab] = txt(render(b, tab)); } catch (e) { BASELINE[bname + ":" + tab] = ""; } }
}

// Render one candidate row and score how many of its leaves reached a screen. Split out of
// the loop so every candidate is judged by identical logic — a second, hand-inlined copy is
// how the retry path quietly diverges from the first-pick path.
function assessRow(cand, field) {
  const renderedAlone = {}, renderedReal = {};
  for (const [bname, b] of Object.entries(BASES)) {
    const isolated = Object.assign({}, b, { [field]: cand.camel[field] });
    for (const tab of TABS) {
      let a = "";
      try { a = txt(render(isolated, tab)); } catch (e) { /* isolated shape may throw */ }
      renderedAlone[bname + ":" + tab] = a;
    }
  }
  for (const tab of TABS) {
    try { renderedReal[tab] = txt(render(cand.camel, tab)); } catch (e) { renderedReal[tab] = ""; }
  }
  const keys = Object.keys(renderedAlone);
  const hitTabs = new Set(), condTabs = new Set(), missing = [];
  for (const leaf of cand.leaves) {
    let seenAlone = false, seenReal = false;
    for (const k of keys) if (probe(renderedAlone[k], leaf.text)) { seenAlone = true; hitTabs.add(k); }
    for (const tab of TABS) if (probe(renderedReal[tab], leaf.text)) { seenReal = true; condTabs.add("real:" + tab); }
    if (!seenAlone && !seenReal) missing.push(leaf.path);
  }
  return { hitTabs, condTabs, missing, keys,
    found: cand.leaves.length - missing.length,
    changedTabs: keys.filter((k) => renderedAlone[k] && renderedAlone[k] !== BASELINE[k]) };
}

// Did this column's value actually reach a screen? POSITIVE evidence only.
//
// #863 made a failed query fail closed, so NO DATA now reliably means "the query succeeded
// and no route has this column populated". That is the remaining hole: a genuinely empty
// column that is ALSO in KNOWN still reaches the stale test below, and the weaker phrasing
// of that test — "the verdict is something other than NEVER RENDERS" — reads NO DATA as
// "this renders now, remove it". Same wrong advice #863 documents, arriving down a path its
// fix does not cover, because no query failed.
//
// Defined up here with a self-test rather than beside its one use, because the self-test has
// to run BEFORE the columns are walked: this guard's healthy output is "no findings", which is exactly
// what a broken detector prints. Same reasoning as check:overflow's injected shapes.
// Columns read as a state rather than printed, proven by a script of their own (see the loop).
const PROVEN_ELSEWHERE = { gear_confidence: "scripts/oneoff/prove-gear-confidence-caption.mjs" };
const RENDERED = (v) => !/^NEVER RENDERS\b|^NO DATA$|^UNPROVABLE/.test(v);
for (const [verdict, want] of [
  ["renders", true], ["partial (2 of 5)", true], ["conditional (alpine only)", true],
  ["used, not echoed (derived/summarised)", true],
  ["NEVER RENDERS", false], ["NO DATA", false], ["UNPROVABLE (numeric/short)", false],
]) {
  if (RENDERED(verdict) !== want) {
    console.error(`check:field-renders FAILED — self-test: RENDERED(${JSON.stringify(verdict)}) should be ${want}.`);
    console.error("The stale-allowlist test depends on this, and nothing has been measured yet.");
    process.exit(1);
  }
}

const results = [];
for (const [col, field] of FIELDS) {
  // A sentinel column is judged SYNTHETICALLY. These columns had no populated rows when they were
  // added, and their values are short enums (`PG-13`, `sit`, `granite`): the real-value method
  // needs a string leaf of >=14 chars, so the sentinel is the right method for them permanently.
  if (SENTINELS[col]) {
    const s = assessSentinel(col);
    // A numeric sentinel WITH an anchor must both change the page and show its anchor: "the page
    // changed" alone would pass on any side effect of the patch.
    const shown = SENTINELS[col].numeric ? (s.changed && (!SENTINELS[col].anchor || s.hits.length > 0)) : s.hits.length > 0;
    results.push({
      col, field,
      verdict: shown
        ? (SENTINELS[col].numeric
          ? "renders (sentinel — value not assertable, CountUp under SSR)"
          : "renders (sentinel)")
        : "NEVER RENDERS (sentinel)",
      tabs: s.hits.map((t) => "sentinel:" + t), missing: [],
    });
    continue;
  }
  // gear_confidence is read as a STATE, never printed: the RACK caption changes on "inferred"
  // (and on no route-specific rack), and says nothing extra on "verified". Its values used to be
  // those two words only, too short to be leaves, so this column came out UNPROVABLE on its own.
  // Then the 2026-12 sport/trad fill runs wrote pipeline notes into it on 399 routes (2026-12-24 count) ("Area-level
  // details only; route-specific gear counts and placements unrecorded.", "generic
  // discipline-based recommendation; verify locally"). Those are the pipeline talking and must
  // never reach a screen, so finding them absent is right, but the ranking below picked one
  // and main went red with "reaches no screen". The caption is proven by
  // scripts/oneoff/prove-gear-confidence-caption.mjs, which renders all three states.
  if (PROVEN_ELSEWHERE[col]) { results.push({ col, field, verdict: "UNPROVABLE (state, not text: " + PROVEN_ELSEWHERE[col] + ")", tabs: [], missing: [] }); continue; }
  const rows = rowsWith(col);
  if (!rows.length) { results.push({ col, field, verdict: "NO DATA", tabs: [] }); continue; }

  // Rank rows by how many distinct leaf paths the value exposes — the widest test of the
  // column's real shape — but keep the runners-up. ONE row is not enough to declare a column
  // dead: some columns are consumed through a filter, so an unlucky sample renders nothing
  // while the column is fine. `what_to_bring` is passed as `essentials` and de-duplicated
  // against the discipline's assumed gear, so a route whose items are all assumed shows
  // nothing — that sample alone had this column recorded as NEVER RENDERS while it
  // demonstrably renders on 1,025 of 1,037 populated routes (98.8%); the 12 that show
  // nothing hold just ["Helmet"], which is correct de-duplication.
  const ranked = rows.map((row) => { const camel = dbRouteToCamel(row); return { row, camel, leaves: leafPaths(camel[field]) }; })
    .filter((c) => c.leaves.length)
    .sort((a, b) => b.leaves.length - a.leaves.length);
  if (!ranked.length) { results.push({ col, field, verdict: "UNPROVABLE (numeric/short)", tabs: [], missing: [] }); continue; }
  const CANDIDATES = 5;
  let best = ranked[0], picked = null;
  for (const cand of ranked.slice(0, CANDIDATES)) {
    const r = assessRow(cand, field);
    if (!picked || r.found > picked.r.found) { picked = { cand, r }; }
    if (r.found === cand.leaves.length) break;      // fully shown — no better outcome exists
  }
  best = picked.cand;

  const { hitTabs, condTabs, missing, found, changedTabs, keys } = picked.r;
  const verdict = found === 0
    ? (changedTabs.length ? "used, not echoed (derived/summarised)" : "NEVER RENDERS")
    : missing.length === 0 ? (hitTabs.size ? "renders" : "conditional (only beside other fields)")
    : "partial — " + found + "/" + best.leaves.length + " leaves shown";
  const tabs = hitTabs.size ? [...hitTabs] : condTabs.size ? [...condTabs] : changedTabs;
  results.push({ col, field, verdict, tabs, id: best.row.id, missing, sample: best.leaves[0].text.slice(0, 60) });
}

const pad = (s, n) => String(s).padEnd(n);
console.log("\n" + pad("column", 22) + pad("field", 20) + pad("verdict", 40) + "tabs");
console.log("-".repeat(104));
for (const r of results) {
  console.log(pad(r.col, 22) + pad(r.field, 20) + pad(r.verdict, 40) + (r.tabs.join(", ") || "—"));
}

// Known and explained. A column here is NOT a pass — it is a recorded decision, so that a
// column that goes dark tomorrow still fails. Empty this rather than grow it casually.
const KNOWN = {
  // seasonal_hazards was here as NEVER RENDERS. With deterministic ordering it scores
  // "partial — 1/5 leaves shown": only .avalanche.byMonth is consumed, and only when the area
  // has an avyZone. That was always the recorded reason, so the finding has not changed — but
  // "partial" is reported by the PARTIALLY SHOWN section, and KNOWN is keyed on NEVER RENDERS,
  // so leaving it here just makes the allowlist read stale.
  //
  // The other 4 sub-keys have no reader, and 2026-08-09 that was MEASURED rather than left as
  // "needs a home" (scripts/oneoff/measure-seasonal-hazard-overlap.mjs, 505 routes). Against
  // the text the route already shows (watch_out, hazards, obj_haz, climate, season):
  //     exposure            502 routes · 40% word overlap · 13 new content words
  //     weather.typical     495 routes · 48% overlap · 8 new words
  //     weather.probability 448 routes · 39% overlap · 9 new words
  //     crevasses           293 routes · 39% overlap · 10 new words
  // The enrichment cross-references its neighbours on purpose ("already flagged in on-file
  // hazards/watch_out"), so four new prose blocks would buy ~40 content words, half of them a
  // rephrase of WATCH OUT. DECIDED: do not give these a home. Unlike descent_text (#707) or
  // what_to_bring (#732), which said something nothing else did, this is an upstream dedup
  // problem — fix it in enrichment, not by growing the route screen.
  // what_to_bring was here recorded "Unconfirmed", and confirming it CONFIRMED it — the guard
  // was right and the recorded reason was wrong. The items were not "being filtered": the
  // filtered list `ess` was computed and then referenced in exactly one place, the early
  // return `if(!assumed.length&&!ess.length)return null`. It was never rendered. The box
  // printed `assumed`, the generic discipline kit, on all 1,037 populated routes. Fixed by
  // rendering it as "Specific to this route", so the entry is gone rather than reworded.
  // `lists` was here, recorded as "membership keys, not display copy" with a note that the
  // live column holds free prose an exact `.includes("state_hp")` could never satisfy. That
  // note was right and it was the whole bug: the column reached no screen AND fed a badge
  // that could not fire. lib/routeTags.js now maps that prose to slugs at read time and
  // RouteTagRow renders them as chips on the route page, so the column renders and the
  // badge can score. Entry removed rather than reworded — same as what_to_bring above.
  // ...and back, for a different reason: #1940 removed the tag chip row from the route page on
  // purpose (the owner's call — no route tags or features on the page), leaving `lists` with no
  // route-page reader. The column still decides Lists and Challenges membership, off the route
  // page, and lib/routeTags.js is still pinned by check:route-tags. Main was red on this from the
  // moment #1940 merged, and an entry here recorded the removal.
  // ...and back again: the owner asked to bring the tags back the same day, #1940 was reverted,
  // RouteTagRow renders `lists` once more, and the entry is removed.
  // Its only reader was EnrichmentPanels' DATA QUALITY box on Overview, removed together with
  // ProvenancePanel's DATA CONFIDENCE box: two panels, at the top of the page, both answering
  // "how complete is this route's data" before the route itself. Gaps are now reported by the
  // section that owns the missing field (GapNote), which says the same thing where it can be
  // acted on. This is a DELIBERATE removal of the reader, not an unnoticed hole — which is
  // exactly what this map is for. If the confidence/freshness read earns a home again, it
  // belongs next to the data it grades, not above it.
  // `corrections` lost its reader with the same box. Kept out on purpose rather than re-homed:
  // 501 routes carry it and the modal population is boilerplate — "None — consistent across
  // sources." is a correction that says nothing happened. `verif` went later (owner, 2026-12-16):
  // its one-line "Unverified" / "Community-reported" note under FACE / WHERE ON THE PEAK read as
  // a verdict on the climb, and the owner wants no "unverified" label anywhere in the app.
  corrections: "reader removed with the DATA CONFIDENCE box — graded bookkeeping, and much of "
    + "the column reads \"None — consistent across sources.\" The substantive half of that box, "
    + "`verif`, was kept as a one-line note on Overview for a while; that note is gone too.",
  verif: "reader removed on purpose (owner, 2026-12-16) — the \"Unverified\" / \"Community-reported\" "
    + "line on Overview was internal data-check status read by climbers as a verdict on the climb; "
    + "the app prints no \"unverified\" label for a route anywhere.",
  data_quality: "reader removed on purpose — the DATA QUALITY box duplicated DATA CONFIDENCE "
    + "at the top of Overview and both were replaced by per-section gap notices. Give it a "
    + "home beside the fields it grades if it comes back, not another page-level banner.",
  difficulty: "reader removed on purpose (owner, 2026-09-30) — DIFFICULTY BREAKDOWN is now the "
    + "average of climbers' own 1–5 reads, starting unrated, instead of a seeded enrichment "
    + "profile weighted as six votes. Do not re-wire the column as a base rating without asking.",
};
// `startsWith`, not `===`: a sentinel column reports "NEVER RENDERS (sentinel)" and must fail
// exactly like any other unrendered column. An equality test here would let the whole sentinel
// class report a defect and still exit 0 — the false pass this guard keeps having to relearn.
const isDead = (r) => r.verdict.startsWith("NEVER RENDERS");
const dead = results.filter((r) => isDead(r) && !KNOWN[r.col]);
const known = results.filter((r) => isDead(r) && KNOWN[r.col]);
if (known.length) {
  console.log("\nKNOWN, not rendered (recorded reasons):");
  for (const r of known) console.log("  " + r.col + " — " + KNOWN[r.col]);
}
// A name in KNOWN that has started rendering is stale bookkeeping; say so rather than let the
// list rot into a permanent excuse. RENDERED demands positive evidence — see its definition
// above for why "not NEVER RENDERS" is not the same question.
const stale = Object.keys(KNOWN).filter((c) => results.some((r) => r.col === c && RENDERED(r.verdict)));
if (stale.length) { console.log("\nSTALE allowlist entries (these now render — remove them): " + stale.join(", ")); process.exit(1); }
// The other direction the list can rot: a name matching NO column at all. That is bookkeeping
// about a column that has been renamed or dropped, and nothing above can see it — the stale
// test only ever looks at columns that ARE in `results`. It would otherwise sit here forever
// describing something gone. Precedent: #863 found `permit_url` had never been a column.
const orphan = Object.keys(KNOWN).filter((c) => !results.some((r) => r.col === c));
if (orphan.length) {
  console.error("\ncheck:field-renders FAILED — allowlist names no such column: " + orphan.join(", "));
  console.error("Renamed, dropped, or never existed? Fix the list rather than leaving it describing a column that is gone.");
  process.exit(1);
}
const cond = results.filter((r) => r.verdict.startsWith("conditional"));
const unprovable = results.filter((r) => r.verdict.startsWith("UNPROVABLE") || r.verdict === "NO DATA");
console.log("\n" + results.length + " fields · " + dead.length + " render nowhere · " + cond.length
  + " conditional · " + unprovable.length + " unprovable/no data");
if (unprovable.length) console.log("unprovable (no string leaf to search for): " + unprovable.map((r) => r.col).join(", "));
const partial = results.filter((r) => r.verdict.startsWith("partial"));
if (partial.length) {
  console.log("\nPARTIALLY SHOWN — these sub-keys reached no screen:");
  for (const r of partial) console.log("  " + r.col + ": " + r.missing.join(", ") + "   (sample " + r.id + ")");
}
if (dead.length) {
  console.log("\nFIELDS THAT REACH NO SCREEN:");
  // A sentinel column has no sample row by definition — printing "sample route undefined"
  // beside it reads as a broken guard rather than a real finding, which is the wrong thing to
  // hand somebody at the moment they are being told a column is dead.
  for (const r of dead) {
    if (r.verdict.startsWith("NEVER RENDERS (sentinel")) {
      const spec = SENTINELS[r.col];
      console.log("  " + r.col + "  (no populated row — probed with a sentinel on a bare "
        + spec.base.discipline + " route)\n      injected: " + JSON.stringify(spec.patch));
      continue;
    }
    console.log("  " + r.col + "  (sample route " + r.id + ")\n      value: " + JSON.stringify(r.sample));
  }
  process.exit(1);
}
console.log("\ncheck:field-renders: ok — every measurable enriched column reaches a screen.");
