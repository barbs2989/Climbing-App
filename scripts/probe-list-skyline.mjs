#!/usr/bin/env node
// probe-list-skyline — does a REAL account's peak list open on its skyline, inked in by what it has stood on?
//
// Hand-run, for the same reason as check:new-climber-journey: it creates a real account and writes to it with the
// service key. It files summits on two of a short list's peaks, opens the list from the Logbook and reads the
// skyline; then files the rest and reads it finished.
//
//   node scripts/probe-list-skyline.mjs
import { NPX, NPX_PRE } from "./lib/npx.mjs";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createFixture, sweepOrphans, sessionForStorage, STORAGE_KEY } from "./lib/ui-fixture.mjs";
import { SUPABASE_URL, requireServiceKey } from "./lib/supabase-env.mjs";
import { settledText } from "./lib/render-settle.mjs";
import { PEAK_ROSTERS } from "../lib/rosters.js";
import { reachesSummit } from "../lib/listSummit.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GOTO_MS = 420000;
const LIST = process.env.PROBE_LIST || "id12"; // a short peak list: the nine Idaho 12ers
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
  const del = await fetch(`${SUPABASE_URL}/rest/v1/climb_logs?user_id=eq.${uid}`, { method: "DELETE", headers: { ...H, Prefer: "return=representation" } });
  if (!del.ok) dead("could not clear the account's seeded log: " + del.status);
  // One climb that reaches the summit of each peak on the list, read from the catalog.
  const roster = PEAK_ROSTERS[LIST];
  const climbs = [];
  for (const p of roster) {
    const ids = [p.id].concat(p.also || []).map((x) => '"' + x + '"').join(",");
    const rs = await (await fetch(`${SUPABASE_URL}/rest/v1/routes?select=id,name,discipline&area_id=in.(${encodeURIComponent(ids)})&limit=40`, { headers: H })).json();
    const r = (Array.isArray(rs) ? rs : []).find((x) => reachesSummit(x));
    if (!r) dead("the catalog holds no climb to the summit of " + p.name + " (" + p.id + "), so the list cannot be finished: pick another list");
    climbs.push(r);
  }
  const N = roster.length;
  const file = async (rows, from) => { const ins = await fetch(`${SUPABASE_URL}/rest/v1/climb_logs`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify(rows.map((r, i) => ({ user_id: uid, route_id: r.id, date_climbed: "2026-02-" + String(from + i + 1).padStart(2, "0"), discipline: r.discipline, tick_type: "Summit", stars: 4, party_size: 2 }))) }); if (!ins.ok) dead("could not file the summits: " + ins.status + " " + (await ins.text())); };
  await file(climbs.slice(0, 2), 0);
  ok("the account has stood on 2 of the " + N + " " + LIST + " peaks");

  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
  await page.addInitScript(({ k, v }) => { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } }, { k: STORAGE_KEY, v: JSON.stringify(sessionForStorage(fixture.session)) });
  const tap = (txt) => page.evaluate((txt) => { const b = [...document.querySelectorAll("button")].filter((e) => e.offsetParent).find((e) => (e.innerText || "").trim().toLowerCase() === txt.toLowerCase()); if (!b) return false; b.click(); return true; }, txt);
  const sky = "[data-list-skyline]";
  // Home, the bar's Logbook, then the list's own chip under Challenges & Lists.
  const openList = async () => {
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: GOTO_MS });
    await settledText(page);
    let on = false;
    for (let i = 0; i < 60 && !on; i++) { on = await tap("Logbook"); if (!on) await sleep(1000); }
    if (!on) dead("no Logbook tab on the bar");
    // The Logbook's own Challenges view; its tabs are role="tab" or buttons, so ask for the word.
    let ch = false;
    for (let i = 0; i < 40 && !ch; i++) { ch = await page.evaluate(() => { const b = [...document.querySelectorAll('button,[role="tab"]')].filter((e) => e.offsetParent).find((e) => (e.innerText || "").trim().toLowerCase() === "challenges"); if (!b) return false; b.click(); return true; }); if (!ch) await sleep(500); }
    if (!ch) dead("the Logbook offers no Challenges view");
    const chip = '[data-list-chip="' + LIST + '"]';
    let c = null;
    for (let i = 0; i < 80 && !c; i++) { c = await page.$(chip); if (!c) await sleep(500); }
    if (!c) dead("the Logbook shows no chip for the list in progress. It reads: " + (await page.evaluate(() => document.body.innerText)).slice(0, 400));
    await page.evaluate((s) => document.querySelector(s).click(), chip);
    await page.waitForSelector(sky, { timeout: 30000 });
    await sleep(1500);
    return page.evaluate((s) => { const d = document.querySelector(s); const inked = [...d.querySelectorAll("path[data-peak-inked]")]; return { state: d.getAttribute("data-list-skyline"), inked: inked.length, drawn: inked.filter((p) => /cm-draw/.test(p.style.animation || "")).length, ink: inked[0] ? inked[0].getAttribute("stroke") : "", dashed: d.querySelectorAll("path:not([data-peak-inked])").length, label: d.querySelector("svg").getAttribute("aria-label"), text: (d.innerText || "").toLowerCase() }; }, sky);
  };

  let s1 = await openList();
  if (s1.state === "open" && s1.inked === 2 && s1.dashed === N - 2) ok("the list opens on its skyline: 2 peaks inked in, " + (N - 2) + " in outline"); else bad("the skyline is off with 2 stood on: " + JSON.stringify(s1));
  if (s1.drawn === 2) ok("the two are drawn in as the page opens"); else bad("the inked peaks are not drawn in: " + JSON.stringify(s1));
  if (s1.text.includes("2 / " + N) && s1.text.includes("stood on") && !s1.text.includes("finished")) ok("it reads Stood on, 2 / " + N); else bad("the skyline's words are off: " + s1.text);
  if (s1.label === "The list as a skyline: 2 of " + N + " stood on") ok("a screen reader hears the count"); else bad("the picture's name is off: " + s1.label);
  if (process.env.PROBE_SHOT) await page.screenshot({ path: process.env.PROBE_SHOT });

  await file(climbs.slice(2), 2);
  const s2 = await openList();
  if (s2.state === "finished" && s2.inked === N && s2.dashed === 0) ok("with every peak stood on, all " + N + " are inked in"); else bad("the finished skyline is off: " + JSON.stringify(s2));
  if (s2.ink && s2.ink !== s1.ink) ok("the line changes colour when the list is finished"); else bad("the finished line kept its colour: " + s1.ink + " then " + s2.ink);
  if (s2.text.includes("list finished") && s2.text.includes(N + " / " + N) && s2.text.includes("the finisher badge is in your trophy case")) ok("it says List finished and that the finisher badge is in the trophy case"); else bad("the finished words are off: " + s2.text);
  if (process.env.PROBE_SHOT) await page.screenshot({ path: process.env.PROBE_SHOT.replace(/\.png$/, "-finished.png") });
} catch (e) {
  console.error(e); fails++;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (fixture && fixture.cleanup) { const leaked = await fixture.cleanup().catch((e) => [String(e)]); if (leaked && leaked.length) { console.error("LEAKED: " + leaked.join(", ")); fails++; } }
}
console.log(fails ? `\nprobe-list-skyline FAILED — ${fails} problem(s).` : "\nprobe-list-skyline: ok — a real account's peak list opens on its skyline, inked in peak by peak, and reads finished when it is.");
process.exit(fails ? 1 : 0);
