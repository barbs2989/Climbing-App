#!/usr/bin/env node
// Walk the ROUTE MAP of several routes in every discipline, in a real Chrome against a running dev server,
// and check what it draws (owner, 2026-12-16: "for all types the parking lot, trailhead, crag location or
// summit"; "check multiple routes per discipline", "check all aspects"). The routes in
// map-anchor-probe-routes.json were picked from the nightly snapshot, one per CASE of lib/mapAnchor.js:
// added (the area point drawn), empty+start (no pins: area point + parking/trailhead), on-a-pin and too-far
// (left off), own-pin (the route's own summit/crag pin). Per route: the added pin is there exactly once
// and in the first view, or absent where it must be; a parking/trailhead pin where one is stored; the
// legend lists every drawn icon type and nothing else; no page error.
//
//   npm run dev   then   node scripts/oneoff/probe-map-anchor-pins.mjs [http://localhost:5173/Climbing-App/]
// Browser results on an oversubscribed box: a MISS may be load, re-run it before believing it.
import { chromium } from "playwright-core";
import fs from "fs";
import { assertQuietBox } from "../lib/quiet-box.mjs";

assertQuietBox("probe-map-anchor-pins.mjs");
const BASE = process.argv[2] || "http://localhost:5173/Climbing-App/";
const routes = JSON.parse(fs.readFileSync(new URL("./map-anchor-probe-routes.json", import.meta.url), "utf8"));
// Pins are drawn SVG icons tagged data-wp-icon="<Type>" (#4460), so a pin and a legend chip are read by that type.
const G = { Trailhead: "Trailhead", Summit: "Summit", Topout: "Topout", Crag: "Crag", Base: "Base" };
const out = [];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
for (const r of routes) {
  const page = await ctx.newPage(); const errs = [];
  page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 160)));
  const res = { d: r.d, id: r.id, state: r.state, case: r.case, fails: [], notes: [] };
  try {
    await page.goto(BASE + "?route=" + encodeURIComponent(r.id), { timeout: 180000 });
    await page.waitForFunction(() => document.querySelector("[data-cm-route-tabs]"), null, { timeout: 240000 });
    await page.evaluate(() => [...document.querySelectorAll("[data-cm-route-tabs] button")].find((b) => b.innerText.trim() === "Plan").click());
    await page.waitForSelector(".leaflet-container .leaflet-marker-icon", { timeout: 120000 });
    await page.waitForTimeout(4000);
    const m = await page.evaluate(() => {
      const c = document.querySelector(".leaflet-container"); c.scrollIntoView({ block: "center" });
      const cr = c.getBoundingClientRect();
      const pins = [...c.querySelectorAll(".leaflet-marker-icon")].map((el) => { const r = el.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
        return { g: (el.querySelector("[data-wp-icon]") || { getAttribute: () => "" }).getAttribute("data-wp-icon"), hollow: /dashed/.test(el.innerHTML), inView: cx >= cr.x && cx <= cr.right && cy >= cr.y && cy <= cr.bottom }; });
      const legend = [...c.parentElement.parentElement.querySelectorAll("[data-wp-icon]")].filter((el) => !el.closest(".leaflet-container")).map((el) => el.getAttribute("data-wp-icon") + " " + (el.parentElement.innerText || "").trim());
      return { pins, legend };
    });
    // the page re-centres when scrolled; re-measure in-view after the scroll settles
    await page.waitForTimeout(800);
    const pins2 = await page.evaluate(() => { const c = document.querySelector(".leaflet-container"); const cr = c.getBoundingClientRect(); return [...c.querySelectorAll(".leaflet-marker-icon")].map((el) => { const r = el.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2; return { g: (el.querySelector("[data-wp-icon]") || { getAttribute: () => "" }).getAttribute("data-wp-icon"), hollow: /dashed/.test(el.innerHTML), inView: cx >= cr.x && cx <= cr.right && cy >= cr.y && cy <= cr.bottom }; }); });
    res.pins = pins2.map((p) => p.g + (p.hollow ? "(hollow)" : "") + (p.inView ? "" : "[OUT]"));
    res.legend = m.legend;
    const ag = G[r.anchorType];
    const hollowAnchor = pins2.filter((p) => p.hollow && (p.g === ag));
    const added = /^added|^empty/.test(r.case);
    if (added && hollowAnchor.length !== 1) res.fails.push(`expected ONE added ${r.anchorType} pin, saw ${hollowAnchor.length}`);
    if (added && hollowAnchor[0] && !hollowAnchor[0].inView) res.fails.push(`added ${r.anchorType} pin is outside the first view`);
    if (!added && hollowAnchor.length) res.fails.push(`a ${r.anchorType} pin was added in case ${r.case}, which must add none`);
    if (r.case === "own-pin" && r.anchorType === "Crag" && pins2.some((p) => p.g === "Crag" && p.hollow)) res.fails.push("Crag glyph added beside the route's own summit");
    if (r.startDrawn && !pins2.some((p) => p.g === "Trailhead")) res.fails.push("expected a parking/trailhead pin, none drawn");
    if (r.startDrawn && pins2.some((p) => p.g === "Trailhead") && !pins2.some((p) => p.g === "Trailhead" && p.inView)) res.fails.push("parking/trailhead pin outside the first view");
    const legendG = new Set(m.legend.map((l) => l.split(" ")[0]));
    const drawnG = new Set(pins2.map((p) => p.g).filter(Boolean));
    for (const g of legendG) if (!drawnG.has(g)) res.fails.push(`legend lists ${g} but no such pin is drawn`);
    for (const g of drawnG) if (!legendG.has(g)) res.fails.push(`${g} drawn but not in the legend`);
    if (errs.length) res.fails.push("page errors: " + errs.join(" / "));
  } catch (e) { res.fails.push("could not load/measure: " + String(e.message).split("\n")[0]); }
  out.push(res); await page.close();
  console.log(`${res.fails.length ? "FAIL" : "ok  "} ${res.d.padEnd(14)} ${res.case.padEnd(12)} ${res.id}  pins=[${(res.pins || []).join(" ")}] legend=[${(res.legend || []).join(", ")}]${res.fails.length ? "\n      " + res.fails.join("\n      ") : ""}${res.notes.length ? "\n      note: " + res.notes.join("; ") : ""}`);
}
await browser.close();

console.log(`\n${out.filter((x) => !x.fails.length).length}/${out.length} routes passed`);
