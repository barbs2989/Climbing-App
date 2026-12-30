// A CREW THAT INVITED MORE CLIMBERS THAN IT HAS SPOTS, in the real app (0703, owner 2026-12-30): Olive's crew of three
// invites Avery, Blake and Casey for two spots. Avery and Blake say yes; Casey's invite closes and Casey is told.
//   node scripts/oneoff/walk-crew-full.mjs [--dist <built app>] [--anyway]
// Set up as scripts/oneoff/walk-crew-three-climbers.mjs is: a built app, the service key, a DB slot, throwaway accounts
// removed in `finally`.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { SUPABASE_URL, anonKey, requireServiceKey } from "../lib/supabase-env.mjs";
import { POLICY_VERSION } from "../../lib/policy.js";

const ANON = anonKey(), SERVICE = requireServiceKey(), ROUTE = "wa_forbidden_peak_west_ridge";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const di = process.argv.indexOf("--dist"), DIST = path.resolve(di > 0 ? process.argv[di + 1] : path.join(ROOT, "dist"));
const PORT = 5600 + Math.floor(Math.random() * 300), base = `http://127.0.0.1:${PORT}/Climbing-App/`;
let fail = 0;
const ok = (label, cond, detail) => { console.log(`${cond ? "  ok  " : "FAIL  "}${label}${cond || !detail ? "" : `  -- ${detail}`}`); if (!cond) fail++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const call = async (p, init = {}, key = SERVICE) => {
  const r = await fetch(SUPABASE_URL + p, { ...init, headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", Prefer: "return=representation" } });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text };
};
const rows = async (p) => { const r = await call("/rest/v1/" + p); if (!Array.isArray(r.json)) throw new Error(p + " " + r.text.slice(0, 160)); return r.json; };
const put = async (t, b, method = "POST") => { const r = await call("/rest/v1/" + t, { method, body: JSON.stringify(b) }); if (r.status >= 300) throw new Error(t + " " + r.text.slice(0, 200)); return r.json; };

const users = {}, pages = {}, errs = [];
async function makeUser(tag) {
  const email = `qa-crew-${tag.toLowerCase()}-${randomBytes(5).toString("hex")}@climbmatch-qa.invalid`, password = "Qa!" + randomBytes(12).toString("hex") + "Aa1";
  const r = await call("/auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name: tag + " Walker", terms_version: POLICY_VERSION } }) });
  if (!r.json || !r.json.id) throw new Error("create " + tag + " " + r.status);
  users[tag] = { id: r.json.id };
  const t = await call("/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email, password }) }, ANON);
  if (!t.json || !t.json.access_token) throw new Error("sign in " + tag + " " + t.status);
  users[tag].session = t.json;
  await put("profiles?id=eq." + r.json.id, { username: tag.toLowerCase() + "_" + r.json.id.slice(0, 6), location: "Bellingham, WA", disciplines: ["alpine", "trad"], trad_grade: "5.9", bio: "Walk account.", discoverable: false, show_on_ranks: false, show_name: true }, "PATCH");
}
let server, browser;
async function open(tag) {
  if (pages[tag]) await pages[tag].context().close().catch(() => {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = pages[tag] = await ctx.newPage(); page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => errs.push(tag + " " + e.message.slice(0, 200)));
  // The "Get a buzz" card is snoozed as a climber who tapped Not now would have it; it sits over the bottom of any screen.
  await page.addInitScript(([k, v]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, v); } catch {} }, [STORAGE_KEY, JSON.stringify(sessionForStorage(users[tag].session))]);
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.getByRole("button", { name: /^Crews/ }).last().click({ timeout: 90000 });
}
const notNow = (n) => pages[n].getByRole("button", { name: "Not now" }).click({ timeout: 2500 }).catch(() => {});
const tap = (n, name) => pages[n].getByRole("button", typeof name === "string" ? { name, exact: true } : { name }).last().click();
const sees = async (n, t, ms = 20000) => { try { await pages[n].getByText(t).last().waitFor({ state: "visible", timeout: ms }); return true; } catch { return false; } };
const text = async (n) => (await pages[n].evaluate(() => document.body.innerText)).replace(/\n+/g, " | ");
const step = (n, k) => pages[n].locator(`[data-crew-step="${k}"]`).click();
const sheet = (n) => pages[n].getByRole("dialog").last();
const bell = async (n) => { /* the bell is on Home only (#4864) */ await pages[n].getByRole("button", { name: /^Home/ }).last().click(); await pages[n].getByRole("button", { name: /^Notifications/ }).first().click(); };

try {
  assertQuietBox("walk-crew-full.mjs");
  const built = (fs.readFileSync(path.join(DIST, "index.html"), "utf8").match(/assets\/index-[^"]+\.js/) || [])[0];
  server = spawn(NPX, [...NPX_PRE, "vite", "preview", "--outDir", DIST, "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
  let served = ""; for (let i = 0; i < 60 && !served; i++) { served = await fetch(base).then((r) => r.text()).catch(() => ""); if (!served) await wait(500); }
  if (!built || !served.includes(built)) throw new Error("the page on port " + PORT + " is not the build in " + DIST);
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  for (const r of await Promise.allSettled(["Olive", "Avery", "Blake", "Casey"].map(makeUser))) if (r.status === "rejected") throw r.reason;
  const [O, A, B, Cy] = ["Olive", "Avery", "Blake", "Casey"].map((t) => users[t].id);
  const shot = (n, f) => pages[n].screenshot({ path: path.join(process.env.CLAUDE_JOB_DIR || "/tmp", "tmp", "full-" + f + ".png") }).catch(() => {});
  for (const u of [A, B, Cy]) await put("connections", { requester: O, addressee: u, status: "accepted" });
  const day = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
  const [crew] = await put("crews", { route_id: ROUTE, created_by: O, cap: 3, private: true, dates: [day] });
  const roster = async () => (await rows(`crew_members?crew_id=eq.${crew.id}&select=status`)).map((r) => r.status).sort().join(",");

  console.log("\n1. Three friends for two spots");
  await open("Olive"); await step("Olive", "crew");
  ok("the picker says how it works", await sees("Olive", /2 spots left\. You can invite more climbers than that: the first to say yes are in/));
  await tap("Olive", "Select all"); await shot("Olive", "picker"); await tap("Olive", "Invite 3 friends");
  await wait(4000); ok("all three invites are stored", (await roster()) === "confirmed,invited,invited,invited", await roster());
  await tap("Olive", "✓ Done"); ok("the card counts spots, not invites", await sees("Olive", /1 of 3 in · 2 spots left · 3 invited/), (await text("Olive")).slice(0, 600)); await shot("Olive", "card");

  console.log("\n2. The first two to say yes");
  await Promise.all(["Avery", "Blake", "Casey"].map(open));
  // straight to Requests, as the phone notification opens it
  for (const n of ["Avery", "Blake", "Casey"]) await pages[n].goto(base + "?push=requests", { waitUntil: "domcontentloaded" });
  ok("Casey sees how many spots are left", await sees("Casey", /2 spots left/), (await text("Casey")).slice(0, 500)); await shot("Casey", "invite");
  await tap("Avery", /Accept/); await wait(3000); await tap("Blake", /Accept/); await wait(4000);
  ok("the crew is the three who are in", (await roster()) === "confirmed,confirmed,confirmed", await roster());
  ok("Olive's open card says so", await sees("Olive", /3 of 3 in · crew full/), (await text("Olive")).slice(0, 600)); await shot("Olive", "full");

  console.log("\n3. Casey");
  const late = pages.Casey.getByRole("button", { name: /Accept/ });
  if (await late.count()) { await late.last().click().catch(() => {}); ok("a late yes is told why", await sees("Casey", /That invite is closed|crew filled up/)); }
  else console.log("      (the invite had already left Casey's open screen)");
  await open("Casey"); await bell("Casey");
  ok("the bell says the crew filled", await sees("Casey", /The West Ridge crew is full/), (await text("Casey")).slice(0, 500)); await shot("Casey", "bell");
  await open("Olive"); await bell("Olive"); ok("and Olive hears one invite closed", await sees("Olive", /Your West Ridge crew is full/));
  for (const n of Object.keys(pages)) ok(n + ": nothing reads undefined / NaN / [object Object]", !/undefined|NaN|\[object Object\]/.test(await text(n)));
  ok("no page crashed", errs.length === 0, errs.join(" ; "));
} catch (e) {
  fail++; console.log("STOPPED  " + String(e.message).slice(0, 700));
  for (const [n, p] of Object.entries(pages)) { const f = path.join(process.env.CLAUDE_JOB_DIR || "/tmp", `walk-full-${n}.png`); await p.screenshot({ path: f }).then(() => console.log("  " + f), () => {}); }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  const ids = Object.values(users).map((u) => u.id);
  if (ids.length) {
    await call(`/rest/v1/crews?created_by=in.(${ids})`, { method: "DELETE" });
    for (const id of ids) await call("/auth/v1/admin/users/" + id, { method: "DELETE" });
    const left = (await rows(`profiles?id=in.(${ids})&select=id`)).length + (await rows(`crews?created_by=in.(${ids})&select=id`)).length;
    ok("cleanup: every account and crew is gone", left === 0, String(left));
  }
  console.log(fail ? `\n${fail} failed` : "\nall passed"); process.exit(fail ? 1 : 0);
}
