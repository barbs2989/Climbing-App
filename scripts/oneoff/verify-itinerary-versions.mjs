// Browser proof for trip-plan versions (owner note 2026-12-24), run by hand: node scripts/oneoff/verify-itinerary-versions.mjs
// A REAL signed-in account opens every climb in research-data/itinerary-versions-2026-12-24/, reads each version on the
// Plan tab against the plans file, then on Eldorado starts its own plan from "Car to car", saves it, and finds it in the
// database, after a reload and under Logbook > Saved. The account is removed at the end.
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createFixture, sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { SUPABASE_URL, anonKey } from "../lib/supabase-env.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), PORT = 5397, SHOTS = process.env.SHOT_DIR;
const plans = JSON.parse(fs.readFileSync(path.join(ROOT, "research-data/itinerary-versions-2026-12-24/plans.json"), "utf8"));
// BASE_URL=<address> tests an app that is already served (vite preview of a build, or the live site) instead of a dev server.
const base = process.env.BASE_URL || `http://127.0.0.1:${PORT}/Climbing-App/`, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0, n = 0;
const must = (c, m) => { n++; console.log(`  ${c ? "ok   " : "FAIL "} ${m}`); if (!c) bad++; };
async function waitFor(fn, ms = 60000) { const t = Date.now(); for (;;) { const v = await fn().catch(() => null); if (v || Date.now() - t > ms) return v; await sleep(500); } }
let fixture = null, server = null, browser = null;
try {
  if (!process.env.BASE_URL) server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
  if (!(await waitFor(async () => (await fetch(base)).ok, 120000))) throw new Error("dev server never came up");
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  fixture = await createFixture(console.log);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(([k, v]) => { try { localStorage.setItem(k, v); } catch { /* storage off */ } }, [STORAGE_KEY, JSON.stringify(sessionForStorage(fixture.session))]);
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(60000); page.on("pageerror", (e) => errors.push(String(e)));
  const text = () => page.evaluate(() => document.body.innerText);
  const click = (label, starts) => page.evaluate(({ label, starts }) => { const b = [...document.querySelectorAll('button,[role="button"],[role="tab"]')].find((e) => { const t = (e.textContent || "").trim(); return starts ? t.startsWith(label) : t === label; }); if (!b) return false; b.scrollIntoView({ block: "center" }); b.click(); return true; }, { label, starts });
  const openPlan = async (id) => { await page.goto(base + "?route=" + id, { waitUntil: "domcontentloaded", timeout: 180000 }); if (!(await waitFor(() => click("Plan"), 120000))) return false; const ok = await waitFor(async () => /trip plan/i.test(await text())); await click("Show more", true); await sleep(800); return ok; };
  const group = '[aria-label="Versions of this plan"]';
  for (const p of plans) {
    console.log(p.id);
    must(await openPlan(p.id), "the Plan tab opens with a Trip plan");
    if (p.main) { must(!(await page.$(group)) && (await text()).includes(p.main.days[0].title), "its one plan is shown, with no version switch"); continue; }
    const labels = (await waitFor(async () => { const l = await page.$$eval(group + " button", (b) => b.map((x) => x.innerText.replace(/\s+/g, " "))); return l.length ? l : null; })) || [];
    must(labels.length === p.versions.length + 1 && /Usual plan/.test(labels[0]), "versions offered: " + labels.join(" | "));
    for (const v of p.versions) {
      await page.locator(group + " button", { hasText: v.name }).click(); await sleep(400);
      // A long plan folds behind Show more; the day cards stay in the page, so read textContent.
      const t = await page.evaluate(() => document.body.textContent), own = v.days.filter((d) => typeof d !== "string");
      must(t.includes(v.totalNote) && own.every((d) => t.includes(d.title) && t.includes(d.note)), v.name + ": its summary and all its days are shown");
      if (SHOTS && /eldorado|cleaver/.test(p.id)) { await page.locator(group).scrollIntoViewIfNeeded(); await page.evaluate((g) => window.scrollTo(0, document.querySelector(g).getBoundingClientRect().top + scrollY - 120), group); await sleep(300); await page.screenshot({ path: path.join(SHOTS, p.id + "-" + v.name.replace(/\W+/g, "-") + ".png") }); }
    }
  }
  const EL = "wa_eldorado_peak_east_ridge", want = plans.find((p) => p.id === EL).versions.find((v) => v.name === "Car to car");
  console.log("my own plan from a version (" + EL + ")");
  await openPlan(EL);
  must(await click("+ Plan your own itinerary"), "+ Plan your own itinerary is pressed"); await sleep(600);
  const t = await text(); must(/START FROM A SUGGESTED PLAN/i.test(t) && !/Medium pace/.test(t), "the builder offers the real versions, not multiplied hours");
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "builder.png") });
  must(await click("Car to car", true), "Car to car is picked"); await sleep(400);
  must((await page.inputValue('[aria-label="Day title"]')) === want.days[0].title, "its day fills the editor");
  must(await click("Save my plan"), "Save my plan is pressed");
  const row = await waitFor(async () => (await (await fetch(`${SUPABASE_URL}/rest/v1/user_itineraries?route_id=eq.${EL}&select=itinerary`, { headers: { apikey: anonKey(), Authorization: "Bearer " + fixture.session.access_token } })).json())[0]);
  const d = row && row.itinerary.days[0];
  must(d && row.itinerary.days.length === 1 && ["title", "hours", "gainFt", "lossFt", "miles", "packLb", "note"].every((k) => d[k] === want.days[0][k]) && d.schedule.length === want.days[0].schedule.length, "the saved row holds every figure of the version");
  await openPlan(EL); must(await waitFor(async () => (await text()).includes("Edit my plan")), "after a reload the climb still has my plan");
  await page.evaluate(() => { const b = [...document.querySelectorAll('[aria-label="Primary"] button,[aria-label="Primary"] [role="button"]')].find((e) => (e.textContent || "").trim().startsWith("Logbook")); if (b) b.click(); }); await sleep(1500); await click("Saved"); await sleep(800);
  await click("Itineraries", true);
  must(await waitFor(async () => /my itineraries\s+East Ridge \(Inspiration Glacier\)\s+1 day/i.test(await text())), "Logbook > Saved lists it");
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "logbook.png") });
  must(!errors.length, "no page errors" + (errors.length ? ": " + errors[0] : ""));
} catch (e) { bad++; console.error("ERROR " + (e && e.stack || e)); } finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (fixture) { const left = await fixture.cleanup().catch((e) => ["cleanup threw: " + e]); console.log(left.length ? "LEAKED: " + left.join(", ") : "fixture torn down, nothing left behind"); if (left.length) bad++; }
}
console.log(`${n - bad}/${n} ok`); process.exit(bad ? 1 : 0);
