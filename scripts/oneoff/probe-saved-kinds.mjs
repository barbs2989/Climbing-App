#!/usr/bin/env node
import { NPX, NPX_PRE } from "../lib/npx.mjs";
// Walk for "Logbook › Saved: no All chip" (owner note 2026-12-24), as a guest with no database: Saved opens on Areas, the
// four chips sit on one row inside the screen at 390 and 320px, and each shows only its own section. Screenshots go to argv[2].
//   node scripts/oneoff/probe-saved-kinds.mjs <shot-dir>
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertQuietBox } from "../lib/quiet-box.mjs";

assertQuietBox("probe-saved-kinds.mjs");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.argv[2] || ".";
const port = 5300 + Math.floor(Math.random() * 400), base = `http://127.0.0.1:${port}/Climbing-App/`;
const server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, VITE_USE_DB: "false" } });
const fails = [], ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails.push(m); };
const KINDS = { Areas: /^saved areas/i, Peaks: /^saved peaks/i, Itineraries: /^my itineraries/i, Offline: /^saved offline/i };
let browser, page;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 1000)); }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  page.setDefaultTimeout(180000);
  // The setup sheet opens once per device and covers the page; this device has seen it.
  await page.addInitScript(() => { try { localStorage.setItem("climbmatch-onboard-prompted", "yes"); } catch { /* storage off */ } });
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 180000 });
  const logbook = page.locator('button:has-text("Logbook")').first(), guest = page.locator("button", { hasText: /guest/i }).first();
  await logbook.or(guest).first().waitFor({ timeout: 180000 });
  if (await guest.isVisible()) await guest.click();
  await logbook.click();
  await page.locator("button", { hasText: /^Saved$/ }).first().click();
  const chip = (k) => page.locator("button", { hasText: new RegExp("^" + k + "$") }).last();
  await chip("Areas").waitFor();
  ok((await chip("Areas").getAttribute("aria-current")) === "true", "opens on Areas");
  ok(!(await page.locator("button", { hasText: /^All$/ }).count()), "no All chip");
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 }); await page.waitForTimeout(500);
    const boxes = []; for (const k of Object.keys(KINDS)) boxes.push(await chip(k).boundingBox());
    ok(boxes.every((b) => b.y === boxes[0].y && b.x >= 0 && b.x + b.width <= width), width + ": four chips on one row, inside the screen " + JSON.stringify(boxes.map((b) => [Math.round(b.x), Math.round(b.width)])));
    for (const k of Object.keys(KINDS)) {
      await chip(k).click(); await page.waitForTimeout(700);
      const lines = (await page.locator("body").innerText()).split("\n").map((l) => l.trim());
      const seen = Object.keys(KINDS).filter((x) => lines.some((l) => KINDS[x].test(l)));
      ok(seen.join() === k, width + ": " + k + " shows only its own section (" + seen.join() + ")");
      await page.screenshot({ path: path.join(OUT, `saved-${k}-${width}.png`) });
    }
  }
  ok(!errs.length, "no page errors " + errs.join("; "));
} catch (e) {
  ok(false, String(e).slice(0, 600));
  if (page) await page.screenshot({ path: path.join(OUT, "saved-fail.png") }).catch(() => {});
} finally { if (browser) await browser.close(); server.kill(); }
process.exit(fails.length ? 1 : 0);
