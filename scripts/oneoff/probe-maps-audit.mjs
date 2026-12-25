// The maps audit's browser walk (2026-12-25): Near me close in, full screen, a map that fails to load and is retried,
// the Fire map and a route map. node scripts/oneoff/probe-maps-audit.mjs near|fail|route [out-dir]; BASE = a running app.
import { chromium } from "playwright-core";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-maps-audit.mjs");
const mode = process.argv[2] || "near", T = (process.argv[3] || ".") + "/";
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, geolocation: { latitude: 47.8207, longitude: -121.5551, accuracy: 15 }, permissions: ["geolocation"], serviceWorkers: "block" });
const p = await ctx.newPage(); let reads = 0;
p.on("pageerror", (e) => console.log("PAGEERR", e.message.slice(0, 200)));
p.on("request", (r) => { if (/rest\/v1\/areas\?.*lat=gte/.test(r.url()) && r.method() === "GET") reads++; });
await p.addInitScript(() => { let v; Object.defineProperty(window, "L", { configurable: true, get: () => v, set: (x) => { v = x; try { x.Map.addInitHook(function () { window.__m = this; }); } catch (e) { /* not Leaflet */ } } }); });
if (mode === "fail") await p.route("**/leaflet.min.js", (r) => r.abort());
await p.goto(process.env.BASE + (mode === "route" ? "?route=" + process.env.ROUTE : ""), { timeout: 90000, waitUntil: "domcontentloaded" });
const has = (re, wait) => p.waitForFunction((s) => [...document.querySelectorAll("button,a,[role=button],[role=tab]")].some((e) => new RegExp(s, "i").test((e.getAttribute("aria-label") || e.innerText || "").trim()) && e.getBoundingClientRect().width), re, { timeout: wait });
const tap = async (re, ms = 1200, wait = 30000) => { try { await has(re, wait); } catch { console.log("NOT FOUND", re); return; } await p.evaluate((s) => { const x = new RegExp(s, "i"); [...document.querySelectorAll("button,a,[role=button],[role=tab]")].find((e) => x.test((e.getAttribute("aria-label") || e.innerText || "").trim()) && e.getBoundingClientRect().width).click(); }, re); await p.waitForTimeout(ms); };
const st = async (l) => console.log(l, "reads", reads, JSON.stringify(await p.evaluate(() => ({ z: window.__m && window.__m._loaded && window.__m.getZoom(), rings: [...document.querySelectorAll(".leaflet-marker-pane [aria-label]")].map((e) => e.getAttribute("aria-label").replace(/, tap to zoom in/, "")).slice(0, 8), dot: !!document.querySelector(".leaflet-marker-pane [style*='z-index: 5']"), msg: document.body.innerText.match(/(Showing .*|No climbs in view.*|Loading (nearby|map).*|Couldn.t.*|Map couldn.*)/g) || [], full: !!document.querySelector('[role=dialog][aria-modal=true]') }))));
const mv = async (lat, lng, z, l) => { await p.evaluate(([a, o, c]) => window.__m.setView([a, o], c, { animate: false }), [lat, lng, z]); await p.waitForTimeout(150); await st(l + " (at once)"); await p.waitForTimeout(2500); await st(l); };
await tap("view as guest", 2500, 9000);
if (mode === "route") {
  await p.waitForTimeout(3000); await tap("^plan$", 3000);
  await p.waitForFunction(() => window.__m && window.__m._loaded, null, { timeout: 30000 }).catch(() => console.log("no map"));
  await p.evaluate(() => { window.__m.setZoom(window.__m.getZoom() + 2, { animate: false }); window.__m.getContainer().scrollIntoView({ block: "center" }); });
  await tap("^Me\\.", 2500); const g = () => p.evaluate(() => { const c = window.__m.getCenter(); return [window.__m.getZoom(), c.lat.toFixed(4), c.lng.toFixed(4)].join(" "); });
  console.log("inline", await g()); await p.screenshot({ path: T + "route-inline.png" });
  await tap("^Full screen", 2000); console.log("full", await g()); await st("full"); await p.screenshot({ path: T + "route-full.png" });
  await p.keyboard.press("Escape"); await p.waitForTimeout(1500); console.log("after Escape", await g()); await st("inline again");
} else {
  await tap("^climbs", 2000); await tap("^near me", 9000);
  if (mode === "fail") { await p.waitForTimeout(3000); await st("no map"); await p.screenshot({ path: T + "fail.png" }); await p.unroute("**/leaflet.min.js"); await tap("^Try again", 6000); await st("after Try again"); await p.screenshot({ path: T + "retry.png" }); }
  else {
    await st("near me"); await p.screenshot({ path: T + "near.png" });
    await mv(47.8185, -121.57, 16, "z16"); await mv(47.8185, -121.57, 17, "z17"); await mv(47.8145, -121.5745, 16, "z16 beside");
    await tap("^Full screen", 1200); await st("full"); await p.screenshot({ path: T + "near-full.png" }); await p.keyboard.press("Escape"); await p.waitForTimeout(700); await st("Escape");
  }
}
await b.close();
