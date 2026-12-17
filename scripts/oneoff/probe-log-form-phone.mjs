// The log form on a PHONE, as a guest: does each step fit a 390px screen, is every control a
// finger can reach, and does each door open the step it should?
//
// WHY THIS EXISTS. The browser guards open the log form through ?z=logModal, whose payload is the
// first example climb; the examples were removed in #4089, so every one of them SKIPS the form
// ("nothing to open it about"). The form was rebuilt on 2026-12-09 (the tick saves first, then a
// How was it? card over closed sections) and checked by hand at desktop width only. This opens
// real catalog climbs by their links at 390x844 and measures:
//   - nothing in the form is wider than the screen (no sideways scroll inside the sheet);
//   - every button and field in it is at least 44px tall, or sits in a row that is (stars, chips);
//   - the first screen holds the tick and nothing else; Log it lands on the second step;
//   - the card asks the questions agreed for that discipline, and none of them twice;
//   - the Conditions tab's Report conditions opens the form with NO tick screen.
// It signs nobody in and writes nothing to the account: a guest's log lives in this tab.
//
//   node scripts/oneoff/probe-log-form-phone.mjs [--shots DIR] [--offline]
//
// --offline answers every database request itself: the three climbs below as canned rows, everything else
// as empty. The FORM is what is measured, and it reads nothing but the route it was opened on, so the
// verdicts hold; what offline cannot show is the Conditions tab with real reports on it. It exists because
// the production database was unreachable for hours on 2026-12-09/10 and this check does not need it.
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

