#!/usr/bin/env node
import { NPX, NPX_PRE } from "../lib/npx.mjs";
// Walk for "Saved areas and peaks: find by place, and name the state" (owner note 2026-12-24). A FRESH fixture account at 390px:
//  - + Add an area: a search hit ends with its state; the dropdowns go country › state › region › on down and save the pick;
//  - + Add a peak: a state with no peaks says so; Washington's dropdowns offer only ways to a peak and end on one;
//  - every saved row names its state or province; no horizontal overflow; no page errors.
// The fixture is deleted at the end. Screenshots go to argv[2].
//   node scripts/oneoff/probe-saved-place-browse.mjs <shot-dir>
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createFixture, sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { SUPABASE_URL, anonKey } from "../lib/supabase-env.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";

assertQuietBox("probe-saved-place-browse.mjs");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.argv[2] || ".";
const port = 5300 + Math.floor(Math.random() * 400), base = `http://127.0.0.1:${port}/Climbing-App/`;
const server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const fails = [], ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails.push(m); };
let fixture, browser, page;
const shot = (n) => page.screenshot({ path: path.join(OUT, n + ".png") });
const SEL = (l) => page.locator(`select[aria-label="${l}"]`);
const options = async (l) => { for (let i = 0; i < 40; i++) { const o = (await l.locator("option:not([disabled])").allInnerTexts()).slice(1); if (o.length) return o; await page.waitForTimeout(500); } return []; };
// Pick `want` (or the first option) at each level below the state until no deeper select appears. Returns the names picked.
async function drill(want) {
  const picked = [];
  for (let d = 0; d < 9; d++) {
    const s = d ? page.locator('select[aria-label^="Filter by area inside "]').nth(d - 1) : SEL("Filter by area");
    if (d) { try { await s.locator("option:nth-child(2)").waitFor({ state: "attached", timeout: 8000 }); } catch { break; } }
    const o = await options(s); if (!o.length) break;
    const pick = o.find((x) => want.test(x)) || o[0];
    await s.selectOption({ label: pick }); picked.push(pick); await page.waitForTimeout(400);
  }
  return picked;
}

try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 1000)); }
  fixture = await createFixture(() => {});
  const pr = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${fixture.session.user.id}`, { method: "PATCH", headers: { apikey: anonKey(), Authorization: `Bearer ${fixture.session.access_token}`, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ username: "walk" + Date.now().toString(36) }) });
  ok(pr.ok, "the fixture finished setup (HTTP " + pr.status + ")");
  browser = await chromium.launch({ channel: "chrome", headless: true });
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(({ key, value }) => { try { localStorage.setItem(key, value); } catch { /* storage off */ } }, { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(fixture.session)) });
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.locator('button:has-text("Logbook")').first().click({ timeout: 60000 });
  await page.locator("button", { hasText: /^Saved$/ }).first().click({ timeout: 30000 });

  await page.locator("button", { hasText: "+ Add an area" }).click({ timeout: 30000 });
  await SEL("Filter by state").waitFor({ timeout: 20000 });
  const box = page.locator('input[aria-label="Search for an area to save"]');
  await box.fill("Smith Rock");
  await page.locator('button[aria-label^="Save "]').first().waitFor({ timeout: 30000 });
  const hit = await page.locator('button[aria-label^="Save "]').first().innerText();
  ok(/Oregon/.test(hit), "a search hit names its state: " + hit.replace(/\n/g, " / "));
  ok(await SEL("Filter by state").count() === 0, "the dropdowns step aside while a name is typed");
  await page.locator('button[aria-label^="Save "]').first().click();
  await box.fill("");
  await options(SEL("Filter by state")); await SEL("Filter by state").selectOption("washington");
  ok(await page.locator("button", { hasText: /^\+ Save Washington$/ }).count() === 1, "a state alone can be saved");
  const a = await drill(/Leavenworth|Central|Icicle/);
  ok(a.length >= 2, "areas drill down: " + a.join(" › "));
  const last = a[a.length - 1];
  await shot("1-area-browse");
  await page.locator("button", { hasText: "+ Save " + last }).click();
  await page.locator("button", { hasText: "✓ " + last + " is saved" }).waitFor({ timeout: 10000 });
  await page.locator("button", { hasText: /^Done$/ }).click();

  await page.locator("button", { hasText: "+ Add a peak" }).click();
  await options(SEL("Filter by state")); await SEL("Filter by state").selectOption("kentucky");
  await page.getByText("No peaks are listed in Kentucky yet.").waitFor({ timeout: 20000 });
  ok(true, "a state with no peaks says so");
  await SEL("Filter by state").selectOption("washington");
  await page.getByText("Now pick an area, and keep going down to the peak.").waitFor({ timeout: 20000 });
  const top = await options(SEL("Filter by area"));
  ok(top.length === 7, "Washington offers only the regions with a peak in them (" + top.length + " of 10)");
  const p = await drill(/North|Mount|Cascade/);
  const peak = p[p.length - 1];
  await shot("2-peak-browse");
  ok(await page.locator("button", { hasText: "+ Save " + peak }).count() === 1, "peaks drill down to a peak: " + p.join(" › "));
  await page.locator("button", { hasText: "+ Save " + peak }).click();
  await page.locator("button", { hasText: "✓ " + peak + " is saved" }).waitFor({ timeout: 10000 });
  await page.locator("button", { hasText: /^Done$/ }).click();
  await page.waitForTimeout(5000);
  const body = await page.locator("body").innerText();
  const subs = body.split("\n").filter((l) => / · in /.test(l));
  ok(subs.length === 3 && subs.every((l) => /(Washington|Oregon)$/.test(l)), "all three saved rows end with the state: " + subs.join(" | "));
  await page.getByText("Saved areas", { exact: true }).first().scrollIntoViewIfNeeded(); await shot("3-saved-rows");
  ok(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), "no horizontal overflow at 390px");
  ok(!errs.length, "no page errors" + (errs.length ? ": " + errs.join(" | ") : ""));
} catch (e) {
  ok(false, "threw: " + e.message.split("\n")[0]);
  if (page) { await shot("0-stuck").catch(() => {}); console.log((await page.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 600)); }
} finally { if (browser) await browser.close(); if (fixture) await fixture.cleanup().catch((e) => console.log("fixture cleanup failed: " + e.message)); server.kill(); }
console.log(fails.length ? "\n" + fails.length + " FAILED" : "\nall ok");
process.exit(fails.length ? 1 : 0);
