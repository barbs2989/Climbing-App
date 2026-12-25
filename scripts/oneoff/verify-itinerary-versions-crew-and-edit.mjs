// Browser proof for the two places verify-itinerary-versions.mjs does not reach (owner, 2026-12-25), run by hand against a
// served app (default the live site; BASE_URL=<address> for another):
//   1. CREW CARD: a crew on Eldorado's East Ridge is offered the climb's versions; picking one stores it, it survives a
//      reload, and it can be replaced by another version.
//   2. TRIP-PLAN EDIT: an edit sent from the route page carries the climb's other versions along (an approval replaces the
//      whole column), waits for review, and leaves the route itself untouched.
// One temporary signed-in account does both; the fixture deletes it, its crew and its waiting edit at the end.
import { chromium } from "playwright-core";
import path from "node:path";
import { createFixture, sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { SUPABASE_URL, headers, requireServiceKey, patchRow } from "../lib/supabase-env.mjs";

const EL = "wa_eldorado_peak_east_ridge", NAME = "East Ridge (Inspiration Glacier)";
const base = process.env.BASE_URL || "https://barbs2989.github.io/Climbing-App/", SHOTS = process.env.SHOT_DIR, key = requireServiceKey();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const canon = (v) => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x);
const db = async (q) => { const r = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, { headers: headers(key) }); if (!r.ok) throw new Error(q + " -> " + r.status); return r.json(); };
async function waitFor(fn, ms = 45000) { const t = Date.now(); for (;;) { const v = await fn().catch(() => null); if (v || Date.now() - t > ms) return v; await sleep(500); } }
let bad = 0, n = 0, fixture = null, browser = null;
const must = (c, m) => { n++; console.log(`  ${c ? "ok   " : "FAIL "} ${m}`); if (!c) bad++; };
try {
  const before = (await db(`routes?id=eq.${EL}&select=itinerary`))[0].itinerary;
  const names = before.versions.map((v) => v.name);
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  fixture = await createFixture(console.log);
  await patchRow("crews", fixture.crew.id, { route_id: EL, itinerary: null, itinerary_by: null });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(([k, v]) => { try { localStorage.setItem(k, v); } catch { /* storage off */ } }, [STORAGE_KEY, JSON.stringify(sessionForStorage(fixture.session))]);
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(45000); page.on("pageerror", (e) => errors.push(String(e)));
  const shot = (name) => SHOTS ? page.screenshot({ path: path.join(SHOTS, name + ".png") }) : null;
  const click = (label, starts, scope) => page.evaluate(({ label, starts, scope }) => { const root = scope ? [...document.querySelectorAll(scope)].pop() : document; const b = root && [...root.querySelectorAll('button,[role="button"]')].find((e) => { const t = (e.textContent || "").trim(); return starts ? t.startsWith(label) : t === label; }); if (!b) return false; b.scrollIntoView({ block: "center" }); b.click(); return true; }, { label, starts, scope });
  const DLG = "[role=dialog]", dlg = () => page.evaluate((s) => { const d = [...document.querySelectorAll(s)].pop(); return d ? d.innerText : ""; }, DLG);
  const buttons = () => page.evaluate((s) => [...([...document.querySelectorAll(s)].pop() || document).querySelectorAll("button")].map((b) => b.textContent.trim()), DLG);
  const openCrew = async () => {
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await waitFor(() => page.evaluate(() => { const b = [...document.querySelectorAll('[aria-label="Primary"] button')].find((e) => e.textContent.trim().startsWith("Crews")); if (!b) return false; b.click(); return true; }));
    const rows = page.locator("button", { hasText: "Itinerary & float plan" });
    if (!(await waitFor(async () => (await page.evaluate(() => document.body.innerText)).includes("East Ridge") && (await rows.count()) > 0))) return false;
    for (let i = 0; i < await rows.count(); i++) { await rows.nth(i).evaluate((b) => b.click()); await sleep(900); if ((await dlg()).includes(NAME)) return true; await page.keyboard.press("Escape"); await sleep(500); }
    return false;
  };
  const crewPlan = async () => (await db(`crews?id=eq.${fixture.crew.id}&select=itinerary,itinerary_by`))[0];
  const stored = (v) => waitFor(async () => { const c = await crewPlan(); return c.itinerary && canon(c.itinerary.days) === canon(v.days) ? c : null; }, 20000);

  console.log("1. crew card");
  const opened = await openCrew(); if (!opened) await shot("crew-not-open"); must(opened, "the Eldorado crew's Itinerary & float plan sheet opens");
  must(await click("Import from plan", false, DLG) || await click("Import from plan", true, DLG), "Import from plan is pressed"); await sleep(500);
  const offered = await buttons(); await shot("crew-pick");
  must(["Usual plan", ...names].every((x) => offered.some((b) => b.startsWith(x))) && !offered.some((b) => /pace/.test(b)), "it offers " + ["Usual plan", ...names].join(", ") + ", and no multiplied paces");
  const two = before.versions.find((v) => v.name === "Summit and out"), one = before.versions.find((v) => v.name === "Car to car");
  must(await click("Summit and out", true, DLG), "Summit and out is picked");
  const c1 = await stored(two); must(c1 && c1.itinerary_by === fixture.owner.id && !c1.itinerary.versions, "the crew's stored plan is that version's two days, shared by me");
  must(await openCrew() && (await waitFor(async () => { const t = await dlg(); return two.days.every((d) => t.includes(d.title)); })), "after a reload the card shows both days"); await shot("crew-plan");
  must(await click("Change", false, DLG), "Change is pressed"); await sleep(400);
  must(await click("Car to car", true, DLG) && !!(await stored(one)), "it is replaced by Car to car, and stored");

  console.log("2. trip-plan edit");
  await page.goto(base + "?route=" + EL, { waitUntil: "domcontentloaded" });
  await waitFor(() => click("Plan"));
  must(await waitFor(() => page.evaluate(() => /trip plan/i.test(document.body.innerText))), "the Plan tab opens");
  const sheet = await waitFor(async () => { if (await page.$("#sf-section-itinerary")) return true; await page.evaluate(() => { const b = [...document.querySelectorAll("button")].filter((e) => /^(Edit|Add)$/.test(e.textContent.trim())).pop(); if (b) b.click(); }); await sleep(800); return !!(await page.$("#sf-section-itinerary")); });
  must(sheet, "Add or fix info opens, with a Trip plan row");
  if (!(await page.$('#sf-section-itinerary [aria-label="Day title"]'))) await page.locator('#sf-section-itinerary [aria-expanded]').first().click();
  await page.fill('#sf-section-itinerary [aria-label="Day title"]', "TEST edit, please ignore");
  await page.fill('#sf-section-itinerary [aria-label="Hours"]', "9");
  await sleep(300); await shot("edit-filled");
  if (await page.$('[aria-label="Why (required)"]')) await page.fill('[aria-label="Why (required)"]', "Automated test, removed within a minute");
  const send = (await buttons()).filter((b) => /^(Send|Submit)/.test(b)).pop();
  must(!!send && await click(send, false, DLG), "the edit is sent (" + send + ")");
  must(await waitFor(async () => /sent for review/.test(await dlg())), "the app says it was sent for review"); await shot("edit-sent");
  const row = await waitFor(async () => (await db(`contributions?contributor=eq.${fixture.owner.id}&route_id=eq.${EL}&select=*`)).find((r) => JSON.stringify(r).includes("TEST edit")));
  const find = (v) => { if (typeof v === "string") { try { v = JSON.parse(v); } catch { return null; } } if (!v || typeof v !== "object") return null; if (Array.isArray(v.days)) return v; for (const x of Object.values(v)) { const f = find(x); if (f) return f; } return null; };
  const sent = row && find(row.value);
  must(row && row.status === "pending", "it is stored as " + (row && row.status));
  must(sent && sent.days.length === 1 && sent.days[0].title === "TEST edit, please ignore" && canon(sent.versions) === canon(before.versions), "it holds the new day and every other version, unchanged");
  must(canon((await db(`routes?id=eq.${EL}&select=itinerary`))[0].itinerary) === canon(before), "the route's own plan is untouched while the edit waits");
  must(!errors.length, "no page errors" + (errors.length ? ": " + errors[0] : ""));
} catch (e) { bad++; console.error("ERROR " + (e && e.stack || e)); } finally {
  if (browser) await browser.close().catch(() => {});
  if (fixture) {
    const uid = fixture.owner.id, left = await fixture.cleanup().catch((e) => ["cleanup threw: " + e]);
    const rows = await db(`contributions?contributor=eq.${uid}&select=id`).catch(() => ["unread"]);
    if (left.length || rows.length) { bad++; console.log("LEAKED: " + left.join(", ") + " · " + rows.length + " edit(s)"); } else console.log("fixture torn down; the test edit is gone");
  }
}
console.log(`${n - bad}/${n} ok`); process.exit(bad ? 1 : 0);
