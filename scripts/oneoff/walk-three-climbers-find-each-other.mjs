// THREE (AND A FOURTH) REAL CLIMBERS FIND EACH OTHER, by taps, each on their own phone (owner note, 2026-12-24: "go
// through a real climber and test out trying to find partners and crews"). Riley organises, Sam is found and invited, Toni
// finds the crew and is let in, Uma finds it and is turned down. It asks what each of them is TOLD after the other's answer,
// which is where the first walk found the gaps (0681, crewMayInvite).
//
//   node scripts/oneoff/walk-three-climbers-find-each-other.mjs [shotDir]
//
// Local vite, throwaway accounts on the reserved .invalid domain, listed at Index (WA) while it runs, all removed at the
// end and counted. Needs the service key and a DB slot. Taps only the walk's own accounts, never a real climber's card.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { SUPABASE_URL, anonKey, requireServiceKey } from "../lib/supabase-env.mjs";
import { POLICY_VERSION } from "../../lib/policy.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.argv[2] || null;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const ANON = anonKey(), SVC = requireServiceKey(), PORT = 5463, base = `http://127.0.0.1:${PORT}/Climbing-App/`;
const AREA = "wa_index";
let fail = 0;
const ok = (label, cond, detail) => { console.log(`${cond ? "  ok  " : "FAIL  "}${label}${cond || !detail ? "" : "  -- " + String(detail).replace(/\s+/g, " ").slice(0, 400)}`); if (!cond) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const call = async (url, key, jwt, init = {}) => { const r = await fetch(SUPABASE_URL + url, { ...init, headers: { apikey: key, Authorization: "Bearer " + jwt, "Content-Type": "application/json", ...(init.headers || {}) } }); const t = await r.text(); let json = null; try { json = t ? JSON.parse(t) : null; } catch { json = t; } return { status: r.status, json }; };
const svc = (p, init = {}) => call("/rest/v1/" + p, SVC, SVC, { ...init, headers: { Prefer: "return=representation", ...(init.headers || {}) } });
const post = (b) => ({ method: "POST", body: JSON.stringify(b) });
const must = (r, what) => { if (r.status >= 300) throw new Error(`${what} (${r.status}) ${JSON.stringify(r.json).slice(0, 200)}`); return r.json; };
const day = (n) => { const x = new Date(Date.now() + n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };

const made = [], U = {}, P = {}, errs = [];
let server, browser;
async function makeUser(tag, name, listed) {
  const stamp = randomBytes(4).toString("hex"), email = `ui-find${tag}-${stamp}@climbmatch-qa.invalid`, password = `Qa!${randomBytes(12).toString("hex")}Aa1`;
  const u = must(await call("/auth/v1/admin/users", SVC, SVC, post({ email, password, email_confirm: true, user_metadata: { name, terms_version: POLICY_VERSION } })), "create " + tag);
  made.push(u.id);
  const session = must(await call("/auth/v1/token?grant_type=password", ANON, ANON, post({ email, password })), "sign in " + tag);
  const mine = (p, init) => call("/rest/v1/" + p, ANON, session.access_token, { ...init, headers: { Prefer: "return=minimal" } });
  must(await mine("profiles?id=eq." + u.id, { method: "PATCH", body: JSON.stringify({ name, username: `${tag}_${stamp}`, show_name: true, disciplines: ["trad", "sport"], trad_grade: "5.10a", sport_grade: "5.10b", location: "Seattle, WA", bio: "Test climber, deleted after the run." }) }), "profile " + tag);
  if (listed) must(await mine("partner_areas", post({ user_id: u.id, area_id: AREA, disciplines: ["trad", "sport"] })), "listing " + tag);
  U[tag] = { id: u.id, session };
}
async function phone(tag) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = P[tag] = await ctx.newPage(); p.setDefaultTimeout(30000);
  p.on("pageerror", (e) => errs.push(tag + ": " + e.message.slice(0, 200)));
  p.on("response", (r) => { if (r.url().includes("/rest/v1/crew") && r.status() >= 400) errs.push(`${tag}: ${r.status()} ${r.request().method()} ${r.url().split("/rest/v1/")[1].slice(0, 80)}`); });
  await p.addInitScript(([k, v]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, v); } catch { /* no storage */ } }, [STORAGE_KEY, JSON.stringify(sessionForStorage(U[tag].session))]);
  await p.goto(base, { waitUntil: "domcontentloaded", timeout: 180000 });
  await p.getByRole("button", { name: "Crews", exact: true }).last().waitFor({ timeout: 180000 });
}
const btn = (t, name) => P[t].getByRole("button", { name, exact: typeof name === "string" });
const text = (t) => P[t].evaluate(() => { const d = [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].pop(); return d ? d.innerText : (document.getElementById("appscroll")?.innerText || document.body.innerText); });
const waitText = async (t, re, ms = 40000) => { const end = Date.now() + ms; let s = ""; while (Date.now() < end) { s = await text(t); if (re.test(s)) return true; await sleep(500); } return false; };
const shot = (t, n) => (OUT ? P[t].screenshot({ path: path.join(OUT, `${n}.png`) }).catch(() => {}) : null);
const quiet = (t) => btn(t, "Not now").click({ timeout: 1500 }).catch(() => {});   // the phone-notifications offer
const findAtIndex = async (t) => {
  await btn(t, "Crews").last().click(); await btn(t, "Find").first().click(); await btn(t, "By Area").click();
  const box = P[t].getByLabel("Search for a crag, canyon or range");
  if (await box.isVisible({ timeout: 5000 }).catch(() => false)) { await box.fill("Index"); await btn(t, /^Index · .*Skykomish/).first().click(); }
  await waitText(t, /climbers in index/i);
};
const bell = async (t) => { await P[t].reload({ waitUntil: "domcontentloaded" }); await btn(t, /^Notifications/).first().click({ timeout: 120000 }); await sleep(6000); };

