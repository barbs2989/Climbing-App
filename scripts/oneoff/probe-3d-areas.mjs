// The 3D area map shows the areas on the ground it shows (owner note, 2026-12-25: "The 3d map doesn't always show all
// the areas"). Before, its pins were the areas in the FLAT map's box at the moment 3D was pressed: the tilted camera
// sees past that box, and a pan, turn or zoom out read nothing new. This walk opens Near me, presses 3D, and after
// each move asks: does every area on the near ground (the lower 55% of the screen) have a pin, and is any pin faded
// out, or out of place? The first runs of this walk found both: MapLibre drew most pins at 20% (it judged the ground
// covered them), and an inline `position: relative` on the pin had put every pin 24px below the one before it, so all
// but the first dozen sat off the bottom of the map.
//
// NO DATABASE: every Supabase call is answered here, with 60,000 made-up areas over Washington.
//   npx vite build && npx vite preview --port 4873 &
//   BASE=http://localhost:4873/Climbing-App/ node scripts/oneoff/probe-3d-areas.mjs [out-dir]
import { chromium } from "playwright-core";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-3d-areas.mjs");
const T = (process.argv[2] || ".") + "/";
const D = ["trad", "sport", "bouldering", "alpine", "ice"];
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ALL = []; for (let i = 0; i < 60000; i++) ALL.push({ id: "a" + i, name: "Area " + i, lat: 46 + rnd() * 3.5, lng: -123.5 + rnd() * 4.5, route_count: 1 + Math.floor(rnd() * rnd() * 400), dominant_discipline: D[i % 5], disciplines: [D[i % 5]], path: "wa.r" + (i % 50) + ".a" + i, area_type: i % 3 ? "crag" : "peak", parent_id: "r" + (i % 50) });
const inBox = (a, b) => a.lat >= b.minLat && a.lat <= b.maxLat && a.lng >= b.minLng && a.lng <= b.maxLng;
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, geolocation: { latitude: 47.82, longitude: -121.55, accuracy: 15 }, permissions: ["geolocation"], serviceWorkers: "block" });
const p = await ctx.newPage(); let bad = 0, reads = 0;
p.on("pageerror", (e) => { bad++; console.log("PAGEERR", (e.stack || e.message).slice(0, 800)); });
await ctx.route(/supabase\.co\//, async (r) => {
  const u = new URL(r.request().url()); const h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "content-range", "content-range": "0-0/0" };
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: h });
  if (/rest\/v1\/areas/.test(u.pathname) && u.search.includes("lat=gte")) {
    const g = (k, op) => { const m = u.search.match(new RegExp(k + "=" + op + "\\.([-\\d.]+)")); return m ? +m[1] : null; };
    const box = { minLat: g("lat", "gte"), maxLat: g("lat", "lte"), minLng: g("lng", "gte"), maxLng: g("lng", "lte") };
    const hit = ALL.filter(a => inBox(a, box)).sort((x, y) => y.route_count - x.route_count); reads++;
    const rows = hit.slice(0, 500);
    await new Promise(s => setTimeout(s, 100 + Math.random() * 400));
    return r.fulfill({ status: 200, headers: { ...h, "content-range": "0-" + rows.length + "/" + hit.length }, contentType: "application/json", body: r.request().method() === "HEAD" ? "" : JSON.stringify(rows) });
  }
  return r.fulfill({ status: 200, headers: h, contentType: "application/json", body: "[]" });
});
await p.addInitScript(() => {
  let v, g; Object.defineProperty(window, "L", { configurable: true, get: () => v, set: (x) => { v = x; try { x.Map.addInitHook(function () { window.__m = this; }); } catch (e) {} } });
  Object.defineProperty(window, "maplibregl", { configurable: true, get: () => g, set: (x) => { g = x; try { const M = x.Map; x.Map = class extends M { constructor(...a) { super(...a); window.__g = this; } }; } catch (e) {} } });
});
await p.goto(process.env.BASE, { timeout: 90000, waitUntil: "domcontentloaded" });
const tap = async (re, ms = 1200, wait = 20000) => { try { await p.waitForFunction((s) => [...document.querySelectorAll("button,a,[role=button],[role=tab]")].some((e) => new RegExp(s, "i").test((e.getAttribute("aria-label") || e.innerText || "").trim()) && e.getBoundingClientRect().width > 0), re, { timeout: wait }); } catch { console.log("NO BUTTON", re); return false; } await p.evaluate((s) => { const e = [...document.querySelectorAll("button,a,[role=button],[role=tab]")].find((e) => new RegExp(s, "i").test((e.getAttribute("aria-label") || e.innerText || "").trim()) && e.getBoundingClientRect().width > 0); e.click(); }, re); await p.waitForTimeout(ms); return true; };
await tap("view as guest", 2500, 9000); await tap("^climbs", 2000); await tap("^near me", 6000);
await p.waitForFunction(() => window.__m && window.__m._loaded, null, { timeout: 30000 }).catch(() => console.log("no flat map"));
await p.evaluate(() => window.__m.setView([47.82, -121.55], 12, { animate: false })); await p.waitForTimeout(2500);
const flat = await p.evaluate(() => { const q = window.__m.getBounds(); return { minLat: q.getSouth(), maxLat: q.getNorth(), minLng: q.getWest(), maxLng: q.getEast() }; });
await tap("^View in 3D$", 1000);
await p.waitForFunction(() => window.__g && document.querySelectorAll(".maplibregl-marker").length > 0, null, { timeout: 90000 }).catch(() => { bad++; console.log("no 3D map"); });
// Software 3D in a headless browser never finishes its tiles, so this waits on what the climber sees: the map at rest and no "Loading" line.
const settle = async () => { await p.waitForTimeout(800); await p.waitForFunction(() => !window.__g.isMoving(), null, { timeout: 60000 }).catch(() => console.log("(still moving)")); await p.waitForTimeout(1500); await p.waitForFunction(() => { const n = document.querySelector('[role="dialog"][aria-label^="3D"] [role="status"]'); return !n || !/Loading/.test(n.innerText); }, null, { timeout: 60000 }).catch(() => console.log("(still says Loading)")); await p.waitForTimeout(1500); };
const look = async (step) => {
  await settle();
  const s = await p.evaluate(() => {
    const m = window.__g, c = m.getContainer(), W = c.clientWidth, H = c.clientHeight, near = { minLat: 90, maxLat: -90, minLng: 180, maxLng: -180 };
    [[0, H], [W / 2, H], [W, H], [0, H * 0.45], [W / 2, H * 0.45], [W, H * 0.45]].forEach((pt) => { const l = m.unproject(pt); near.minLat = Math.min(near.minLat, l.lat); near.maxLat = Math.max(near.maxLat, l.lat); near.minLng = Math.min(near.minLng, l.lng); near.maxLng = Math.max(near.maxLng, l.lng); });
    const pins = [...document.querySelectorAll(".maplibregl-marker")].map((e) => (e.getAttribute("aria-label") || "").split(",")[0]);
    const faded = [...document.querySelectorAll(".maplibregl-marker")].filter((e) => +getComputedStyle(e).opacity < 0.9).length;
    const cr = c.getBoundingClientRect();
    const lowHalf = [...document.querySelectorAll(".maplibregl-marker")].filter((e) => { const q = e.getBoundingClientRect(), x = q.left + 12, y = q.top + 12; return x >= cr.left && x <= cr.right && y >= cr.top + cr.height * 0.45 && y <= cr.bottom; }).length;
    // A pin is where MapLibre's transform puts it only while it is absolutely positioned: one in the page's flow sits lower by its place in the list.
    const stacked = [...document.querySelectorAll(".maplibregl-marker")].filter((e) => { const m2 = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(e.style.transform), q = e.getBoundingClientRect(); return m2 && (Math.abs(q.top + 12 - cr.top - +m2[2]) > 3 || Math.abs(q.left + 12 - cr.left - +m2[1]) > 3); }).length;
    const named = [...document.querySelectorAll(".maplibregl-marker span")].filter((e) => e.style.display !== "none").length;
    const dlg = document.querySelector('[role="dialog"][aria-label^="3D"]'), note = dlg && dlg.querySelector('[role="status"]');
    return { near, pins, named, faded, lowHalf, stacked, zoom: +m.getZoom().toFixed(1), note: note ? note.innerText : "" };
  });
  const have = new Set(s.pins), want = ALL.filter(a => inBox(a, s.near)), old = want.filter(a => inBox(a, flat));
  const missing = want.length <= 500 ? want.filter(a => !have.has(a.name)).length : null;
  const line = step + ": zoom " + s.zoom + ", " + s.pins.length + " pins (" + s.named + " named, " + s.faded + " faded out, " + s.lowHalf + " drawn in the lower 55% of the screen); near ground holds " + want.length + " areas, " + (missing == null ? "over the read's cap" : missing + " without a pin") + "; the old way (flat box only) would have pinned " + old.length + " of them" + (s.note ? "; note: " + s.note : "");
  console.log(line);
  if (s.stacked) { bad++; console.log("  PINS OUT OF PLACE at " + step + ": " + s.stacked + " are not where the map put them"); }
  if (s.faded) { bad++; console.log("  FADED PINS at " + step); }
  if (missing) { bad++; console.log("  MISSING PINS at " + step); }
  if (missing == null && !/busiest/.test(s.note)) { bad++; console.log("  CAPPED BUT NOT SAID at " + step); }
  if (process.env.SHOTS === step) await p.screenshot({ path: T + "3d-" + step.replace(/\W+/g, "-") + ".png", timeout: 120000 }).catch(() => console.log("  (no screenshot: the software 3D picture was too slow)"));
};
if (!bad) {
  await look("open");
  await p.evaluate(() => window.__g.panBy([0, -500], { duration: 300 })); await look("pan north");
  await p.evaluate(() => window.__g.jumpTo({ center: [-120.6, 47.4] })); await look("jump 50 miles");
  await p.evaluate(() => window.__g.rotateTo(140, { duration: 300 })); await look("turn");
  await p.evaluate(() => window.__g.zoomTo(10.5, { duration: 300 })); await look("zoom out");
  await p.evaluate(() => window.__g.zoomTo(8, { duration: 300 })); await look("zoom far out");
  await p.evaluate(() => window.__g.jumpTo({ center: [-122.2, 48.6], zoom: 13, pitch: 75 })); await look("zoom in elsewhere steep");
}
console.log("box reads answered: " + reads);
await b.close(); console.log(bad ? "FAILED: " + bad : "OK: every area on the near ground had a pin after every move"); process.exit(bad ? 1 : 0);
