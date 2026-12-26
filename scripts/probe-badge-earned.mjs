#!/usr/bin/env node
// probe-badge-earned — does a REAL account's tenth summit set the badge on the ledge (not confetti), and can it be turned over?
//
// Hand-run, for the same reason as check:new-climber-journey: it creates a real account and writes to it with the
// service key. It files nine earlier summits on nine other climbs, logs a tenth through the app's own form, and asks
// the screen for the Badge earned sheet, the badge dropping onto the ledge, its back naming the climb, and the
// profile's trophy case.
//
//   node scripts/probe-badge-earned.mjs
import { NPX, NPX_PRE } from "./lib/npx.mjs";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createFixture, sweepOrphans, sessionForStorage, STORAGE_KEY } from "./lib/ui-fixture.mjs";
import { SUPABASE_URL, requireServiceKey } from "./lib/supabase-env.mjs";
import { settledText } from "./lib/render-settle.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GOTO_MS = 420000;
const ROUTE = "wa_mount_baker_north_ridge"; // the fixture's climb, on Mount Baker (a peak)
let fails = 0;
const ok = (m) => console.log("  ok    " + m);
const bad = (m) => { console.log("  FAIL  " + m); fails++; };
const dead = (m) => { throw new Error(m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = requireServiceKey();
const H = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

let server, browser, fixture;
try {
  await sweepOrphans(console.log);
  const port = await freePort(), base = `http://127.0.0.1:${port}/`;
  server = spawn(NPX, [...NPX_PRE, "vite", "--config", "scripts/journey.config.mjs", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
  let up = false;
  for (let i = 0; i < 720 && !up; i++) { try { up = (await fetch(base, { signal: AbortSignal.timeout(2000) })).ok; } catch { /* not yet */ } if (!up) await sleep(500); }
  if (!up) dead("the dev server never answered");

  fixture = await createFixture(console.log);
  const uid = fixture.owner.id;
  // NINE earlier summits on nine other alpine or mountaineering climbs, one a day, so the tenth earns "10 alpine summits".
  const cand = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,name,discipline&discipline=in.(alpine,mountaineering)&id=like.wa_mount_*&limit=30`, { headers: H })).json();
  const nine = (Array.isArray(cand) ? cand : []).filter((r) => r.id !== ROUTE).slice(0, 9);
  if (nine.length < 9) dead("found only " + nine.length + " other alpine climbs to file first: " + JSON.stringify(cand).slice(0, 200));
  const del = await fetch(`${SUPABASE_URL}/rest/v1/climb_logs?user_id=eq.${uid}`, { method: "DELETE", headers: { ...H, Prefer: "return=representation" } });
  if (!del.ok) dead("could not clear the account's seeded log: " + del.status);
  const ins = await fetch(`${SUPABASE_URL}/rest/v1/climb_logs`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify(nine.map((r, i) => ({ user_id: uid, route_id: r.id, date_climbed: "2026-01-0" + (i + 1), discipline: r.discipline, tick_type: "Summit", stars: 4, party_size: 2 }))) });
  if (!ins.ok) dead("could not file the nine earlier summits: " + ins.status + " " + (await ins.text()));
  ok("the account has nine earlier summits, one a day");

  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
  await page.addInitScript(({ k, v }) => { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } }, { k: STORAGE_KEY, v: JSON.stringify(sessionForStorage(fixture.session)) });
  // The app's own link to a climb. (`?zr=1`, the journey config's opener, landed on the Climbs list on 2026-12-26.)
  await page.goto(base + "?route=" + ROUTE, { waitUntil: "domcontentloaded", timeout: GOTO_MS });
  await settledText(page);

  const form = '[aria-label="Log a climb"]';
  const tap = (txt, root) => page.evaluate(({ txt, root }) => { const b = [...(root ? document.querySelector(root) || document : document).querySelectorAll("button")].filter((e) => e.offsetParent).find((e) => (e.innerText || "").trim().toLowerCase() === txt.toLowerCase()); if (!b) return false; b.click(); return true; }, { txt, root });
  const text = async () => ((await page.evaluate((f) => { const d = document.querySelector(f); return d ? d.innerText || "" : ""; }, form)) || "").toLowerCase();
  // The Log button waits on the account's logbook: until it has answered the button may not be there yet.
  let opened = false;
  for (let i = 0; i < 60 && !opened; i++) { opened = await tap("Log"); if (!opened) await sleep(1000); }
  if (!opened) dead("the route page offers no Log button. Buttons on screen: " + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => (b.innerText || b.getAttribute("aria-label") || "").trim().slice(0, 24)).filter(Boolean).slice(0, 60))) + " | dialogs: " + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("[role=dialog]")].map((d) => d.getAttribute("aria-label")))));
  await page.waitForSelector(form, { timeout: 60000 });
  for (let i = 0; i < 30 && !(await text()).includes("summit"); i++) await sleep(500);
  if (!(await tap("Summit", form))) dead("the log form offers no Summit outcome");
  if (!(await tap("✓ Log it", form))) dead("the log form offers no Log it");

  const sheet = '[role="dialog"][aria-label="Badge earned"]';
  let seen = null;
  for (let i = 0; i < 40 && !seen; i++) { seen = await page.$(sheet); if (!seen) await sleep(500); }
  if (!seen) dead("no Badge earned sheet within 20 s of logging the tenth summit. The form reads: " + (await text()).slice(0, 300));
  ok("the Badge earned sheet rose after the tenth summit");
  const t = (await page.evaluate((s) => document.querySelector(s).innerText, sheet)).toLowerCase();
  if (t.includes("badge earned") && t.includes("10 alpine summits") && t.includes("on your profile now")) ok("it names the badge and says it is on the profile"); else bad("the sheet's words are off: " + t);
  const badge = () => page.evaluate((s) => { const b = document.querySelector(s + " button[aria-pressed]"); return b ? { label: b.getAttribute("aria-label"), pressed: b.getAttribute("aria-pressed"), anim: b.style.animation || "" } : null; }, sheet);
  let b0 = await badge();
  if (b0 && /cm-drop/.test(b0.anim) && b0.pressed === "false") ok("the badge is set down on the ledge, face up"); else bad("no badge dropping onto the ledge: " + JSON.stringify(b0));
  if (b0 && /earned on north ridge/i.test(b0.label)) ok("its back names the climb that earned it (North Ridge, the only climb logged today)"); else bad("the badge does not name the earning climb: " + JSON.stringify(b0));
  await page.evaluate((s) => document.querySelector(s + " button[aria-pressed]").click(), sheet);
  await sleep(600);
  b0 = await badge();
  if (b0 && b0.pressed === "true") ok("a tap turns it over"); else bad("the tap did not turn the badge: " + JSON.stringify(b0));
  if (process.env.PROBE_SHOT) await page.screenshot({ path: process.env.PROBE_SHOT });
  if (await page.$(".cm-confetti")) bad("confetti is still drawn"); else ok("no confetti");
  // Earned inside the log form, so the profile would open UNDER the form: the sheet offers Close alone.
  const offers = await page.evaluate((s) => [...document.querySelectorAll(s + " button")].map((e) => (e.innerText || "").trim()).filter(Boolean), sheet);
  if (offers.includes("Close") && !offers.some((x) => /profile/i.test(x))) ok("with the log form open the sheet offers Close alone"); else bad("the sheet's buttons are off: " + JSON.stringify(offers));
  await page.evaluate((s) => [...document.querySelectorAll(s + " button")].find((e) => (e.innerText || "").trim() === "Close").click(), sheet);
  await sleep(800);
  if (await page.$(sheet)) bad("Close left the sheet up"); else ok("Close closed the sheet");
  // Out of the log form (the summit moment's Done, then the form's own), and to the profile by the bar.
  for (let i = 0; i < 4 && (await page.$(form)); i++) { await page.evaluate((f) => { const d = document.querySelector(f); const b = d && [...d.querySelectorAll("button")].filter((e) => e.offsetParent).reverse().find((e) => /^(✓ )?done$/i.test((e.innerText || "").trim())); if (b) b.click(); }, form); await sleep(1500); }
  if (await page.$(form)) dead("could not leave the log form");
  if (!(await tap("Profile"))) dead("no Profile tab on the bar");
  let scr = "";
  for (let i = 0; i < 30 && !/trophy case/.test(scr); i++) { scr = (await page.evaluate(() => document.body.innerText)).toLowerCase(); if (!/trophy case/.test(scr)) await sleep(500); }
  const onLedge = await page.evaluate(() => [...document.querySelectorAll("button[aria-pressed]")].filter((e) => e.offsetParent && /10 alpine summits, earned/i.test(e.getAttribute("aria-label") || "")).length);
  if (/trophy case · 1/.test(scr) && onLedge === 1) ok("the profile's trophy case holds the badge on its ledge"); else bad("the profile does not show Trophy case · 1 with the badge on a ledge (" + onLedge + "). It reads: " + scr.slice(0, 400));
  if (process.env.PROBE_SHOT) await page.screenshot({ path: process.env.PROBE_SHOT.replace(/\.png$/, "-profile.png") });
} catch (e) {
  console.error(e); fails++;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (fixture && fixture.cleanup) { const leaked = await fixture.cleanup().catch((e) => [String(e)]); if (leaked && leaked.length) { console.error("LEAKED: " + leaked.join(", ")); fails++; } }
}
console.log(fails ? `\nprobe-badge-earned FAILED — ${fails} problem(s).` : "\nprobe-badge-earned: ok — a real account's tenth summit sets the badge on the ledge, it turns over, and the profile's trophy case holds it.");
process.exit(fails ? 1 : 0);
