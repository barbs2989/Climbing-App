#!/usr/bin/env node
// probe-crew-ready — when a REAL crew turns Ready while the app is open, does the rope sheet show (not confetti)?
//
// Hand-run, for the same reason as check:new-climber-journey: it creates a real account and writes to it with the
// service key. It uses the fixture's crag crew (owned by the mate, both confirmed, a place and time set): the mate
// says hi in the chat and answers the day, the owner opens the app and that crew's chat while it is NOT ready, and then
// the owner's own answer for the day lands. The screen is asked for the Crew ready sheet, the crew on its rope and no
// confetti; Open the crew must close it.
//
//   node scripts/probe-crew-ready.mjs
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
  await post("crews_messages", { crew_id: crewId, user_id: mate, body: "See you there." });
  await post("crew_day_acks", { crew_id: crewId, user_id: mate, date: day });
  ok("the mate has said hi and answered " + day + "; the owner has not, so the crew is not ready");

  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
  await page.addInitScript(({ k, v }) => { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } }, { k: STORAGE_KEY, v: JSON.stringify(sessionForStorage(fixture.session)) });
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: GOTO_MS });
  await settledText(page);
  const tap = (txt) => page.evaluate((txt) => { const b = [...document.querySelectorAll("button")].filter((e) => e.offsetParent).find((e) => (e.innerText || "").trim().toLowerCase() === txt.toLowerCase()); if (!b) return false; b.click(); return true; }, txt);
  const sheet = '[role="dialog"][aria-label="Crew ready"]';
  // Crews, Mine: the crews load, their safety marks and chat are read, and only then is "not ready yet" known.
  for (let i = 0; i < 30 && !(await tap("Crews")); i++) await sleep(1000);
  await settledText(page);
  // The app calls a crew "not ready yet" only once its chat has been read, so the change is celebrated only for a
  // climber who has had the chat open. Open the crag crew's chat, as they would.
  let chat = false;
  for (let i = 0; i < 30 && !chat; i++) {
    chat = await page.evaluate(() => { for (const b of [...document.querySelectorAll("button")].filter((e) => e.offsetParent && /^crew chat/i.test((e.innerText || "").trim()))) { let n = b.parentElement; while (n && !/world wall|north ridge/i.test(n.innerText || "")) n = n.parentElement; if (n && /world wall/i.test(n.innerText) && !/north ridge/i.test(n.innerText)) { b.click(); return true; } } return false; });
    if (!chat) await sleep(1000);
  }
  if (!chat) dead("found no Crew chat button on the World Wall crew's card");
  await sleep(10000);
  if (await page.$(sheet)) dead("the Crew ready sheet is up before the owner answered the day");
  ok("no sheet while the crew waits on the owner");

  await post("crew_day_acks", { crew_id: crewId, user_id: uid, date: day });
  let seen = null;
  for (let i = 0; i < 40 && !seen; i++) { seen = await page.$(sheet); if (!seen) await sleep(500); }
  if (!seen) dead("no Crew ready sheet within 20 s of the owner's answer landing. The screen reads: " + (await page.evaluate(() => document.body.innerText.slice(0, 500))));
  ok("the Crew ready sheet rose when the last answer landed");
  const t = (await page.evaluate((s) => document.querySelector(s).innerText, sheet)).toLowerCase();
  if (t.includes("crew ready") && t.includes("world wall") && t.includes("everyone is in, on the day, the place and the plan")) ok("it says Crew ready, names the place and says everyone is in"); else bad("the sheet's words are off: " + t);
  const rope = await page.evaluate((s) => { const g = document.querySelector(s + " svg"); return g ? { label: g.getAttribute("aria-label"), marks: [...g.querySelectorAll("text")].map((x) => x.textContent), d: g.querySelector("path").getAttribute("d") } : null; }, sheet);
  if (rope && /^2 climbers tied into one rope/.test(rope.label || "") && rope.marks.length === 2 && rope.marks.every(Boolean)) ok("two climbers are on the rope, each with a mark: " + rope.marks.join(", ")); else bad("the rope is not two marked climbers: " + JSON.stringify(rope));
  await sleep(1500);
  if (process.env.PROBE_SHOT) await page.screenshot({ path: process.env.PROBE_SHOT });
  const taut = await page.evaluate((s) => document.querySelector(s + " svg path").getAttribute("d"), sheet);
  if (/Q179 24 /.test(taut)) ok("the rope ends pulled taut"); else bad("the rope did not end straight: " + taut);
  if (await page.$(".cm-confetti")) bad("confetti is still drawn"); else ok("no confetti");
  if (!(await tap("Open the crew"))) dead("the sheet offers no Open the crew");
  await sleep(1500);
  if (await page.$(sheet)) bad("Open the crew left the sheet up"); else ok("Open the crew closed the sheet");
  const scr = (await page.evaluate(() => document.body.innerText)).toLowerCase();
  if (scr.includes("world wall")) ok("the crew's card is on screen"); else bad("the crew's card is not on screen after Open the crew");
} catch (e) {
  console.error(e); fails++;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  // What this probe wrote, taken back before the fixture's own teardown (a cascade is the schema's business, not ours).
  if (fixture && fixture.areaCrew) for (const t of ["crew_day_acks", "crews_messages"]) await fetch(`${SUPABASE_URL}/rest/v1/${t}?crew_id=eq.${fixture.areaCrew.id}`, { method: "DELETE", headers: H }).catch(() => {});
  if (fixture && fixture.cleanup) { const leaked = await fixture.cleanup().catch((e) => [String(e)]); if (leaked && leaked.length) { console.error("LEAKED: " + leaked.join(", ")); fails++; } }
}
console.log(fails ? `\nprobe-crew-ready FAILED — ${fails} problem(s).` : "\nprobe-crew-ready: ok — a real crew turning Ready shows the rope sheet with its members, no confetti, and Open the crew closes it.");
process.exit(fails ? 1 : 0);
