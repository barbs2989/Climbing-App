#!/usr/bin/env node
// AREA PAGES, by taps, as a guest (owner note, 2026-12-25: "Audit and review area pages"). It opens a wall under a crag that
// holds the parking, a crag of walls, a peak and a region, on a phone and on the website, and fails the page's own reads to
// see what it says. Read-only. Needs a DB slot (~/dev/db-throttle).
//
//   VITE_DEMO_AUTOLOGIN=true npx vite build --outDir DIR && node scripts/oneoff/walk-area-pages.mjs DIR [shotDir] [one page's tag]
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { NPX, NPX_PRE } from "../lib/npx.mjs";

const [DIST, OUT, ONLY] = process.argv.slice(2);
if (!DIST) { console.error("usage: walk-area-pages.mjs <built dist> [shotDir]"); process.exit(1); }
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const PORT = 5700 + (process.pid % 90), base = `http://127.0.0.1:${PORT}/Climbing-App/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0;
const ok = (c, m, d) => { console.log(`${c ? "  ok  " : "FAIL  "}${m}${c || !d ? "" : " -- " + String(d).replace(/\s+/g, " ").slice(0, 400)}`); if (!c) fail++; };
const server = spawn(NPX, [...NPX_PRE, "vite", "preview", "--outDir", DIST, "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
let browser;

/** Opens an area by typing its name in its state's search. `block(url)` true fails that request. */
async function open(tag, state, name, { wide = false, block = null, check }) {
  if (ONLY && ONLY !== tag) return;
  const ctx = await browser.newContext({ viewport: wide ? { width: 1440, height: 1000 } : { width: 390, height: 844 }, serviceWorkers: "block" });
  const p = await ctx.newPage(), errs = [], seen = { searchFlash: false, rpc: [] };
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
  const st = { failing: false };
  await p.route(/\/rest\/v1\//, (r) => (st.failing && block && block(decodeURIComponent(r.request().url())) ? r.abort() : r.continue()));
  try {
    await p.goto(base, { waitUntil: "domcontentloaded", timeout: 90000 });
    // A VITE_DEMO_AUTOLOGIN=true build opens on Home with nobody signed in.
    await p.getByRole("button", { name: /^Climbs/ }).first().click();
    await p.getByText(state, { exact: true }).last().click();
    const box = p.getByPlaceholder(/Search peaks, crags and areas/).last();
    await box.waitFor(); await box.fill(name);
    st.failing = true;
    const hit = p.locator('[role="button"], button').filter({ hasText: new RegExp("^" + name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")) }).first();
    await hit.waitFor();
    p.on("request", (r) => { const m = /rpc\/(\w+)/.exec(r.url()); if (m) seen.rpc.push(m[1]); });
    await hit.click();
    // Sample the first seconds: a control that comes and goes is seen only while the page loads.
    let before = false;
    for (let i = 0; i < 40; i++) {
      const s = await p.evaluate((n) => { const t = document.title.startsWith(n); return { t, box: t && !!document.querySelector('input[placeholder^="Search peaks"]') }; }, name).catch(() => ({}));
      if (s.box) before = true;
      await sleep(150);
    }
    await sleep(4000);
    // A failed read is retried before the page says so.
    for (let i = 0; block && i < 60 && await p.getByText("Loading…").count(); i++) await sleep(500);
    seen.searchFlash = before && !(await p.evaluate(() => !!document.querySelector('input[placeholder^="Search peaks"]')));
    const text = await p.evaluate(() => document.body.innerText);
    const wideOverflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (OUT) {
      const h = await p.evaluate(() => { const el = document.getElementById("appscroll"); return el && el.scrollHeight > el.clientHeight ? el.scrollHeight : document.documentElement.scrollHeight; });
      await p.setViewportSize({ width: wide ? 1440 : 390, height: Math.min(6000, h + 200) }); await sleep(1500);
      await p.screenshot({ path: path.join(OUT, tag + ".png") });
    }
    console.log(`\n${tag}: ${state} > ${name}`);
    ok(!errs.length, "no page error", errs.join(" | "));
    ok(wideOverflow <= 0, "nothing runs off the side", wideOverflow);
    ok(!/undefined|\[object Object\]|NaN|\bnull\b/.test(text), "no undefined / [object Object] / NaN in the words", (text.match(/.{0,60}(undefined|\[object Object\]|NaN|\bnull\b).{0,40}/) || [])[0]);
    await check(text, p, seen);
  } catch (e) { console.log(`\n${tag}`); ok(false, "the walk reached the page", e.message); if (OUT) await p.screenshot({ path: path.join(OUT, tag + "-stuck.png") }).catch(() => {}); }
  await ctx.close();
}

try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await sleep(500); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  const leaf = (t, seen) => { ok(!seen.searchFlash, "no search box flashes up and leaves while a wall loads"); ok(!seen.rpc.includes("area_children_disc_counts"), "a wall does not ask for counts of areas under it", seen.rpc.join(",")); };
  await Promise.all([
    open("wall", "Wyoming", "The Steam Shovel Wall", { check: (t, p, seen) => { leaf(t, seen); ok(/Same parking as /.test(t) && /Parking for /.test(t), "Area facts and Getting there agree on the parking"); } }),
    open("crag", "Tennessee", "Stone Fort", { check: (t) => ok(/areas \(\d+\)|walls \(\d+\)/i.test(t), "a crag lists its walls") }),
  ]);
  await Promise.all([
    open("peak", "Washington", "Mount Stuart", { check: (t) => ok(/Nearby peaks/i.test(t) && /\d climbs? →/.test(t), "nearby peaks say what their number is") }),
    open("region", "Washington", "North Cascades", { check: (t) => ok(/\(\d+\)/.test(t), "a region lists its areas") }),
  ]);
  await Promise.all([
    open("wall-areas-failed", "Wyoming", "The Steam Shovel Wall", { block: (u) => /areas\?.*parent_id=eq/.test(u), check: (t) => ok(/\d+ climbs/i.test(t) && /Left → right|Easiest/.test(t), "the climbs that loaded are shown when the area list failed") }),
    open("web-wall", "Wyoming", "The Steam Shovel Wall", { wide: true, check: (t, p, seen) => leaf(t, seen) }),
  ]);
  await open("region-failed", "Washington", "North Cascades", { block: (u) => /areas\?.*parent_id=eq|routes\?/.test(u), check: async (t, p) => { ok(/Couldn't load this area/.test(t), "a failed region says so"); ok(await p.getByRole("button", { name: "Try again" }).count() > 0, "with a Try again"); } });
} finally { if (browser) await browser.close(); server.kill(); }
console.log(fail ? `\nwalk-area-pages: ${fail} FAILED` : "\nwalk-area-pages: ok");
process.exit(fail ? 1 : 0);