try {
  server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
  for (const [tag, name, listed] of [["riley", "Riley Walker", false], ["sam", "Sam Walker", true], ["toni", "Toni Walker", false], ["uma", "Uma Walker", true]]) await makeUser(tag, name, listed);
  for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await sleep(1000); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  await phone("riley"); await Promise.all([phone("sam"), phone("toni"), phone("uma")]);

  const t0 = Date.now();
  console.log("\n1. Riley finds Sam at Index and starts a session with them");
  await findAtIndex("riley");
  ok("Sam's card offers a session at Index itself", await waitText("riley", /Sam Walker/) );
  const card = P.riley.locator('[data-partner-start], button').filter({ hasText: "Plan a session at Index" });
  const at = await P.riley.evaluate(() => { const bs = [...document.querySelectorAll("button")].filter((b) => /^Plan a session at Index$/.test(b.innerText.trim())); return bs.findIndex((b) => { let e = b; while (e && !/Walker/.test(e.innerText)) e = e.parentElement; return e && /Sam Walker/.test(e.innerText) && !/Uma Walker/.test(e.innerText); }); });
  if (at < 0) throw new Error("Sam's card has no session button");
  await card.nth(at).click();
  await P.riley.getByLabel("Session day").fill(day(-3));
  ok("a day already gone is refused, with a reason", /has passed/.test(await text("riley")) && await btn("riley", "Start the crew and invite").isDisabled());
  await P.riley.getByLabel("Session day").fill(day(9)); await btn("riley", "Trad").last().click(); await btn("riley", "Start the crew and invite").click();
  ok("the crew opens, waiting on Sam", await waitText("riley", /Waiting on Sam to accept/));
  ok("Riley is not asked to confirm the day they picked", await waitText("riley", /you can make it/) && !/waiting on you/.test(await text("riley")), await text("riley"));
  await quiet("riley"); await shot("riley", "1-riley-crew");
  let crew = null; for (let i = 0; i < 20 && !crew; i++) { crew = (must(await svc(`crews?created_by=eq.${U.riley.id}&select=id,crew_day_acks(user_id)`), "crew")[0]) || null; if (crew && !crew.crew_day_acks.length) crew = null; if (!crew) await sleep(1000); }
  ok("...and the database holds that yes", !!crew);

  console.log("\n2. Sam answers the invite");
  await bell("sam"); await P.sam.getByText(/invited you onto/).last().click();
  ok("the invite says what the session is", await waitText("sam", /wants you on their crew for Index[\s\S]*Trad/), await text("sam"));
  await shot("sam", "2-sam-invite");
  await P.sam.getByText("Riley Walker").first().click();
  ok("Sam can open who is asking", await waitText("sam", /Riley Walker[\s\S]*HARDEST GRADES/i), await text("sam"));
  await P.sam.getByRole("dialog").last().getByRole("button", { name: "Close" }).click();
  await btn("sam", /Accept/).first().click();
  ok("the only thing left is Sam's own day", await waitText("sam", /1 day proposed · waiting on you(?! and)/), await text("sam"));

  console.log(`      (${Math.round((Date.now() - t0) / 1000)} s after the phones opened)`);
  console.log("\n3. Toni asks to join and is let in; Uma asks and is turned down");
  for (const t of ["toni", "uma"]) { await findAtIndex(t); await btn(t, "Request to join crew").first().click(); ok(`${t}: asked`, await waitText(t, /Requested/)); }
  await P.riley.reload({ waitUntil: "domcontentloaded" }); await btn("riley", "Crews").last().click({ timeout: 120000 });
  await btn("riley", /requests? .*waiting on you|Review/).first().click(); await waitText("riley", /Toni Walker[\s\S]*Uma Walker|Uma Walker[\s\S]*Toni Walker/);
  const answer = async (who, name) => { const i = await P.riley.evaluate(([who, name]) => { const bs = [...document.querySelectorAll("button")].filter((b) => b.innerText.trim().endsWith(name)); return bs.findIndex((b) => b.parentElement.parentElement.innerText.includes(who)); }, [who, name]); if (i < 0) throw new Error("no " + name + " for " + who); await P.riley.locator("button").filter({ hasText: new RegExp(name + "$") }).nth(i).click(); await sleep(3000); };
  await answer("Toni Walker", "Accept"); await answer("Uma Walker", "Decline");
  await bell("toni"); ok("Toni is told they are in", /You’re in the Index crew/.test(await text("toni")), await text("toni")); await shot("toni", "3-toni-bell");
  await P.toni.getByText(/You’re in the Index crew/).last().click(); ok("...and the tap opens the crew", await waitText("toni", /crew session at[\s\S]*Index/i), await text("toni"));
  await bell("uma"); ok("Uma is told there was no spot", /didn’t get a spot on the Index crew/.test(await text("uma")), await text("uma")); await shot("uma", "3-uma-bell");
  await P.uma.getByText(/didn’t get a spot/).last().click(); ok("...and the tap opens Find", await waitText("uma", /search by/i), await text("uma"));

  console.log("\n4. Only the organizer is offered an invite");
  await findAtIndex("toni");
  ok("Toni, a member, sees Uma's card", await waitText("toni", /Uma Walker[\s\S]*Plan a session at Index/), await text("toni")); await sleep(4000);
  ok("...with no '+ Invite Uma to Index'", !/\+ Invite Uma to Index/.test(await text("toni")));
  await findAtIndex("riley");
  ok("Riley, the organizer, does (control)", await waitText("riley", /\+ Invite Uma to Index/), await text("riley"));
  await btn("riley", "+ Invite Uma to Index").click(); await btn("riley", /^Send/).last().click(); await sleep(3000);

  console.log("\n5. Uma declines, and Riley hears it");
  await bell("uma"); await P.uma.getByText(/invited you onto/).last().click(); await btn("uma", "Decline").first().click(); await waitText("uma", /No crew invites/);
  await bell("riley"); ok("Riley is told Uma can't join", /Uma Walker can’t join your Index crew/.test(await text("riley")), await text("riley")); await shot("riley", "5-riley-bell");

  ok("no page error and no refused crew write", !errs.length, errs.join(" | "));
} catch (e) {
  fail++; console.log("FAIL  the walk stopped: " + e.message.slice(0, 400));
  if (made.length) console.log("      listed: " + JSON.stringify((await svc(`crew_listings?created_by=in.(${made})&select=id,area_id,dates,cap`)).json).slice(0, 400));
  for (const t in P) { const x = await text(t).catch(() => ""); const at = x.search(/open crews/i); console.log(`      ${t}: ${x.slice(at < 0 ? 0 : at, (at < 0 ? 0 : at) + 350).replace(/\s+/g, " ")}`); }
  for (const t in P) await P[t].screenshot({ path: path.join(OUT || process.env.CLAUDE_JOB_DIR || "/tmp", `stopped-${t}.png`) }).catch(() => {});
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (made.length) {
    await svc(`crews?created_by=in.(${made})`, { method: "DELETE" });
    for (const id of made) await call("/auth/v1/admin/users/" + id, SVC, SVC, { method: "DELETE" });
    const left = [await svc(`profiles?id=in.(${made})&select=id`), await svc(`crews?created_by=in.(${made})&select=id`), await svc(`user_notices?user_id=in.(${made})&select=id`)];
    ok("cleanup: no account, crew or notice left", left.every((r) => Array.isArray(r.json) && !r.json.length), JSON.stringify(left.map((r) => r.json)));
  }
}
console.log(fail ? `\n${fail} FAILED` : "\nall passed"); process.exit(fail ? 1 : 0);
