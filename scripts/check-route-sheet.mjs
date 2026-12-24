#!/usr/bin/env node
// check:route-sheet — THE PRINTED ROUTE SHEET (*Save as PDF*) carries every section the route page has
// (owner's note, 2026-12-24: "needs to share all the details it only shows a little bit now").
//
// It bundles lib/routeSheet.js with esbuild and drives it with one synthetic mountain route that has every field,
// one crag route and one bare route:
//   1. EVERY stored field's words reach the page (each is a unique token), on the route kind that shows it.
//   2. A bare route prints no empty heading, and nothing prints "undefined", "null", "NaN" or "[object".
//   3. Every stored string is escaped; a javascript: permit link is dropped; an http topo is left out.
//   4. PRIVACY: no reporter's name; a private, friends-only or unlabelled stored report's words never print.
//   5. A failed read (reports, topos, warnings) is SAID.
//   6. Lengths follow the climber's units.
//   7. Wiring: the share sheet opens the window before it waits for a read, and hands it to printSheet.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const p = (...x) => JSON.stringify(path.join(ROOT, ...x));
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-routesheet-")), "bundle.cjs");
await build({ stdin: { contents: `export * from ${p("lib", "routeSheet.js")}; export { __set_UNITS } from ${p("ClimbMatchCore.jsx")};`, resolveDir: ROOT, loader: "js" }, bundle: true, format: "cjs", platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" }, outfile: out, logLevel: "error" });
const G = createRequire(import.meta.url)(out);

let fail = 0, ran = 0;
const ok = (label, good, detail) => { ran++; if (!good) fail++; console.log(`  ${good ? "ok  " : "FAIL"} ${label}${good || !detail ? "" : "  " + detail}`); };
const body = (h) => h.replace(/<style>[\s\S]*?<\/style>/, "");
/** The tokens of `want` missing from the page. */
const missing = (h, want) => want.filter((t) => !h.toLowerCase().includes(t.toLowerCase()));

const T = [];
const t = (k) => { const w = "Zq" + k; T.push(w); return w; };
const peak = {
  id: "x_peak", name: "Zq Peak Route", discipline: "alpine", grade: "5.8", commitment: "IV", routeFt: 1200, pitches: 8, gainFt: 5000, distKm: 8, outingShape: "outback", maxAngle: 45,
  highPointFt: 9000, crux: t("crux"), face: t("face"), aspect: "NW", glacierTravel: "yes", altNames: [t("altname")], variations: [{ name: t("variation"), grade: "5.9" }], extraFacts: [{ label: t("xlabel"), value: t("xvalue") }],
  overview: t("overview") + " <script>alert(1)</script>", fa: t("fa"),
  peakMetadata: { geology: t("geology"), range: t("range") },
  partnerRequirements: { experienceLevel: t("experience"), fitnessSpec: { hiking: t("fitness") }, requiredSkills: [t("skill")], approachTime: t("apptime") },
  road: { name: t("road"), driveNote: t("drivenote"), status: t("roadstatus"), seasonalGate: t("gate") },
  approachLogistics: { trailhead: t("trailhead"), trailheadPass: t("pass"), trailheadParking: t("thparking"), trailheadFacilities: t("toilet"), trailheadLat: 48.1, trailheadLng: -121.2 },
  access: { permit: t("permit"), fees: t("fees"), rules: t("rules"), closures: t("closures"), land_manager: t("landmanager"), notes: t("apply"), overnight_permit: { what: t("overnight"), where: t("overnightwhere") } },
  permits: t("permitdetail"), permitUrl: "javascript:alert(1)",
  approach: t("approach"), approachVariants: [{ name: t("variant"), notes: t("variantnotes"), season: t("variantseason"), baseFinding: t("basefinding"), hazards: [t("varianthazard")] }],
  pitchDetail: [{ n: 1, grade: "5.7", lengthM: 30, note: t("pitchnote"), belay: t("belay"), anchor: t("pitchanchor"), gear: t("pitchgear") }, { n: 2, grade: "5.8", crux: true, note: t("pitch2") }],
  beta: [t("beta")], proTips: [t("tip")], descentText: t("descent"),
  rappels: t("rappelnote"), rappelDetail: [{ n: 1, lengthM: 25, anchor: t("rapanchor"), station: t("rapstation"), hazards: [t("raphazard")], pull: t("rappull"), notes: t("rapnotes") }],
  detailedRack: "Cams to 3 inches " + t("rack"), whatToBring: [t("bring")], ropeNote: t("ropenote"), ropeLengthM: 60,
  itinerary: { days: [{ title: t("daytitle"), objective: t("dayobjective"), note: t("daynote"), gainFt: 3000, miles: 4, schedule: [{ time: "3 AM", label: t("daysched") }] }], totalNote: t("totalnote"), cal: t("cal") },
  bivy: [{ name: t("camp"), elev: 6000, capacity: t("campcap"), water: t("campwater"), permit: t("camppermit"), why: t("campwhy"), notes: t("campnotes") }],
  season: t("season"), seasonalGuidance: { optimalWindow: t("window"), monthBreakdown: { July: { status: "optimal", reason: t("july") } } }, climate: { typical: t("climate"), spring: t("spring") },
  crowds: { estimatePerSeason: t("parties"), peakTraffic: t("traffic") },
  hazards: [t("hazard")], objHaz: [t("objhaz")], watchOut: [t("watchout")], seasonalHazards: { exposure: t("exposure"), crevasses: t("crevasse"), weather: { typical: t("weather"), probability: t("storm") }, avalanche: { byMonth: { January: "High" } } },
  comms: t("comms"), emergency: { rangerStation: t("ranger"), nearestHospital: t("hospital"), sheriffDispatch: t("dispatch"), notes: t("emnotes") },
  waypoints: [{ name: t("wptrailhead"), type: "Trailhead", lat: 48.1, lng: -121.2, elev: 3200, distMi: 0, directions: t("wpdirections") }, { name: t("wpsummit"), type: "Summit", lat: 48.2, lng: -121.1, elev: 9000, distMi: 5, note: t("wpnote") }],
  _dbArea: { id: "a", name: "Zq Peak", areaType: "peak", lat: 48.2, lng: -121.1 },
};
const area = [], c = (k) => { const w = "Zc" + k; area.push(w); return w; };
const crag = { id: "x_crag", name: "Zc Sport", discipline: "sport", grade: "5.11a", bolts: 9, routeFt: 90, location: c("location"), anchor: c("anchor"), wet: c("wet"), rockQuality: c("quality"), fixedGear: c("fixed"), sun: c("sun"), protRating: "PG13", rackItems: [{ item: c("rackitem"), qty: 2 }],
  _dbArea: { id: "w", name: "Wall", areaType: "crag", lat: 40, lng: -105, approach: c("walkin"), approachMin: 12, parkingNote: c("parknote"), seasonMonths: [4, 5] } };
const calc = { fit: "intermediate", pack: 10, party: 2, depart: 6, camp: 4 };
const acts = [
  { _dbId: 1, _vis: "public", user: "Nm Public", date: "2026-12-01", tickType: "Summit", condTags: ["Firm snow"], text: "Rp public words", beta: "Rp public beta", gearBeta: "Rp public gear", outcomeNote: "Rp public outcome" },
  { _dbId: 2, _vis: "friends", user: "Nm Friend", date: "2026-12-02", condTags: ["Dry"], text: "Rx friends words" },
  { _dbId: 3, visibility: "private", user: "Nm Mine", date: "2026-12-03", condTags: ["Dry"], text: "Rx private words" },
  { _dbId: 4, user: "Nm Unlabelled", date: "2026-12-04", condTags: ["Dry"], text: "Rx unlabelled words" },
  { _anon: true, user: "A climber (private report)", date: "2026-12-05", condTags: ["Dry"], text: "Rx anonymous words" },
];
const topos = [{ url: "https://x.test/a.jpg", caption: "Tp caption <b>", lines: [
  { route_id: "x_peak", created_at: "2026-01-01", points: [{ x: 1, y: 2 }, { x: 3, y: 4 }] },
  { route_id: "x_peak", created_at: "2026-02-01", points: [{ x: 11, y: 90 }, { x: 13, y: 14 }], pins: [{ x: 11, y: 50, category: "belay", note: "Tp two bolts" }] }] },
  { url: "http://x.test/insecure.jpg", lines: [] }];
const opts = { place: "Zq Place", area: peak._dbArea, calc, activity: acts, topos, warnings: [{ kind: "closure", text: "Wn closed", ends: "2099-01-01", area_name: "Wn Area" }], county: { county: "Skagit County", state: "Washington" } };

G.__set_UNITS("imperial");
const full = body(G.routeSheetHtml(peak, opts)), sport = body(G.routeSheetHtml(crag, { calc })), bare = body(G.routeSheetHtml({ id: "b", name: "Bare", discipline: "trad", grade: "5.9" }, { calc }));

console.log("1. every stored field reaches the page");
ok(`${T.length} fields of a mountain route`, !missing(full, T).length, "missing: " + missing(full, T).join(", "));
ok(`${area.length} fields of a crag route`, !missing(sport, area).length, "missing: " + missing(sport, area).join(", "));
ok("the grade, length, bolts and protection of a crag route", !missing(sport, ["5.11a", "90 ft", "<b>9</b>", "PG13"]).length);
ok("the area's running warning, on top", full.indexOf("Wn closed") > 0 && full.indexOf("Wn closed") < full.indexOf("Zqoverview"));
ok("the topo, its newest line only, its caption and its pin key", full.includes("x.test/a.jpg") && full.includes("11,90") && !full.includes("1,2 3,4") && full.includes("Tp two bolts") && full.includes("Tp caption &lt;b&gt;"));
ok("the rescue county", full.includes("Skagit County"));

console.log("2. nothing empty, nothing broken");
for (const [k, h] of [["mountain", full], ["crag", sport], ["bare", bare]]) {
  ok(`${k}: no undefined, null, NaN or [object`, !/\bundefined\b|\bnull\b|\bNaN\b|\[object/.test(h));
  ok(`${k}: no heading with nothing under it`, !/<h[34]>[^<]*<\/h[34]>(?=<h[23]>|<p class="end"|$)|<h2>[^<]*<\/h2>(?=<h2>|<p class="end"|$)/.test(h));
  ok(`${k}: no row with a blank label`, !/<th scope="row"><\/th>/.test(h));
}
ok("a bare route has no Getting there, Waypoints or reports", !/<h2>(Getting there|Waypoints|What climbers reported)<\/h2>/.test(bare));

console.log("3. escaped");
ok("a stored script tag is text", !full.includes("<script") && full.includes("&lt;script&gt;"));
ok("a javascript: permit link is not a link", !/href="javascript/i.test(full));
ok("a photo that is not https is left out", !full.includes("insecure.jpg"));

console.log("4. privacy: the page leaves the app");
ok("a public report prints its words", !missing(full, ["Rp public words", "Rp public beta", "Rp public gear", "Rp public outcome"]).length);
ok("no reporter is named", !/Nm (Public|Friend|Mine|Unlabelled)/.test(full));
ok("a friends-only, private, unlabelled or anonymous report's words never print", !full.includes("Rx "), (full.match(/Rx \w+/g) || []).join(", "));

console.log("5. a failed read is said");
const failed = body(G.routeSheetHtml(peak, { ...opts, activity: [], topos: [], warnings: [], reportsFailed: true, toposFailed: true, warningsFailed: true }));
ok("reports, topos and warnings", /reports could not be read/.test(failed) && /topo photos could not be read/.test(failed) && /warnings could not be checked/.test(failed));
ok("none of them is claimed when the reads worked", !/could not be (read|checked)/.test(full));

console.log("6. units");
G.__set_UNITS("metric");
const metric = body(G.routeSheetHtml(peak, opts));
ok("feet become metres", full.includes("1,200 ft") && !metric.includes("1,200 ft") && /366 m/.test(metric));

console.log("7. wiring");
const share = fs.readFileSync(path.join(ROOT, "src", "components", "RouteShareSheet.tsx"), "utf8");
const fn = share.slice(share.indexOf("const savePdf"), share.indexOf("return createPortal"));
ok("the window opens before the first await", fn.indexOf("window.open(") > 0 && fn.indexOf("window.open(") < fn.indexOf("await "));
ok("printSheet takes the opened window", /printSheet\([\s\S]*?,notify,w\)/.test(fn));
ok("the button runs it", /onClick=\{savePdf\}/.test(share));

// The checks can fail: a page with a field dropped, an empty heading, and a private report on it.
console.log("injection");
ok("a dropped field is caught", missing(full.replace(/Zqdescent/g, ""), T).length === 1);
ok("an empty heading is caught", /<h2>[^<]*<\/h2>(?=<h2>|<p class="end"|$)/.test("<h2>Gear</h2><h2>Safety</h2><p>x</p>"));

console.log(fail ? `\ncheck:route-sheet: ${fail} FAILURE(S)` : `\ncheck:route-sheet: ok — the printed route sheet carries every section of the page, escaped, in your units, with no private report on it (${ran} assertions).`);
process.exit(fail ? 1 : 0);
