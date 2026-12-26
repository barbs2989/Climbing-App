#!/usr/bin/env node
// check:area-pages — the website's area pages (scripts/build-area-pages.mjs) keep their promises.
//
// Builds a four-area catalog in a temp folder, runs the real generator over it, and reads what came
// out. It fails when: a described area gets no page; a place with nothing to say gets one (a thin
// page is worse than none); a small place's climbs go missing from the page above it; a page lacks
// its own title, description, canonical address or breadcrumb data; filler or a source name reaches a
// page; a page that is not written is linked or listed in the sitemap; or a missing snapshot makes
// the generator fail (the deploy must publish the app without the pages).
// What it cannot see: the live catalog. It reads no database and no network.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cm-area-pages-"));
const snap = path.join(tmp, "snap"), out = path.join(tmp, "out");
fs.mkdirSync(snap);
const LONG = "Test Wall is a granite cliff above the river, a short walk from the road. Most of the climbing is single-pitch trad on clean cracks, with a handful of bolted faces at its right end and shade from noon.";
const area = (o) => ({ parent_id: null, area_type: "crag", blurb: null, route_count: 0, lat: 47.1, lng: -121.5, ...o });
const areas = [
  area({ id: "testland", name: "Testland", area_type: "state", path: "usa.testland" }),
  area({ id: "tl_test_wall", name: "Test Wall", parent_id: "testland", blurb: LONG, rock: "granite", elevation_ft: 2400, season_months: [4, 5, 6, 7, 8, 9, 10] }),
  area({ id: "tl_tiny_block", name: "Tiny Block, The", parent_id: "tl_test_wall" }),
  area({ id: "tl_stub_crag", name: "Stub Crag", parent_id: "testland", blurb: "A small granite crag with 2 recorded routes. Parking and approach details are not recorded. " + "Verify access before visiting and use established paths at all times. ".repeat(2) }),
];
const route = (id, area_id, name, o) => ({ id, area_id, name, discipline: "trad", grade: "5.8", grade_system: "yds", grade_num: 8, pitches: 1, length_m: 25, stars: 3, ...o });
const routes = [route("tl_r1", "tl_test_wall", "First Crack"), route("tl_r2", "tl_test_wall", "Second Crack", { grade: "5.10a", grade_num: 10 }), route("tl_r3", "tl_tiny_block", "Lonely Problem", { discipline: "bouldering", grade: "V2", grade_system: "v", grade_num: 2 }), route("tl_r4", "tl_stub_crag", "Stub Route")];
fs.writeFileSync(path.join(snap, "testland-0.json.gz"), zlib.gzipSync(JSON.stringify({ v: 1, areas, routes })));
fs.writeFileSync(path.join(snap, "index.json"), JSON.stringify({ v: 1, generatedAt: 1, states: { Testland: { id: "testland", path: "usa.testland", parts: [{ file: "testland-0.json.gz" }] } } }));

const run = (...a) => spawnSync(process.execPath, [path.join(ROOT, "scripts/build-area-pages.mjs"), ...a], { encoding: "utf8" });
const fails = [];
const need = (ok, msg) => { if (!ok) fails.push(msg); };
const r = run("--snap", snap, "--out", out, "--site", "https://example.test/app/");
need(r.status === 0, `the generator failed: ${r.stderr || r.stdout}`);
const read = (rel) => { try { return fs.readFileSync(path.join(out, rel), "utf8"); } catch { return null; } };
const wall = read("areas/tl-test-wall/index.html"), state = read("areas/testland/index.html"), dir = read("areas/index.html"), map = read("sitemap-areas-1.xml");
need(!!wall, "a described area with climbs got no page");
need(!!state && !!dir, "the state page or the directory of states is missing");
need(read("areas/tl-tiny-block/index.html") === null, "a place with one climb and no description got a page of its own");
need(read("areas/tl-stub-crag/index.html") === null, "an area whose only text is filler got a page of its own");
if (wall) {
  need(/<title>Test Wall climbing – Testland \| ClimbMatch<\/title>/.test(wall), "the area page's title is not its own");
  need(wall.includes(`<meta name="description" content="Test Wall is a granite cliff`), "the area page's description is not built from its text");
  need(wall.includes(`<link rel="canonical" href="https://example.test/app/areas/tl-test-wall/">`), "the area page does not name its own address as canonical");
  need(wall.includes(`"@type":"BreadcrumbList"`), "the area page carries no breadcrumb data");
  need(wall.includes("First Crack") && wall.includes("Lonely Problem"), "a climb is missing: the area's own, or one from a place too small for its own page");
  need(wall.includes("The Tiny Block") && !wall.includes("tl-tiny-block/"), "a place with no page of its own is linked, or its name was not put in reading order");
  need(wall.includes("2,400 ft (732 m)"), "a height is not given in both feet and metres");
  need(wall.includes("Apr to Oct"), "the season is not written as a run of months");
  need(wall.includes(`href="../../?area=tl_test_wall"`), "the page does not open its area in the app");
}
if (state) need(state.includes("Stub Crag") && !state.includes("not recorded") && !state.includes("Verify access"), "the state page lost a small area, or printed filler");
if (map) need(map.includes("areas/tl-test-wall/") && !map.includes("tl-tiny-block") && !map.includes("tl-stub-crag"), "the sitemap lists a page that was not written, or misses one that was");
else fails.push("no sitemap was written");
need(/sitemap-areas-1\.xml/.test(read("sitemap.xml") || ""), "the sitemap index does not name the area sitemap");
for (const [name, html] of [["area", wall], ["state", state], ["directory", dir]]) if (html) need(!/mountain ?project|summitpost|peakbagger|wikipedia/i.test(html), `the ${name} page names a source`);
const none = run("--snap", path.join(tmp, "nothing-here"), "--out", path.join(tmp, "out2"));
need(none.status === 0 && !fs.existsSync(path.join(tmp, "out2")), "with no snapshot the generator must write nothing and exit 0");
fs.rmSync(tmp, { recursive: true, force: true });
if (fails.length) { console.error(`check:area-pages FAILED (${fails.length})\n` + fails.map((f) => "  ✗ " + f).join("\n")); process.exit(1); }
console.log("check:area-pages ✓ described areas get a page with their own title, description, address and breadcrumbs; thin and filler-only places are folded into the page above; the sitemap matches what was written");