assertQuietBox("probe-log-form-phone.mjs");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const shotsAt = process.argv.indexOf("--shots");
const SHOTS = shotsAt > 0 ? process.argv[shotsAt + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const OFFLINE = process.argv.includes("--offline");
const AREA = (name, type) => ({ path: "world.us.wa.test", name, area_type: type, region: null, lat: 48.7, lng: -121.8, parent: null });
const CANNED = {
  wa_mount_baker_coleman_deming: { id: "wa_mount_baker_coleman_deming", name: "Coleman–Deming Glacier", discipline: "mountaineering", grade: "Class 2", area_id: "a1", areas: AREA("Mount Baker", "peak") },
  wa_just_enough: { id: "wa_just_enough", name: "Just Enough", discipline: "sport", grade: "5.8", pitches: 1, area_id: "a2", areas: AREA("Megadike", "crag") },
  co_mt_belford_mt_belford_falls: { id: "co_mt_belford_mt_belford_falls", name: "Mt. Belford Falls", discipline: "ice", grade: "WI2-3", pitches: 4, area_id: "a3", areas: AREA("Mt. Belford", "crag") },
};

// One climb per card: alpine-shaped, crag, ice.
const CLIMBS = [
  { id: "wa_mount_baker_coleman_deming", tick: "Summit", card: ["SNOW ON ROUTE", "ROAD TO THE TRAILHEAD", "CAR-TO-CAR TIME", "CROWDS"] },
  { id: "wa_just_enough", tick: "Redpoint", card: ["SEEPAGE / WET STREAKS", "CROWDS", "FEEL?"] },
  { id: "co_mt_belford_mt_belford_falls", tick: "Lead", card: ["FORMATION", "ROAD TO THE TRAILHEAD", "CAR-TO-CAR TIME"] },
];

let bad = 0, asserted = 0;
const must = (c, m) => { asserted++; console.log(`  ${c ? "ok   " : "FAIL "} ${m}`); if (!c) bad++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitForServer(url, tries = 90) { for (let i = 0; i < tries; i++) { try { const r = await fetch(url); if (r.ok) return true; } catch { /* not up yet */ } await sleep(1000); } return false; }
function claimPort(start, span = 40) {
  return new Promise((resolve, reject) => {
    let p = start;
    const tryOne = () => { if (p >= start + span) return reject(new Error("no free port")); const s = net.createServer(); s.once("error", () => { p++; tryOne(); }); s.once("listening", () => s.close(() => resolve(p))); s.listen(p, "127.0.0.1"); };
    tryOne();
  });
}

const DLG = '[role="dialog"][aria-label="Log a climb"]';
let server = null, browser = null;
try {
  const port = await claimPort(5330);
  const base = `http://127.0.0.1:${port}/Climbing-App/`;
  server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: "ignore", /* a GUEST walk: the build must let a visitor in without signing in (View as guest), as the deployed one does */env: { ...process.env, VITE_DEMO_AUTOLOGIN: "true" } });
  if (!(await waitForServer(base))) { console.error("dev server never came up"); process.exit(1); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  page.setDefaultNavigationTimeout(120000); page.setDefaultTimeout(60000);
  const pageErrors = []; page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));
  if (OFFLINE) {
    console.log("  OFFLINE: database requests are answered here, not by the project.");
    await page.route(/\/(rest|auth|storage|functions|realtime)\/v1\//, (route) => {
      const req = route.request(), url = req.url();
      if (!/\/rest\/v1\//.test(url)) return route.abort();
      const wantsOne = /vnd\.pgrst\.object/.test(req.headers().accept || "");
      const one = (row) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(wantsOne ? row : [row]) });
      const none = () => wantsOne ? route.fulfill({ status: 406, contentType: "application/json", body: JSON.stringify({ code: "PGRST116", details: "0 rows", hint: null, message: "JSON object requested, multiple (or no) rows returned" }) }) : route.fulfill({ status: 200, contentType: "application/json", headers: { "content-range": "*/0" }, body: "[]" });
      if (req.method() !== "GET" && req.method() !== "HEAD") return /\/rpc\//.test(url) ? route.fulfill({ status: 200, contentType: "application/json", body: "[]" }) : none();
      const m = url.match(/\/rest\/v1\/routes\?.*\bid=eq\.([a-z0-9_]+)/);
      if (m && CANNED[m[1]]) return one(CANNED[m[1]]);
      return none();
    });
  }

  const tap = (label, scope) => page.evaluate(({ label, scope }) => {
    const root = scope ? document.querySelector(scope) : document; if (!root) return false;
    const bs = [...root.querySelectorAll("button")];
    const b = bs.find((e) => (e.getAttribute("aria-label") || e.textContent || "").trim() === label) || bs.find((e) => (e.textContent || "").trim().startsWith(label));
    if (!b) return false; b.scrollIntoView({ block: "center" }); b.click(); return true;
  }, { label, scope });
  const text = () => page.evaluate((q) => { const d = document.querySelector(q); return d ? d.innerText : ""; }, DLG);
  // What a finger and a 390px screen care about, measured on what is drawn.
  const measure = () => page.evaluate((q) => {
    const d = document.querySelector(q); if (!d) return null;
    const vw = document.documentElement.clientWidth;
    const wide = [], small = [];
    for (const el of d.querySelectorAll("*")) { const r = el.getBoundingClientRect(); if (r.width && (r.right > vw + 1 || r.left < -1)) wide.push((el.tagName + " " + (el.textContent || "").trim().slice(0, 30)) + " [" + Math.round(r.left) + ".." + Math.round(r.right) + "]"); }
    for (const el of d.querySelectorAll("button, input, textarea, select, [role=button]")) {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      if (r.height < 43.5) small.push(((el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 34)) + " h=" + Math.round(r.height));
    }
    const pane = [...d.querySelectorAll("div")].find((x) => getComputedStyle(x).overflowY === "auto" && x.scrollHeight > x.clientHeight + 2);
    return { vw, wide: wide.slice(0, 6), wideN: wide.length, small, sidewaysScroll: pane ? pane.scrollWidth - pane.clientWidth : 0 };
  }, DLG);
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + ".png") }); };
  const openRoute = async (id) => { await page.goto(base + "?route=" + id, { waitUntil: "domcontentloaded" }); /* a sign-in screen first, on a build that shows one: go in as a guest */ await page.evaluate(() => { const g = [...document.querySelectorAll("button")].find((x) => /view as guest/i.test(x.textContent || "")); if (g) g.click(); }).catch(() => {}); await page.waitForSelector('button[aria-label="Log this climb"]', { timeout: 90000 }).catch(() => {}); await sleep(1500); };

  for (const c of CLIMBS) {
    console.log(`\n${c.id}`);
    await openRoute(c.id);
    must(await tap("Log this climb"), "the Log button opens the form");
    await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
    await sleep(700);
    const t1 = await text();
    must(/Log it/.test(t1) && /CLIMBED WITH/.test(t1), "first screen: tick, date, rating, climbed with");
    must(!/How was it\?|Getting there|Report conditions only/.test(t1), "first screen: no card, no sections, no conditions-only link");
    const m1 = await measure();
    must(m1 && m1.wideN === 0 && m1.sidewaysScroll <= 1, `first screen fits ${m1 ? m1.vw : "?"}px (${m1 ? m1.wideN : "?"} element(s) off the edge${m1 && m1.wide.length ? ": " + m1.wide.join("; ") : ""})`);
    console.log(`       controls under 44px on the first screen: ${m1 && m1.small.length ? m1.small.join(" | ") : "none"}`);
    await shot(c.id + "-1-tick");

    must(await tap(c.tick, DLG), `picked ${c.tick}`);
    await sleep(250);
    must(await tap("✓ Log it", DLG), "pressed Log it");
    await sleep(900);
    const t2 = await text();
    must(new RegExp("Logged: " + c.tick).test(t2), `second step says "Logged: ${c.tick}"`);
    for (const q of c.card) must(t2.includes(q), `the card asks ${q}`);
    // nothing the card asks is asked again once every section is open
    const m2 = await measure();
    must(m2 && m2.wideN === 0 && m2.sidewaysScroll <= 1, `second step fits ${m2 ? m2.vw : "?"}px (${m2 ? m2.wideN : "?"} off the edge${m2 && m2.wide.length ? ": " + m2.wide.join("; ") : ""})`);
    console.log(`       controls under 44px on the second step: ${m2 && m2.small.length ? m2.small.join(" | ") : "none"}`);
    await shot(c.id + "-2-logged");
    const rows = await page.evaluate((q) => [...document.querySelectorAll(q + " section h3 button[aria-expanded]")].map((b) => ({ name: (b.textContent || "").trim().slice(0, 24), h: Math.round(b.getBoundingClientRect().height), open: b.getAttribute("aria-expanded") })), DLG);
    must(rows.length >= 6 && rows.every((r) => r.h >= 44 && r.open === "false"), `${rows.length} closed section rows, each 44px or taller`);
    // open each section in turn; count how often each card question's heading is on screen in total
    const seen = {};
    for (const r of rows) {
      await page.evaluate(({ q, name }) => { const b = [...document.querySelectorAll(q + " section h3 button[aria-expanded]")].find((x) => (x.textContent || "").trim().startsWith(name)); if (b) b.click(); }, { q: DLG, name: r.name });
      await sleep(250);
      const t = await text();
      for (const qn of c.card) { const n = t.split(qn).length - 1; seen[qn] = Math.max(seen[qn] || 0, n); }
      const m = await measure();
      if (m && (m.wideN || m.sidewaysScroll > 1)) must(false, `section "${r.name}" runs off the ${m.vw}px screen: ${m.wide.join("; ")}`);
    }
    must(c.card.every((qn) => seen[qn] === 1), `no card question is asked twice with any section open (${c.card.map((qn) => qn + "×" + seen[qn]).join(", ")})`);
    await shot(c.id + "-3-section-open");
    must(await tap("Done", DLG), "pressed Done");
    await sleep(700);
    must(!(await page.$(DLG)), "the form closed");
  }

  // ---- the Conditions tab's own door ----
  console.log("\nReport conditions (the Conditions tab's door)");
  await openRoute("wa_just_enough");
  const onTab = await page.evaluate(() => { const bar = document.querySelector("[data-cm-route-tabs]"); if (!bar) return false; const b = [...bar.querySelectorAll("button")].find((x) => (x.textContent || "").trim() === "Conditions"); if (!b) return false; b.click(); return true; });
  must(onTab, "opened the route's Conditions tab");
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => (b.textContent || "").trim() === "Report conditions"), null, { timeout: 60000 }).catch(() => {});
  const btn = await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim() === "Report conditions"); if (!b) return null; b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(); const card = b.parentElement.getBoundingClientRect(); return { h: Math.round(r.height), right: Math.round(card.right), vw: document.documentElement.clientWidth }; });
  must(!!btn, "the Report conditions button is on the Conditions tab");
  if (btn) must(btn.h >= 44 && btn.right <= btn.vw + 1, `it is ${btn.h}px tall and its card ends at ${btn.right}px of ${btn.vw}px`);
  await shot("conditions-tab-button");
  if (btn) {
    await tap("Report conditions");
    await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
    await sleep(700);
    const t = await text();
    must(/^Report conditions/.test(t.trim()), "the form opens titled Report conditions");
    must(/How was it\?/.test(t) && !/STYLE \/ TICK|RATING|CLIMBED WITH/.test(t), "no tick screen: the card and sections, no style, rating or partners");
    await shot("conditions-form");
    // nothing typed: closing asks nothing and files nothing
    await tap("Close", DLG); await sleep(500);
    must(!(await page.$(DLG)), "closing an empty report just closes");
  }

  must(pageErrors.length === 0, `no uncaught page errors${pageErrors.length ? " — " + pageErrors[0] : ""}`);
  console.log(`\n  assertions: ${asserted}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
if (bad) { console.error(`\n${bad} failure(s).`); process.exit(1); }
console.log("\n  The log form fits a phone, and each door opens the step it should.");
