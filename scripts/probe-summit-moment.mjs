#!/usr/bin/env node
// probe-summit-moment — does a REAL account that logs a summit get the summit moment, and does the log land?
//
// Hand-run, for the same reason as check:new-climber-journey: it creates a real account and writes to it with the
// service key. It takes the account's seeded log away, files an EARLIER summit on another climb, then logs a Summit
// through the app's own form and asks the screen for the moment (Entry 2, the earlier summit named) and the
// DATABASE for the row. A turn-around is checked from the guest side by hand; it never reaches SummitMoment.
//
//   node scripts/probe-summit-moment.mjs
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
const EARLIER = "wa_mount_shuksan_sulphide_glacier";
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
  // The earlier climb must exist, or the register would have no name to print for it.
  const er = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,name,area_id&id=eq.${EARLIER}`, { headers: H })).json();
  const earlier = er[0] ? EARLIER : null;
  const del = await fetch(`${SUPABASE_URL}/rest/v1/climb_logs?user_id=eq.${uid}`, { method: "DELETE", headers: { ...H, Prefer: "return=representation" } });
  if (!del.ok) dead("could not clear the account's seeded log: " + del.status);
  if (earlier) {
    const ins = await fetch(`${SUPABASE_URL}/rest/v1/climb_logs`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify({ user_id: uid, route_id: EARLIER, date_climbed: "2026-06-01", discipline: "alpine", tick_type: "Summit", stars: 4, party_size: 2 }) });
    if (!ins.ok) dead("could not file the earlier summit: " + ins.status + " " + (await ins.text()));
    ok("the account has one earlier summit (" + er[0].name + ")");
  } else console.log("  note  no row " + EARLIER + " in the catalog, so this is walked as a first summit");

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

  for (let i = 0; i < 30 && !(await text()).includes("your summit register"); i++) await sleep(500);
  let t = await text();
  if (t.includes("your summit register")) ok("logging a Summit shows the summit moment");
  else dead("no summit moment after logging a Summit. The form reads: " + t.slice(0, 300));
  if (t.includes("mount baker")) ok("it is headed by the peak (Mount Baker)"); else bad("the moment does not name the peak. It reads: " + t.slice(0, 200));
  // The height counts up for 1.4 s after the tap, so it is waited for, not read at once.
  for (let i = 0; i < 12 && !/10,781\s*ft|3,286\s*m/.test(t.replace(/\n/g, " ")); i++) { await sleep(500); t = await text(); }
  if (/10,781\s*ft|3,286\s*m/.test(t.replace(/\n/g, " "))) ok("it shows the summit's height"); else bad("the moment shows no height. It reads: " + t.slice(0, 200));
  if (earlier) {
    if (t.includes("entry 2")) ok("the register reads Entry 2"); else bad("the register does not read 'Entry 2'");
    if (t.includes(String(er[0].name).toLowerCase()) || t.includes("shuksan")) ok("the register names the earlier summit"); else bad("the register does not name the earlier summit. It reads: " + t.slice(0, 300));
  } else if (t.includes("entry 1")) ok("the register reads Entry 1"); else bad("the register does not read 'Entry 1'");

  // THE DATABASE, not the screen.
  let rows = [];
  for (let i = 0; i < 30 && !rows.length; i++) { rows = await (await fetch(`${SUPABASE_URL}/rest/v1/climb_logs?select=id,tick_type,date_climbed&user_id=eq.${uid}&route_id=eq.${ROUTE}`, { headers: H })).json(); if (!rows.length) await sleep(1000); }
  if (rows.length === 1 && rows[0].tick_type === "Summit") ok("the summit reached the database: " + rows[0].date_climbed);
  else bad("the logged summit is not in climb_logs as one Summit row: " + JSON.stringify(rows));
  for (let i = 0; i < 20 && !(await text()).includes("it’s in your logbook"); i++) await sleep(500);
  if ((await text()).includes("it’s in your logbook")) ok("the moment says it is in the logbook once the account answered"); else bad("the moment never said the save went through. It reads: " + (await text()).slice(-200));

  if (!(await tap("Done", form))) dead("the moment offers no Done");
  await settledText(page);
  t = await text();
  if (t.includes("logged: summit") && t.includes("how was it?")) ok("Done goes on to Logged: Summit and How was it?");
  else bad("Done did not lead to the second step. The form reads: " + t.slice(0, 300));
  const after = await (await fetch(`${SUPABASE_URL}/rest/v1/climb_logs?select=id&user_id=eq.${uid}&route_id=eq.${ROUTE}`, { headers: H })).json();
  if (after.length === 1) ok("still one row for the climb after Done (no second save)"); else bad("the climb has " + after.length + " rows after Done");
} catch (e) {
  console.error(e); fails++;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (fixture && fixture.cleanup) { const leaked = await fixture.cleanup().catch((e) => [String(e)]); if (leaked && leaked.length) { console.error("LEAKED: " + leaked.join(", ")); fails++; } }
}
console.log(fails ? `\nprobe-summit-moment FAILED — ${fails} problem(s).` : "\nprobe-summit-moment: ok — a real account's summit shows the moment, lands in the database once, and goes on to How was it?");
process.exit(fails ? 1 : 0);
