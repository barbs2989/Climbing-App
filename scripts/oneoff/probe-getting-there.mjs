// Draw GETTING THERE in the states the 2026-12-25 audit fixed, at phone width, with no database: node scripts/oneoff/probe-getting-there.mjs OUT.png
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assertQuietBox } from "../lib/quiet-box.mjs";

assertQuietBox("probe-getting-there.mjs");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), OUT = process.argv[2];
if (!OUT) { console.error("usage: probe-getting-there.mjs OUT.png"); process.exit(2); }
const dir = fs.mkdtempSync(path.join(ROOT, ".cm-gt-"));
process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
const p = (f) => JSON.stringify(path.join(ROOT, f));
fs.writeFileSync(dir + "/e.js", `export {default as Page} from ${p("RouteDetail.jsx")};export {default as Area} from ${p("src/components/AreaGettingThere.tsx")};export {C} from ${p("ClimbMatchCore.jsx")};`);
await build({ entryPoints: [dir + "/e.js"], outfile: dir + "/b.mjs", bundle: true, format: "esm", platform: "node", jsx: "automatic", define: { "import.meta.env": "{}" }, external: ["react", "react-dom", "@tanstack/react-query"], logLevel: "error" });
globalThis.WebSocket ??= class {};
const { Page, Area, C } = await import(pathToFileURL(dir + "/b.mjs").href);
const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } }), h = React.createElement, noop = () => {};
const draw = (el) => renderToStaticMarkup(h(QueryClientProvider, { client: qc }, el));
const LOG = { trailhead: "Abercrombie Trailhead", trailheadDirection: "From the highway, turn north on Silver Creek Road." };
const route = (x) => draw(h(Page, { route: { id: "r", name: "Probe", grade: "5.8", discipline: "alpine", mountainId: "a", areaType: "peak", waypoints: [], ...x }, initialSubTab: "planner", onBack: noop, onSubTab: noop, contribs: [], myReports: [], connections: [], comments: {}, hzVotes: {}, sunReports: {}, gearEdits: {}, diffRatings: {}, crewsForRoute: [], myStars: {}, presence: null }));
const crag = { id: "a", name: "Probe Crag", areaType: "crag", lat: 48.7, lng: -121.1 };
const key = (id) => ["crag-facts-above", id, "c1.us"];
const area = (id) => draw(h(Area, { area: { id, name: "Upper Wall", area_type: "crag", path: "us.c1." + id }, C, onEdit: noop, flat: true }));
qc.setQueryData(key("w1"), { upWalkIn: { name: "Rainbow Mountain", approach: "Follow the wide path east from the lot, then take the left fork.", approachMin: 12 }, upParking: { name: "Rainbow Mountain", note: "Park in the paved lot at the end of the road.", lat: null, lng: null, pinName: null } });
qc.getQueryCache().build(qc, { queryKey: key("w2") }).setState({ status: "error", error: new Error("x"), fetchStatus: "idle" });
const panels = [
  ["Drive on the card, no road block", route({ approachLogistics: LOG })], ["Nothing on file", route({})],
  ["Closure past its date", route({ approachLogistics: LOG, road: { name: "Probe Road", status: "Closed through January 2, 2020 by a fire order." } })],
  ["Crag: pin only", route({ discipline: "sport", _dbArea: { ...crag, parkingLat: 48.71, parkingLng: -121.11 } })],
  ["Crag: drive, no pin, approximate", route({ discipline: "sport", approachLogistics: { ...LOG, trailheadPass: "Discover Pass" }, _dbArea: { ...crag, coordsApprox: true } })],
  ["Area: from the crag above", area("w1")], ["Area: read failed", area("w2")],
];
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390 * panels.length, height: 900 } });
await page.setContent(`<body style="margin:0;display:flex;background:${C.bg};color:${C.text};font-family:-apple-system,sans-serif">` + panels.map(([t, m]) => `<div class=p style="width:390px;height:900px;overflow:hidden;flex-shrink:0;border-right:2px solid #888"><b>${t}</b><div>${m}</div></div>`).join(""));
// Each route panel starts at its GETTING THERE heading.
await page.evaluate(() => { for (const el of document.querySelectorAll(".p")) { const t = [...el.querySelectorAll("*")].find((x) => !x.children.length && x.textContent.trim() === "GETTING THERE") || [...el.querySelectorAll("*")].find((x) => x.childNodes.length && [...x.childNodes].some((n) => n.nodeType === 3 && n.data.includes("GETTING THERE"))); if (t) el.scrollTop += t.getBoundingClientRect().top - 40; } });
await page.screenshot({ path: OUT });
await browser.close();
console.log("wrote " + OUT);
