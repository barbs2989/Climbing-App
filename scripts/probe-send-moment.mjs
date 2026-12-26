#!/usr/bin/env node
// probe-send-moment — does a REAL account that logs a send get the send card, and does the log land?
//
// Hand-run, for the same reason as check:new-climber-journey: it creates a real account and writes to it with the
// service key. It takes the account's seeded log away, files an EARLIER, easier trad send, then logs a Redpoint on a
// harder trad climb through the app's own form and asks the screen for the card (style, grade, "Your hardest trad
// climb logged so far.") and the DATABASE for the row. A Follow and a repeat were checked from the guest side by hand.
//
//   node scripts/probe-send-moment.mjs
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
const ROUTE = "wa_outer_space"; // a trad crag climb (Mount Erie, 5.8)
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
  // The climb itself, and an EASIER trad climb for the logbook to hold already: same wall first, else any in the state.
  const rt = (await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,name,grade,area_id&id=eq.${ROUTE}`, { headers: H })).json())[0];
  if (!rt) dead("no row " + ROUTE + " in the catalog");
  const easy = "in.(5.4,5.5,5.6)";
  let er = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,name,grade&discipline=eq.trad&grade=${easy}&area_id=eq.${rt.area_id}&limit=1`, { headers: H })).json();
  if (!er.length) er = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,name,grade&discipline=eq.trad&grade=${easy}&id=like.wa_*&pitches=eq.1&limit=1`, { headers: H })).json();
  if (!er.length) dead("found no easier trad climb to file first");
  const del = await fetch(`${SUPABASE_URL}/rest/v1/climb_logs?user_id=eq.${uid}`, { method: "DELETE", headers: { ...H, Prefer: "return=representation" } });
  if (!del.ok) dead("could not clear the account's seeded log: " + del.status);
  const ins = await fetch(`${SUPABASE_URL}/rest/v1/climb_logs`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify({ user_id: uid, route_id: er[0].id, date_climbed: "2026-06-01", discipline: "trad", tick_type: "Redpoint", stars: 4, party_size: 2 }) });
  if (!ins.ok) dead("could not file the earlier send: " + ins.status + " " + (await ins.text()));
  ok("the account has one earlier trad send (" + er[0].name + ", " + er[0].grade + ")");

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
  for (let i = 0; i < 30 && !(await text()).includes("redpoint"); i++) await sleep(500);
  if (!(await tap("Redpoint", form))) dead("the log form offers no Redpoint");
  if (!(await tap("✓ Log it", form))) dead("the log form offers no Log it");

  for (let i = 0; i < 30 && !(await text()).includes("how was it?"); i++) await sleep(500);
  let t = await text();
  const head = t.slice(0, t.indexOf("how was it?") < 0 ? 400 : t.indexOf("how was it?"));
  if (/\bredpoint\n/.test(head) && head.includes(String(rt.grade).toLowerCase()) && !head.includes("logged: redpoint")) ok("logging a Redpoint shows the send card (style and grade), not the plain band");
  else dead("no send card after logging a Redpoint. The form reads: " + t.slice(0, 300));
  // The logbook line waits on the account's logs, which the form froze when it opened.
  if (head.includes("your hardest trad climb logged so far")) ok("it says this is the hardest trad climb logged so far");
  else bad("the card does not say 'Your hardest trad climb logged so far.' It reads: " + head);
  if (head.includes("your first")) bad("the card calls this a first, though the logbook holds an earlier trad send");
  if (t.includes("how was it?")) ok("How was it? follows straight below"); else bad("no How was it? under the card");

  // THE DATABASE, not the screen.
  let rows = [];
  for (let i = 0; i < 30 && !rows.length; i++) { rows = await (await fetch(`${SUPABASE_URL}/rest/v1/climb_logs?select=id,tick_type,date_climbed&user_id=eq.${uid}&route_id=eq.${ROUTE}`, { headers: H })).json(); if (!rows.length) await sleep(1000); }
  if (rows.length === 1 && rows[0].tick_type === "Redpoint") ok("the send reached the database: " + rows[0].date_climbed);
  else bad("the logged send is not in climb_logs as one Redpoint row: " + JSON.stringify(rows));
  for (let i = 0; i < 20 && !(await text()).includes("it’s in your logbook"); i++) await sleep(500);
  if ((await text()).includes("it’s in your logbook")) ok("the card says it is in the logbook once the account answered"); else bad("the card never said the save went through. It reads: " + (await text()).slice(0, 300));
  await sleep(4000);
  const after = await (await fetch(`${SUPABASE_URL}/rest/v1/climb_logs?select=id&user_id=eq.${uid}&route_id=eq.${ROUTE}`, { headers: H })).json();
  if (after.length === 1) ok("still one row for the climb a few seconds on (no second save)"); else bad("the climb has " + after.length + " rows");
} catch (e) {
  console.error(e); fails++;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (fixture && fixture.cleanup) { const leaked = await fixture.cleanup().catch((e) => [String(e)]); if (leaked && leaked.length) { console.error("LEAKED: " + leaked.join(", ")); fails++; } }
}
console.log(fails ? `\nprobe-send-moment FAILED — ${fails} problem(s).` : "\nprobe-send-moment: ok — a real account's send shows the card with its logbook line, and lands in the database once.");
process.exit(fails ? 1 : 0);
