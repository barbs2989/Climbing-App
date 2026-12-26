#!/usr/bin/env node
// probe-crew-day — in a REAL crew's Day sheet, are the answers drawn as marks, does yours slide in, and is the knot tied?
//
// Hand-run, for the same reason as check:new-climber-journey: it creates a real account and writes to it with the
// service key. It uses the fixture's crag crew (owned by the mate, both confirmed): the mate answers the day, the
// owner opens the crew's Day sheet and taps I can make it. The screen is asked for the two marks, the owner's sliding
// in and the knot on the trip day; the DATABASE for the owner's answer.
//
//   node scripts/probe-crew-day.mjs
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
  const crewId = fixture.areaCrew.id, mate = fixture.mate.id;
  const crew = (await (await fetch(`${SUPABASE_URL}/rest/v1/crews?select=id,dates,meet_place,meet_time&id=eq.${crewId}`, { headers: H })).json())[0];
  if (!crew || !crew.dates || !crew.dates.length) dead("the fixture's crag crew has no day put forward");
  const day = crew.dates[0];
  const post = async (table, row) => { const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, { method: "POST", headers: { ...H, Prefer: "return=representation" }, body: JSON.stringify(row) }); if (!r.ok) dead("could not write " + table + ": " + r.status + " " + (await r.text())); };
  await post("crew_day_acks", { crew_id: crewId, user_id: mate, date: day });
  ok("the mate can make " + day + "; the owner has not answered");

  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
  await page.addInitScript(({ k, v }) => { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } }, { k: STORAGE_KEY, v: JSON.stringify(sessionForStorage(fixture.session)) });
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: GOTO_MS });
  await settledText(page);
  const tap = (txt) => page.evaluate((txt) => { const b = [...document.querySelectorAll("button")].filter((e) => e.offsetParent).find((e) => (e.innerText || "").trim().toLowerCase() === txt.toLowerCase()); if (!b) return false; b.click(); return true; }, txt);
  for (let i = 0; i < 30 && !(await tap("Crews")); i++) await sleep(1000);
  await settledText(page);
  // The Day step of the World Wall crew's card (the other crew's day is locked by its organizer).
  let opened = false;
  for (let i = 0; i < 40 && !opened; i++) {
    opened = await page.evaluate(() => { for (const b of [...document.querySelectorAll('button[data-crew-step="day"]')].filter((e) => e.offsetParent)) { let n = b.parentElement; while (n && !/world wall|north ridge/i.test(n.innerText || "")) n = n.parentElement; if (n && /world wall/i.test(n.innerText) && !/north ridge/i.test(n.innerText)) { b.click(); return true; } } return false; });
    if (!opened) await sleep(1000);
  }
  if (!opened) dead("found no Day step on the World Wall crew's card");
  const marks = () => page.evaluate(() => [...document.querySelectorAll("li[aria-label]")].filter((e) => e.offsetParent && /: (can make it|no answer yet)/.test(e.getAttribute("aria-label"))).map((e) => ({ label: e.getAttribute("aria-label"), anim: e.style.animationName || e.style.animation || "", letters: (e.querySelector("span") || {}).textContent || "" })));
  let m = [];
  for (let i = 0; i < 30 && m.length < 2; i++) { m = await marks(); if (m.length < 2) await sleep(500); }
  if (m.length === 2 && m.every((x) => x.letters)) ok("the day shows two marks: " + m.map((x) => x.label).join(" | ")); else dead("the Day sheet does not show two marks: " + JSON.stringify(m));
  const mine = (list) => list.find((x) => /^you:/i.test(x.label));
  if (mine(m) && /no answer yet/.test(mine(m).label) && m.some((x) => !/^you:/i.test(x.label) && /can make it/.test(x.label))) ok("the mate's mark is in, yours is waiting"); else bad("the marks do not say the mate is in and you are not: " + JSON.stringify(m));
  const knot = () => page.evaluate(() => { const k = [...document.querySelectorAll("span[aria-hidden]")].filter((e) => e.offsetParent && e.style.borderRadius === "50%" && e.style.width === "14px"); return k.length ? { n: k.length, anim: k[0].style.animation || "" } : null; });
  if (await knot()) bad("a knot is tied before the day is agreed"); else ok("no knot while the day is open");

  if (!(await tap("I can make it"))) dead("the Day sheet offers no I can make it");
  await sleep(150);
  m = await marks();
  if (mine(m) && /can make it/.test(mine(m).label) && /cm-slot/.test(mine(m).anim)) ok("your mark slid in after the tap"); else bad("your mark did not slide in: " + JSON.stringify(mine(m)));
  let k = null;
  for (let i = 0; i < 20 && !k; i++) { k = await knot(); if (!k) await sleep(250); }
  if (k && k.n === 1 && /cm-tie/.test(k.anim)) ok("the knot is tied on the trip day, as you watch"); else bad("no knot tied on the day everyone can make: " + JSON.stringify(k));
  if (process.env.PROBE_SHOT) { await sleep(600); await page.screenshot({ path: process.env.PROBE_SHOT }); }
  let rows = [];
  for (let i = 0; i < 20 && rows.length < 2; i++) { rows = await (await fetch(`${SUPABASE_URL}/rest/v1/crew_day_acks?select=user_id,date&crew_id=eq.${crewId}`, { headers: H })).json(); if (rows.length < 2) await sleep(500); }
  if (rows.length === 2 && rows.some((r) => r.user_id === uid && r.date === day)) ok("your answer reached the database"); else bad("crew_day_acks does not hold your answer: " + JSON.stringify(rows));
} catch (e) {
  console.error(e); fails++;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  // What this probe wrote, taken back before the fixture's own teardown (a cascade is the schema's business, not ours).
  if (fixture && fixture.areaCrew) for (const t of ["crew_day_acks", "crews_messages"]) await fetch(`${SUPABASE_URL}/rest/v1/${t}?crew_id=eq.${fixture.areaCrew.id}`, { method: "DELETE", headers: H }).catch(() => {});
  if (fixture && fixture.cleanup) { const leaked = await fixture.cleanup().catch((e) => [String(e)]); if (leaked && leaked.length) { console.error("LEAKED: " + leaked.join(", ")); fails++; } }
}
console.log(fails ? `\nprobe-crew-day FAILED — ${fails} problem(s).` : "\nprobe-crew-day: ok — a real crew's day shows its marks, yours slides in on the tap, the knot is tied and the answer is stored.");
process.exit(fails ? 1 : 0);
