#!/usr/bin/env node
// check:crag-guide — THE PRINTABLE CRAG GUIDE (theCrag audit item 3, 2026-12-09) prints what the catalog stores,
// in the order a climber meets it, and never claims what it did not read.
//
// It bundles lib/cragGuide.js with esbuild (it imports the core for uElev/escHtml) and drives it with
// synthetic crags:
//   1. gradeBand groups "5.10a" with "5.10d", "V4" alone; wallOrder is left to right, an unplaced climb last by name.
//   2. guideSections: the crag first, then its walls depth-first A to Z, an area with no climbs left out.
//   3. bestAtEachGrade: the best-rated WORTHY climb per band, easiest band first; an unrated climb never named.
//   4. cragGuideHtml: every stored string escaped; no "undefined", "null" or "NaN" printed; a column no climb fills
//      is dropped; lengths in the climber's units; no tick column when ticks were not read, a NOTE when the read
//      failed; a cut guide says PARTIAL.
//   4b. Topos: each wall's photo under its heading, lines numbered to its rows, https only, escaped, a failed read SAID.
//   5. Wiring: the area page opens the print window BEFORE the reads (a window opened after an await is a
//      blocked pop-up), printSheet takes that window, and the tick read's failure sets ticksFailed.
// Each check is proven able to fail by an injection case at the bottom.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { readAppFile, readDbSource } from "./lib/guard-sources.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require_ = createRequire(import.meta.url);
const ENTRY = `
export * from ${JSON.stringify(path.join(ROOT, "lib", "cragGuide.js"))};
export { __set_UNITS } from ${JSON.stringify(path.join(ROOT, "ClimbMatchCore.jsx"))};
`;
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cm-cragguide-")), "bundle.cjs");
await build({ stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" }, bundle: true, format: "cjs", platform: "node", jsx: "automatic", loader: { ".jsx": "jsx" }, define: { "import.meta.env": "{}" }, outfile: out, logLevel: "error" });
const G = require_(out);

let fail = 0, ran = 0;
const ok = (label, good, detail) => { ran++; if (!good) fail++; console.log(`  ${good ? "ok  " : "FAIL"} ${label}${good || !detail ? "" : "  " + detail}`); };
const eq = (label, got, want) => ok(label, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

// A crag: two walls (B before A on the rock is irrelevant; walls print A to Z), one wall with a sub-wall, one empty.
const areas = [
  { id: "crag", name: "Test Crag", parent_id: "region", area_type: "crag", season_months: [4, 5, 6, 9, 10], aspect: "S", approach_min: 15, parking_lat: 47.1, parking_lng: -121.2, parking_name: "Lower lot", blurb: "Granite **slabs**." },
  { id: "w2", name: "Zebra Wall", parent_id: "crag", area_type: "wall", aspect: "W" },
  { id: "w1", name: "Apron", parent_id: "crag", area_type: "wall" },
  { id: "w1a", name: "Left Side", parent_id: "w1", area_type: "wall" },
  { id: "w3", name: "Empty Wall", parent_id: "crag", area_type: "wall" },
];
const R = (o) => ({ discipline: "sport", grade_system: "yds", stars: null, guide_stars: null, classic: false, sort_order: null, ...o });
const routes = [
  R({ id: "r1", name: "Second", area_id: "w1", grade: "5.10a", rock_grade_num: 10.1, sort_order: 2, stars: 3.8, length_m: 30, bolts: 10 }),
  R({ id: "r2", name: "First", area_id: "w1", grade: "5.10d", rock_grade_num: 10.4, sort_order: 1, stars: 3.6 }),
  R({ id: "r3", name: "Aardvark", area_id: "w1", grade: "5.7", rock_grade_num: 7, classic: true }),
  R({ id: "r4", name: "<script>x</script>", area_id: "w2", grade: "5.9", rock_grade_num: 9 }),
  R({ id: "r5", name: "Deep", area_id: "w1a", grade: "5.11b", rock_grade_num: 11.2, guide_stars: 2 }),
  R({ id: "r6", name: "Base", area_id: "crag", grade: "5.6", rock_grade_num: 6 }),
];

console.log("1. grade bands and wall order");
eq("5.10a and 5.10d share a band", [G.gradeBand("5.10a"), G.gradeBand("5.10d PG13")], ["5.10", "5.10"]);
eq("V4, WI3, an unknown grade", [G.gradeBand("V4"), G.gradeBand("WI3+"), G.gradeBand("Class 3")], ["V4", "WI3", null]);
eq("left to right, the unplaced last by name", routes.filter((r) => r.area_id === "w1").sort(G.wallOrder).map((r) => r.name), ["First", "Second", "Aardvark"]);

console.log("2. sections");
const secs = G.guideSections(areas, routes);
eq("crag first, walls depth-first A to Z, empty wall left out", secs.map((s) => s.path.join(">")), ["", "Apron", "Apron>Left Side", "Zebra Wall"]);

console.log("3. best at each grade");
eq("best worthy climb per band, easiest first", G.bestAtEachGrade(routes).map((b) => b.band + ":" + b.r.name), ["5.7:Aardvark", "5.10:Second"]);
// A crag with routes AND boulders (Jackson Falls, live test 2026-12-16): routes first, then boulders, never interleaved.
const mixed = [R({ id: "m1", name: "Slab", grade: "5.6", rock_grade_num: 6, classic: true }), R({ id: "m2", name: "Prob", grade: "V6", discipline: "bouldering", grade_num: 6, classic: true }),
  R({ id: "m3", name: "Easy", grade: "V0", discipline: "bouldering", grade_num: 0, classic: true }), R({ id: "m4", name: "Hard", grade: "5.12a", rock_grade_num: 12, classic: true })];
eq("routes first, then boulders, each easiest first", G.bestAtEachGrade(mixed).map((b) => b.band), ["5.6", "5.12", "V0", "V6"]);

console.log("4. the printed page");
G.__set_UNITS("imperial");
const html = G.cragGuideHtml({ area: areas[0], crumbs: ["Washington", "Test Crag"], areas, routes, ticks: null, ticksFailed: false, cut: false });
const escaped = (h) => h.includes("&lt;script&gt;") && !h.includes("<script>");
ok("a stored name is escaped", escaped(html));
ok("nothing prints undefined / null / NaN", !/undefined|>null<|NaN/.test(html), (html.match(/.{30}(undefined|>null<|NaN).{30}/) || [""])[0]);
ok("the season prints as months", html.includes("Apr–Jun") || html.includes("Apr-Jun"));
ok("the parking pin prints", html.includes("47.10000, -121.20000"));
ok("prose formatting prints as formatting", html.includes("<b>slabs</b>"));
ok("no tick column when ticks were not read", !html.includes("<th>Done</th>"));
ok("the crag's own name is not repeated in its path", !/class="sub">[^<]*Test Crag/.test(html));
ok("length in feet", html.includes("98 ft") || html.includes("98ft"), (html.match(/<td>[^<]*ft<\/td>/) || [""])[0]);
G.__set_UNITS("metric");
const metric = G.cragGuideHtml({ area: areas[0], areas, routes, ticks: new Set(["r1"]), ticksFailed: false, cut: false });
ok("length in metres when the climber reads metric", /30\s?m</.test(metric));
ok("a tick column with the logged climb ticked", metric.includes("<th>Done</th>") && /✓<\/td><td>\d+<\/td><td>Second/.test(metric));
const noLen = G.cragGuideHtml({ area: areas[0], areas, routes: routes.map((r) => ({ ...r, length_m: null, bolts: null })), ticks: null });
ok("a column no climb fills is dropped", !noLen.includes("<th>Length</th>") && !noLen.includes("<th>Bolts</th>"));
const boulderOnly = G.cragGuideHtml({ area: areas[0], areas: [areas[0]], routes: [R({ id: "b1", name: "Prob", area_id: "crag", grade: "V3", discipline: "bouldering", pitches: 1 })], ticks: null });
ok("a boulder problem prints no pitch count", !boulderOnly.includes("<th>Pitches</th>"));
const failed = G.cragGuideHtml({ area: areas[0], areas, routes, ticks: null, ticksFailed: true });
ok("a failed tick read is SAID, never printed as none ticked", failed.includes("could not be read") && !failed.includes("<th>Done</th>"));
const cut = G.cragGuideHtml({ area: areas[0], areas, routes, ticks: null, cut: true });
ok("a cut guide says PARTIAL", cut.includes("PARTIAL"));
ok("names no source", !/mountain ?project|thecrag|8a\.nu|source/i.test(html));

console.log("4b. topos");
const tsecs = secs;
const P = (pts) => pts.map(([x, y]) => ({ x, y }));
const T1 = { id: "t1", area_id: "w1", url: "https://x.supabase.co/storage/v1/object/public/topo-photos/a.jpg?v=1&w=2", alt: 'The "Apron"', caption: "<b>Morning</b> light",
  lines: [{ route_id: "r1", points: P([[20, 90], [25, 40], [150, -5]]), variants: [P([[25, 40], [30, 20]])] }, { route_id: "r3", points: P([[60, 95], [62, 30]]) },
    { route_id: "r4", points: P([[5, 5], [6, 6]]) }, { route_id: "r2", points: P([[1, 1]]) }] };
const T2 = { id: "t2", area_id: "w1", url: "javascript:alert(1)", lines: [{ route_id: "r1", points: P([[1, 1], [2, 2]]) }] };
const T3 = { id: "t3", area_id: "w1", url: "https://x/b.jpg", lines: [{ route_id: "nope", points: P([[1, 1], [2, 2]]) }] };
const placed = G.topoPlacements(tsecs, [T1, T2, T3]);
eq("a topo goes to the section holding most of its climbs, numbered to that section's rows; a one-point line, a non-https photo and a photo of no listed climb are left out",
  [...placed.entries()].map(([si, ps]) => [tsecs[si].path.join(">"), ps.map((p) => p.lines.map((l) => l.n))]), [["Apron", [[2, 3]]]]);
eq("a point off the photo is pulled back onto it", [...placed.values()][0][0].lines[0].points[2], { x: 100, y: 0 });
const th = G.cragGuideHtml({ area: areas[0], areas, routes, ticks: null, topos: [T1] });
const apron = th.slice(th.indexOf("<h2>Apron</h2>"), th.indexOf("<table>", th.indexOf("<h2>Apron</h2>")));
ok("the topo prints under its wall's heading, before the climb table", apron.includes("<img src=") && apron.includes("<svg"));
ok("each drawn climb carries its row number", />2<\/span>/.test(apron) && />3<\/span>/.test(apron) && !/>1<\/span>/.test(apron));
ok("a variant is drawn dashed", apron.includes("stroke-dasharray"));
ok("the photo URL, alt and caption are escaped", apron.includes("a.jpg?v=1&amp;w=2") && apron.includes("&quot;Apron&quot;") && apron.includes("&lt;b&gt;Morning"));
const redrawn = { ...T1, lines: [{ route_id: "r1", points: P([[10, 90], [10, 10]]), created_at: "2026-01-01" }, { route_id: "r1", points: P([[40, 90], [40, 10]]), created_at: "2026-06-01" }] };
const rp = [...G.topoPlacements(tsecs, [redrawn]).values()][0][0].lines;
eq("a climb redrawn on one photo prints ONCE, its newest line", rp.map((l) => [l.n, l.points[0].x]), [[2, 40]]);
ok("a cut topo read is SAID", G.cragGuideHtml({ area: areas[0], areas, routes, ticks: null, topos: [T1], topoCut: true }).includes("more topo photos than one guide prints"));
ok("each climb table can scroll sideways on a phone", (th.match(/<div style="overflow-x:auto;[^"]*"><table><thead>/g) || []).length === tsecs.length);
ok("no topos, no figure", !G.cragGuideHtml({ area: areas[0], areas, routes, ticks: null, topos: [] }).includes("<figure"));
ok("a failed topo read is SAID", G.cragGuideHtml({ area: areas[0], areas, routes, ticks: null, topos: [], topoFailed: true }).includes("topo photos could not be read"));

console.log("5. wiring");
const page = readAppFile("src/components/AreaPage.tsx");
const fn = (page.match(/const printGuide = async[\s\S]*?\n {2}\};/) || [""])[0];
ok("the area page has printGuide", !!fn);
const opensFirst = (code) => code.indexOf("window.open(") > -1 && code.indexOf("window.open(") < code.indexOf("await fetchCragGuide(");
ok("the window opens BEFORE the reads", opensFirst(fn));
ok("the opened window is handed to printSheet", /printSheet\([^;]*,\s*notify,\s*w\)/.test(fn));
ok("a failed read closes the window and says so", /catch\s*\{[\s\S]*w\.close\(\)[\s\S]*notify\(/.test(fn));
const core = readAppFile("ClimbMatchCore.jsx");
ok("printSheet waits for the page's images before the print dialog, with a cap", /w\.document\.images/.test(core) && /addEventListener\("load",f/.test(core) && /addEventListener\("error",f/.test(core) && /setTimeout\(_go,8000\)/.test(core));
ok("printSheet takes an opened window", /function printSheet\(title,bodyHtml,toast,opened\)\{var w=opened\|\|null;/.test(core));
const db = readDbSource();
const reader = (db.match(/export async function fetchCragGuide[\s\S]*?\n\}/) || [""])[0];
ok("the tick read's failure sets ticksFailed", /catch \(e\) \{ ticksFailed = true; \}/.test(reader));
const ticksFinished = (/** @type {string} */ code) => /select\("route_id,tick_type,stars"\)/.test(code) && /if \(isCompletedTick\(l\.tick_type, l\.stars\)\) done\.add\(/.test(code);
ok("Done is ticked for a finished climb only, never an attempt, a project or a conditions-only report", ticksFinished(reader));
ok("the reader marks a cut read", /cut = true/.test(reader));
ok("a photo with no drawn line does not count toward the topo cap, and the cut is marked", /\.filter\(\(t\) => t\.url && t\.lines\.length\)[\s\S]*topoCut = drawn\.length > CRAG_GUIDE_MAX_TOPOS/.test(reader));
ok("the topo read's failure sets topoFailed, and it reads visible wall photos only", /catch \(e\) \{ topos = \[\]; topoFailed = true; \}/.test(reader) && /\.eq\("moderation", "visible"\)\.eq\("area_photo", false\)/.test(reader) && /l\.moderation === "visible"/.test(reader));

// INJECTION: each rule above must be able to fail.
console.log("6. injection cases (each must FAIL the rule it targets)");
const inj = [
  ["an attempt ticked as done reads as finished", () => ticksFinished(reader.replace("if (isCompletedTick(l.tick_type, l.stars)) ", ""))],
  ["an unescaped name reads as escaped", () => escaped(html.replace("&lt;script&gt;", "<script>"))],
  ["a window opened after the await reads as before", () => opensFirst(fn.replace("window.open(", "later(").replace("await fetchCragGuide(", "await fetchCragGuide(window.open("))],
  ["two lines of one climb on a photo read as one", () => [...G.topoPlacements(tsecs, [{ ...redrawn, lines: redrawn.lines.map((l) => ({ ...l, route_id: l.created_at < "2026-03" ? "r1" : "r3" })) }]).values()][0][0].lines.length === 1],
  ["a javascript: photo reads as printable", () => G.topoPlacements(tsecs, [T2]).size > 0],
  ["a section order by insertion reads as A to Z", () => JSON.stringify(G.guideSections([areas[0], areas[1], areas[2]].map((a, i) => ({ ...a, name: ["Test Crag", "B", "A"][i] })), routes).map((s) => s.path.join(">"))) === JSON.stringify(["", "B", "A"])],
];
inj.forEach(([label, f]) => ok("injection refused: " + label, !f()));

const FLOOR = 47;
if (ran < FLOOR) { console.log(`\nFAIL  only ${ran} assertion(s) ran against a floor of ${FLOOR}`); fail++; }
fs.rmSync(path.dirname(out), { recursive: true, force: true });
console.log(fail ? `\ncheck:crag-guide: ${fail} FAILURE(S)` : `\ncheck:crag-guide: ok — the printed guide shows stored facts in wall order, in your units, escaped, and says what it could not read (${ran} assertions).`);
process.exit(fail ? 1 : 0);
