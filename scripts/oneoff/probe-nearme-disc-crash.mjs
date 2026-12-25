// Near me, a type-of-climbing chip, then a moved map (owner note, 2026-12-25: "Something went wrong when I clicked on
// near me, then clicked on mountaineering then moved the map ... It keeps happening when I choose different
// disciplines"). app_errors held it: 2026-12-01, an iPhone, NearMePanel read `nearby.length` under `disc &&` while the
// moved map's read was still out (`nearby` undefined; a cast had hidden that from the type check). #4786 removed the line.
// This walk is the regression test: it taps EVERY chip in view and moves the map each way a climber can (drag, animated
// pan, zoom out and in, a jump, a view with nothing in it), and fails on a crash card or any page error.
//
// NO DATABASE: every Supabase call is answered here, with 60,000 made-up areas over Washington that include what real
// rows include (a null name, null disciplines, a null path, zero climbs, apostrophes and &), each read 0.1-0.6 s late
// so a move always lands while the last read is still out.
//   npx vite build && npx vite preview --port 4871 &
//   BASE=http://localhost:4871/Climbing-App/ node scripts/oneoff/probe-nearme-disc-crash.mjs [out-dir]
import { chromium } from "playwright-core";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-nearme-disc-crash.mjs");
const T = (process.argv[2] || ".") + "/";
const D = ["trad","sport","toprope","scrambling","alpine","mountaineering","hiking","bouldering","ice","mixed","aid"];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ALL = []; for (let i = 0; i < 60000; i++) { const lat = 46 + rnd() * 3.5, lng = -123.5 + rnd() * 4.5; const n = 1 + Math.floor(rnd() * 3); const ds = []; for (let k = 0; k < n; k++) ds.push(D[Math.floor(rnd() * D.length)]); ALL.push({ id: "a" + i, name: i % 97 === 0 ? null : "Area " + i + (i % 5 ? "" : " O'Wall & Co"), lat, lng, route_count: i % 13 === 0 ? 0 : Math.floor(rnd() * rnd() * 900), dominant_discipline: ds[0], disciplines: i % 11 === 0 ? null : [...new Set(ds)], path: i % 17 === 0 ? null : "usa.washington.r" + (i % 9) + ".s" + (i % 40) + ".a" + i, area_type: i % 3 ? "crag" : "peak", parent_id: "s" + (i % 400) }); }
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, geolocation: { latitude: 47.82, longitude: -121.55, accuracy: 15 }, permissions: ["geolocation"], serviceWorkers: "block" });
const p = await ctx.newPage(); let bad = 0;
p.on("pageerror", (e) => { bad++; console.log("PAGEERR", (e.stack || e.message).slice(0, 1200)); });
p.on("console", (m) => { if (m.type() === "error" && /section error|TypeError|RangeError|Invalid/i.test(m.text())) console.log("CONSOLE", m.text().slice(0, 1500)); });
await ctx.route(/supabase\.co\//, async (r) => {
  const u = new URL(r.request().url()); const h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "content-range", "content-range": "0-0/0" };
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: h });
  if (/rest\/v1\/areas/.test(u.pathname) && u.search.includes("lat=gte")) {
    const g = (k, op) => { const m = u.search.match(new RegExp(k + "=" + op + "\\.([-\\d.]+)")); return m ? +m[1] : null; };
    const rows = ALL.filter(a => a.lat >= g("lat", "gte") && a.lat <= g("lat", "lte") && a.lng >= g("lng", "gte") && a.lng <= g("lng", "lte")).sort((x, y) => y.route_count - x.route_count).slice(0, 500);
    await new Promise(s => setTimeout(s, 100 + Math.random() * 500));
    return r.fulfill({ status: 200, headers: { ...h, "content-range": "0-" + rows.length + "/" + rows.length }, contentType: "application/json", body: r.request().method() === "HEAD" ? "" : JSON.stringify(rows) });
  }
  if (/rest\/v1\/areas/.test(u.pathname) && u.search.includes("id=in")) return r.fulfill({ status: 200, headers: h, contentType: "application/json", body: JSON.stringify([...Array(40)].map((_, i) => ({ id: "s" + i, name: "Sector " + i })).concat([...Array(9)].map((_, i) => ({ id: "r" + i, name: "Range " + i })))) });
  return r.fulfill({ status: 200, headers: h, contentType: "application/json", body: "[]" });
});
await p.addInitScript(() => { let v; Object.defineProperty(window, "L", { configurable: true, get: () => v, set: (x) => { v = x; try { x.Map.addInitHook(function () { window.__m = this; }); } catch (e) {} } }); });
await p.goto(process.env.BASE, { timeout: 90000, waitUntil: "domcontentloaded" });
const tap = async (re, ms = 1200, wait = 20000) => { try { await p.waitForFunction((s) => [...document.querySelectorAll("button,a,[role=button],[role=tab]")].some((e) => new RegExp(s, "i").test((e.getAttribute("aria-label") || e.innerText || "").trim()) && e.getBoundingClientRect().width), re, { timeout: wait }); } catch { console.log("NOT FOUND", re); return false; } await p.evaluate((s) => { const x = new RegExp(s, "i"); [...document.querySelectorAll("button,a,[role=button],[role=tab]")].find((e) => x.test((e.getAttribute("aria-label") || e.innerText || "").trim()) && e.getBoundingClientRect().width).click(); }, re); await p.waitForTimeout(ms); return true; };
const crashed = async (step) => { const t = await p.evaluate(() => document.body.innerText); if (/Something went wrong|hit a bug/i.test(t)) { bad++; console.log("CRASH SCREEN at:", step); await p.screenshot({ path: T + "nearme-crash.png" }); return true; } return false; };
const chips = () => p.evaluate(() => { const g = document.querySelector('[aria-label="Filter areas by type of climbing"]'); return g ? [...g.querySelectorAll("button")].map((e) => e.innerText.trim()) : []; });
await tap("view as guest", 2500, 9000); await tap("^climbs", 2000); await tap("^near me", 6000);
await p.waitForFunction(() => window.__m && window.__m._loaded, null, { timeout: 30000 }).catch(() => console.log("no map"));
await p.waitForTimeout(2500); await p.screenshot({ path: T + "nearme-open.png" });
console.log("chips", JSON.stringify(await chips()), "zoom", await p.evaluate(() => window.__m && window.__m.getZoom()));
const moves = [
  ["drag", async () => { const r = await p.evaluate(() => { const c = window.__m.getContainer(); c.scrollIntoView({ block: "center" }); const q = c.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }); await p.mouse.move(r[0], r[1]); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(r[0] - i * 14, r[1] + i * 6); await p.mouse.up(); }],
  ["pan", () => p.evaluate(() => window.__m.panBy([160, -90]))], ["zoom out", () => p.evaluate(() => window.__m.zoomOut(2))], ["zoom in", () => p.evaluate(() => window.__m.zoomIn(3))],
  ["jump", () => p.evaluate(() => { const c = window.__m.getCenter(); window.__m.setView([c.lat + 0.3, c.lng - 0.4], window.__m.getZoom(), { animate: false }); })],
  ["far out", () => p.evaluate(() => window.__m.setZoom(6))], ["empty sea", () => p.evaluate(() => window.__m.setView([30, -140], 9, { animate: false }))], ["back in", () => p.evaluate(() => window.__m.setView([47.6, -121.4], 12))],
];
let dead = await crashed("open"); const seen = new Set();
for (let round = 0; round < 14 && !dead; round++) {
  const now = (await chips()).filter((c) => c !== "All").map((c) => c.replace(/ · \d+$/, "")); const next = now.find((c) => !seen.has(c)); if (!next) break; seen.add(next);
  await tap("^" + next + " · ", 600, 4000); if ((dead = await crashed("tap " + next))) break;
  for (const [nm, mv] of moves) { try { await mv(); } catch (e) { console.log("MOVE THREW", next, nm, String(e).slice(0, 200)); } await p.waitForTimeout(nm === "drag" ? 200 : 1500); if ((dead = await crashed(next + " then " + nm))) break; }
  if (dead) break; await p.evaluate(() => window.__m.setView([47.82, -121.55], 10, { animate: false })); await p.waitForTimeout(1800); console.log("ok:", next, JSON.stringify(await chips()).slice(0, 120));
}
await b.close(); console.log(bad ? "FAILED: " + bad + " crash(es)" : "OK: " + seen.size + " chips, " + moves.length + " moves each, no crash card and no page error"); process.exit(bad || !seen.size ? 1 : 0);
