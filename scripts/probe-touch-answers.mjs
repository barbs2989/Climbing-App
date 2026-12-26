#!/usr/bin/env node
// probe-touch-answers — on a route page, does Save draw its mark, do the tabs slide the way you moved, and does a
// main button sink onto its ledge while pressed?
//
// Hand-run, for the same reason as check:new-climber-journey: it creates a real account and saves a climb to it.
//
//   node scripts/probe-touch-answers.mjs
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
const ROUTE = "wa_outer_space"; // a climb the fixture account has not saved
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

  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
  await page.addInitScript(({ k, v }) => { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } }, { k: STORAGE_KEY, v: JSON.stringify(sessionForStorage(fixture.session)) });
  await page.goto(base + "?route=" + ROUTE, { waitUntil: "domcontentloaded", timeout: GOTO_MS });
  await settledText(page);

  // 1. SAVE draws its mark. The fixture's own climb is already an objective, so this climb is one it has not saved.
  const save = 'button[aria-label="Save to your objectives"]';
  await page.waitForSelector(save, { timeout: 90000 });
  const mark = () => page.evaluate(() => { const m = document.querySelector(".cm-route-acts [data-save-mark]"); const p = m && m.querySelector("path"); return m ? { state: m.getAttribute("data-save-mark"), anim: (p.style.animation || ""), fill: p.getAttribute("fill") } : null; });
  let m0 = await mark();
  if (m0 && m0.state === "open" && m0.fill === "none") ok("before saving, the mark is an outline"); else bad("the Save mark is off before saving: " + JSON.stringify(m0));
  await page.click(save);
  let m1 = null;
  for (let i = 0; i < 20; i++) { m1 = await mark(); if (m1 && m1.state === "drawn") break; await sleep(250); }
  if (m1 && m1.state === "drawn" && /cm-mark/.test(m1.anim) && m1.fill === "currentColor") ok("the tap that saves draws the mark and fills it"); else bad("the mark was not drawn on save: " + JSON.stringify(m1));
  if (await page.$('button[aria-label="Saved to your objectives. Remove it"]')) ok("the button reads Saved"); else bad("the button does not read Saved after the tap");
  let rows = [], landed = false;
  for (let i = 0; i < 15 && !landed; i++) { await sleep(1000); rows = await (await fetch(`${SUPABASE_URL}/rest/v1/objectives?select=route_id&user_id=eq.${uid}`, { headers: H })).json(); landed = Array.isArray(rows) && rows.some((r) => r.route_id === ROUTE); }
  if (landed) ok("the save is in the database"); else bad("the save never reached the objectives table: " + JSON.stringify(rows).slice(0, 200));
  if (process.env.PROBE_SHOT) await page.screenshot({ path: process.env.PROBE_SHOT });

  // 2. TABS slide the way you moved. The body's animation is started before paint, so it is there as the click returns.
  const go = (label) => page.evaluate(async (label) => { const b = [...document.querySelectorAll("[data-cm-route-tabs] button")].find((e) => (e.innerText || "").trim().toLowerCase().startsWith(label)); if (!b) return null; b.click(); /* React applies the tap in a microtask and the slide starts before paint: read on the next frame */ await new Promise((r) => requestAnimationFrame(r)); const el = document.querySelector("[data-cm-route-body]"); const an = el && el.getAnimations ? el.getAnimations() : []; const k = an[0] && an[0].effect && an[0].effect.getKeyframes ? an[0].effect.getKeyframes()[0] : null; return { slid: el && el.getAttribute("data-cm-slid"), running: an.length, from: k ? k.transform : "", wide: document.documentElement.scrollWidth - window.innerWidth }; }, label);
  const r1 = await go("conditions");
  if (r1 && r1.slid === "right" && r1.running === 1 && /40px/.test(r1.from) && !/-40px/.test(r1.from)) ok("Overview to Conditions: the body comes in from the right"); else bad("the slide to a tab on the right is off: " + JSON.stringify(r1));
  await sleep(100);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (wide <= 0) ok("the page does not scroll sideways mid-slide"); else bad("the page is " + wide + "px wider than the screen mid-slide");
  await sleep(500);
  const r2 = await go("overview");
  if (r2 && r2.slid === "left" && r2.running === 1 && /-40px/.test(r2.from)) ok("Conditions to Overview: the body comes in from the left"); else bad("the slide to a tab on the left is off: " + JSON.stringify(r2));
  await sleep(500);
  const still = await page.evaluate(() => { const el = document.querySelector("[data-cm-route-body]"); return { n: el.getAnimations().length, t: getComputedStyle(el).transform }; });
  if (still.n === 0 && still.t === "none") ok("after .2s the body is at rest, with no transform left on it"); else bad("the body is not at rest: " + JSON.stringify(still));

  // 3. A MAIN BUTTON sinks onto its ledge while pressed. Home has one (Explore climbs, on an account with no plan). The
  // press is FORCED through the debugger (the :active state, with no mouse), so nothing is tapped.
  const where = "Home";
  await page.evaluate((scr) => { const b = [...document.querySelectorAll("button")].filter((e) => e.offsetParent).find((e) => (e.innerText || "").trim() === scr); if (b) b.click(); }, where);
  let label = null;
  for (let i = 0; i < 40 && !label; i++) { label = await page.evaluate(() => { const b = [...document.querySelectorAll("button")].filter((e) => e.offsetParent && !e.disabled).find((e) => /0px 2px 0px/.test(e.getAttribute("style") || "")); if (!b) return null; b.setAttribute("data-probe-main", ""); return (b.innerText || "").trim(); }); if (!label) await sleep(500); }
  if (!label) dead("no solid button with a ledge on Home. Button styles: " + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("button")].filter((e) => e.offsetParent && /box-shadow/.test(e.getAttribute("style") || "")).slice(0, 8).map((e) => (e.innerText || "").trim().slice(0, 20) + " | " + (e.getAttribute("style") || "").match(/box-shadow:[^;]*/)[0]))));
  const look = () => page.evaluate(() => { const c = getComputedStyle(document.querySelector("[data-probe-main]")); return { t: c.transform, s: c.boxShadow, o: c.opacity }; });
  const rest = await look();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: "[data-probe-main]" });
  await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["active"] });
  await sleep(400);
  const held = await look();
  await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] });
  await sleep(400);
  const let_go = await look();
  if (rest.t === "none" && rest.s !== "none") ok("at rest the " + label + " button (" + where + ") stands on its ledge"); else bad("the main button at rest is off: " + JSON.stringify(rest));
  if (held.t === "matrix(1, 0, 0, 1, 0, 2)" && held.s === "none" && held.o === "1") ok("held, it is 2px down with no ledge under it"); else bad("the pressed main button is off: " + JSON.stringify(held));
  if (let_go.t === "none" && let_go.s === rest.s) ok("let go, it stands back on its ledge"); else bad("the button did not come back up: " + JSON.stringify(let_go));
} catch (e) {
  console.error(e); fails++;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (fixture && fixture.cleanup) { const leaked = await fixture.cleanup().catch((e) => [String(e)]); if (leaked && leaked.length) { console.error("LEAKED: " + leaked.join(", ")); fails++; } }
}
console.log(fails ? `\nprobe-touch-answers FAILED — ${fails} problem(s).` : "\nprobe-touch-answers: ok — Save draws its mark, the tabs slide the way you moved, and a main button sinks onto its ledge.");
process.exit(fails ? 1 : 0);
