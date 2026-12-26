// The phone's top bar off Home (owner 2026-12-25): Home keeps its five squares; every other screen is Back, a centred
// title and the Menu alone (44px), and the Menu leads with Notifications, Messages, Calendar and Objectives.
// No database: the build with no .env falls back to the seed catalog, entered as a guest.
//   node scripts/oneoff/probe-slim-top-bar.mjs
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-slim-top-bar.mjs");
const port = 5437, base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const DIR = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/shots"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const up = await fetch(base).then(r => r.ok).catch(() => false);
const server = up ? { kill() {} } : spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_USE_DB: "false", VITE_DEMO_AUTOLOGIN: "false" } });
let browser;
try {
  for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 1000)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" })).newPage();
  page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 300)); });
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 300000 });
  const tapText = async (re, scope = "body") => page.evaluate(([src, sc]) => { const r = new RegExp(src, "i"); const b = [...document.querySelectorAll(sc + " button," + sc + " [role=tab]")].find(e => r.test((e.getAttribute("aria-label") || e.innerText || "").trim())); if (!b) return false; b.click(); return true; }, [re, scope]);
  await page.waitForFunction(() => /guest/i.test(document.body.innerText) || document.querySelector('[role="banner"]'), null, { timeout: 120000 });
  await tapText("^(View|Explore|Continue) as (a )?guest"); await page.waitForTimeout(2500);
  const bar = () => page.evaluate(() => { const b = document.querySelector('[role="banner"]'); if (!b) return null; const w = innerWidth; return { h: Math.round(b.getBoundingClientRect().height), text: b.innerText.replace(/\n/g, " | "), buttons: [...b.querySelectorAll("button")].map(e => { const r = e.getBoundingClientRect(); return { name: e.getAttribute("aria-label") || e.title || e.innerText, x: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), mid: Math.round(r.left + r.width / 2 - w / 2) }; }) }; });
  let b = await bar(); log("HOME", JSON.stringify(b));
  want(b && ["Saved climbs", "Notifications", "Calendar", "Messages", "Menu"].every(n => b.buttons.some(x => x.name.startsWith(n))), "Home keeps all five");
  await page.screenshot({ path: DIR + "/1-home.png" });
  await tapText("^Climbs$", '[aria-label="Primary"]'); await page.waitForTimeout(2000);
  b = await bar(); log("CLIMBS", JSON.stringify(b));
  want(b && !b.buttons.some(x => /^(Saved climbs|Notifications|Calendar|Messages)/.test(x.name)), "Climbs: the four icons are gone");
  const m = b && b.buttons.find(x => x.name.startsWith("Menu")); want(m && m.w === 44 && m.h === 44, "Climbs: the Menu is 44px");
  await page.screenshot({ path: DIR + "/2-climbs.png" });
  log("CLIMBS TEXT", (await page.evaluate(() => document.querySelector('[role="main"]')?.innerText || document.body.innerText)).slice(0, 700).replace(/\n+/g, " | "));
  await tapText("^Menu"); await page.waitForTimeout(800);
  const menu = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"][aria-label="Menu"] button')].map(e => e.getAttribute("aria-label") || e.innerText.trim().split("\n")[0]));
  log("MENU", menu.join(" · ")); want(["Notifications", "Messages", "Calendar", "Objectives"].every(n => menu.some(x => x.startsWith(n))), "the Menu leads with the four");
  await page.screenshot({ path: DIR + "/3-menu.png" });
  for (const n of ["Calendar", "Messages", "Notifications", "Objectives"]) {
    // a fresh page each time: what each sign opens closes its own way
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 180000 });
    await page.waitForFunction(() => /guest/i.test(document.body.innerText) || document.querySelector('[role="banner"]'), null, { timeout: 120000 });
    await tapText("^(View|Explore|Continue) as (a )?guest"); await page.waitForSelector('[aria-label="Primary"]', { timeout: 60000 }); await page.waitForTimeout(1500);
    await tapText("^Climbs$", '[aria-label="Primary"]'); await page.waitForTimeout(1200);
    await tapText("^Menu"); await page.waitForSelector('[role="dialog"][aria-label="Menu"]', { timeout: 20000 });
    const hit = await page.evaluate(nm => { const e = [...document.querySelectorAll('[role="dialog"][aria-label="Menu"] button')].find(x => (x.getAttribute("aria-label") || x.innerText.trim()).startsWith(nm)); if (!e) return false; e.click(); return true; }, n);
    await page.waitForTimeout(1500);
    const where = await page.evaluate(() => { const d = [...document.querySelectorAll('[role="dialog"]')].pop(); return (d ? "dialog: " + (d.getAttribute("aria-label") || "") + " " + d.innerText : "page: " + (document.querySelector("#appscroll") || document.body).innerText).slice(0, 160).replace(/\n+/g, " | "); });
    log(n.toUpperCase(), "->", where); want(hit && new RegExp(n === "Objectives" ? "objective" : n, "i").test(where) && !/^dialog: Menu/.test(where), "Menu > " + n + " opens it and closes the Menu");
    await page.screenshot({ path: DIR + "/4-" + n + ".png" });
  }
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForFunction(() => /guest/i.test(document.body.innerText) || document.querySelector('[role="banner"]'), null, { timeout: 120000 });
  await tapText("^(View|Explore|Continue) as (a )?guest"); await page.waitForSelector('[aria-label="Primary"]', { timeout: 60000 }); await page.waitForTimeout(1500);
  // a route: the seed catalog's first climb, through the finder's list
  await tapText("^Climbs$", '[aria-label="Primary"]'); await page.waitForTimeout(1500);
  let opened = null;
  const pick = async () => page.evaluate(() => { const sel = [...document.querySelectorAll("#appscroll select")].find(e => e.offsetParent && e.options.length > 1 && !e.value); if (!sel) return null; const o = [...sel.options].find(x => x.value); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(sel, o.value); sel.dispatchEvent(new Event("change", { bubbles: true })); return o.textContent; });
  log("  picked", await pick()); await page.waitForTimeout(2000);
  await page.screenshot({ path: DIR + "/5a-area.png" }); log("AREA", JSON.stringify(await bar()));
  for (let i = 0; i < 6 && !(await page.evaluate(() => !!document.querySelector('[role="tablist"],[data-cm-route-tabs]'))); i++) {
    opened = await page.evaluate(() => { const all = [...document.querySelectorAll('#appscroll button, #appscroll [role="button"]')].filter(e => e.offsetParent && e.innerText.trim().length > 3 && e.innerText.length < 220); const b = all.find(e => /\b(5\.\d+[a-d]?|WI ?\d|V\d+|Class \d)\b/.test(e.innerText)) || all.find(e => /\d+ climbs?/.test(e.innerText)); if (!b) return null; b.click(); return b.innerText.split("\n")[0]; });
    if (!opened) opened = await pick();
    log("  tapped", opened, "| bar:", (await bar()).text); await page.waitForTimeout(2000);
  }
  await page.waitForTimeout(2500); b = await bar(); log("ROUTE (tapped " + opened + ")", JSON.stringify(b));
  const head = await page.evaluate(() => { const h = document.querySelector("[data-cm-route-head]"); if (!h) return null; const s = h.querySelector("span"), r = s.getBoundingClientRect(); const rng = document.createRange(); rng.selectNodeContents(s); const t = rng.getBoundingClientRect(); return { name: s.innerText, textMid: Math.round(t.left + t.width / 2 - innerWidth / 2), boxMid: Math.round(r.left + r.width / 2 - innerWidth / 2) }; });
  log("HEAD", JSON.stringify(head)); if (head) want(Math.abs(head.textMid) <= 2, "the name is centred on the screen (off by " + head.textMid + "px)");
  await page.screenshot({ path: DIR + "/5-route.png" });
  log(bad ? bad + " FAILED" : "all ok", "· shots in", DIR);
} finally { if (browser) await browser.close(); server.kill(); }
process.exit(bad ? 1 : 0);
