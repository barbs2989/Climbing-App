// CREWS › MINE, driven in the real app by THREE signed-in climbers on one objective (owner note, 2026-12-24): Olive
// organizes, Avery is her friend, Blake is not. Each phone stays open the whole time, because most of what broke was one
// climber's change not reaching the others. What 0682 fixed is asserted, screen first and then the row behind it.
//
//   node scripts/oneoff/walk-crew-three-climbers.mjs [--dist <built app>] [--anyway]
//
// Serves a BUILT app (npx vite build --outDir <dir>; default dist/) on its own port and checks the page is that build: the
// first run of this walk was answered by another session's dev server on the same port. Needs the service key and a DB
// slot. Throwaway accounts on the reserved .invalid domain, removed in `finally`.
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

async function answer(n, risk) {
  const p = pages[n];
  await tap(n, /Open the checklist/); await tap(n, "Open the safety plan"); await tap(n, "Answer the questions");
  await p.getByText(risk, { exact: true }).last().click(); await tap(n, "Continue →");
  for (const [s, a] of [[2, "Great shape — well within my fitness"], [3, "Yes — all checked and ready"], [4, "Climbed this or very similar before"], [5, "Speak up immediately and directly"]]) {
    await p.getByText("Step " + s + " of 5").waitFor(); await p.getByText(a, { exact: true }).click(); await tap(n, s < 5 ? "Next →" : "Submit & View Alignment");
  }
  await p.getByText("Your questionnaire is complete").waitFor();
}

try {
  assertQuietBox("walk-crew-three-climbers.mjs");
  const built = (fs.readFileSync(path.join(DIST, "index.html"), "utf8").match(/assets\/index-[^"]+\.js/) || [])[0];
  server = spawn(NPX, [...NPX_PRE, "vite", "preview", "--outDir", DIST, "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
  let served = ""; for (let i = 0; i < 60 && !served; i++) { served = await fetch(base).then((r) => r.text()).catch(() => ""); if (!served) await wait(500); }
  if (!built || !served.includes(built)) throw new Error("the page on port " + PORT + " is not the build in " + DIST);
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  for (const r of await Promise.allSettled(["Olive", "Avery", "Blake"].map(makeUser))) if (r.status === "rejected") throw r.reason;
  const [O, A, B] = ["Olive", "Avery", "Blake"].map((t) => users[t].id);
  const notice = (u, kind) => rows(`user_notices?user_id=eq.${u}&kind=eq.${kind}&select=title,body,link`);
  await put("connections", { requester: O, addressee: A, status: "accepted" });
  const day = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);

  console.log("\n1. A reminder reaches somebody who has not answered");
  const [crew] = await put("crews", { route_id: ROUTE, created_by: O, cap: 4, private: true, dates: [day], meet_place: "Boston Basin Trailhead", meet_time: "05:30" });
  await put("crew_members", [{ crew_id: crew.id, user_id: A, status: "confirmed", invited_by: O }, { crew_id: crew.id, user_id: B, status: "invited", invited_by: O }]);
  await put("crew_day_acks", [O, A].map((u) => ({ crew_id: crew.id, user_id: u, date: day })));
  await Promise.all(["Olive", "Avery", "Blake"].map(open));
  await step("Olive", "crew"); await sheet("Olive").locator('button[data-chip="status"]', { hasText: "Invited" }).click();
  await tap("Olive", "Send reminder");
  ok("Olive is told it was sent", await sees("Olive", /Reminder sent to Blake/), (await text("Olive")).slice(-200));
  ok("Blake has it", (await notice(B, "crew_reminder")).length === 1, JSON.stringify(await notice(B, "crew_reminder")));
  ok("nothing was posted in the crew chat, and no 'said hi' was ticked by it", (await rows(`crews_messages?crew_id=eq.${crew.id}&select=id`)).length === 0);
  await tap("Olive", /remind again/); ok("a second one the same day says so, and sends nothing", await sees("Olive", /Already reminded today/) && (await notice(B, "crew_reminder")).length === 1);
  await pages.Blake.reload(); await pages.Blake.getByRole("button", { name: /^Crews/ }).last().waitFor({ timeout: 60000 });
  await bell("Blake"); ok("Blake's bell shows it", await sees("Blake", /Olive Walker is waiting for your answer/));
  await pages.Blake.getByText(/is waiting for your answer/).last().click(); await tap("Blake", /Accept/);
  await tap("Olive", "✓ Done");
  ok("Olive's open card hears Blake accept", await sees("Olive", /3 of 4 in/));
  await put("crew_day_acks", { crew_id: crew.id, user_id: B, date: day });
  ok("and the day settle", await sees("Olive", /Locked in/));

  console.log("\n2. Ready means ready, on every phone");
  await tap("Olive", /^Crew chat/); await pages.Olive.getByPlaceholder("Message the crew…").fill("Hi both"); await pages.Olive.keyboard.press("Enter");
  ok("no 'Crew ready!' while the safety check is open", !(await sees("Olive", /Crew ready!/, 4000)));
  await notNow("Olive"); await pages.Olive.getByRole("button", { name: "Back", exact: true }).first().click();
  await answer("Avery", "Conservative");
  ok("the availability box knows the day is agreed", await sees("Avery", /Your day is already agreed/) && !/No single slot works/.test(await text("Avery")));
  await answer("Olive", "Moderate"); await answer("Blake", "Moderate");
  ok("Avery's open safety page hears both answers", await sees("Avery", "Team Ready to Climb"), (await text("Avery")).slice(150, 700));
  for (const n of ["Avery", "Olive", "Blake"]) await tap(n, /mark me safety-ready/);
  const party = sees("Avery", /Crew ready!/, 15000);
  for (const n of ["Avery", "Olive", "Blake"]) ok(n + "'s card reads Ready without a reload", await sees(n, "Ready to climb"), ((await text(n)).match(/\d of 5 done[^|]*/) || [""])[0]);
  console.log("      (celebration on Avery's phone: " + (await party) + "; it needs her chat loaded)");

  console.log("\n3. Somebody leaves");
  await put(`crew_members?crew_id=eq.${crew.id}&user_id=eq.${B}`, { gear_extras: ["Light rack", "Ice axe"], gear_wanted: { "ice axe": 3 } }, "PATCH");
  await put(`crew_members?crew_id=eq.${crew.id}&user_id=eq.${A}`, { gear_claims: ["Light rack"] }, "PATCH");
  await step("Blake", "crew"); await tap("Blake", "Leave crew"); await pages.Blake.getByRole("alertdialog").getByRole("button", { name: "Leave crew" }).click();
  ok("Olive's card drops to two", await sees("Olive", /2 of 4 in/));
  ok("Olive and Avery are both told", (await notice(O, "crew_member_left")).length === 1 && (await notice(A, "crew_member_left")).length === 1);
  ok("Blake, who left, is not", (await notice(B, "crew_member_left")).length === 0 && (await notice(B, "crew_removed")).length === 0);
  await open("Olive"); await bell("Olive"); ok("Olive's bell names him", await sees("Olive", /Blake Walker left your West Ridge crew/), (await text("Olive")).slice(0, 400)); await open("Olive");
  ok("a quick tap on Crews after opening the app lands on Mine", await sees("Olive", /2 of 4 in/));
  await step("Olive", "gear");
  ok("the list keeps what Blake had added, and who is bringing it", await sees("Olive", /Bringing: Avery/) && await sees("Olive", /3 wanted/), (await text("Olive")).slice(-700));
  await tap("Olive", "✓ Done");

  console.log("\n4. The organizer disbands");
  await step("Olive", "crew"); await tap("Olive", "Leave crew"); await tap("Olive", "Leave and disband");
  ok("Avery's card goes", await sees("Avery", "You have no crews yet."));
  ok("and she is told", (await notice(A, "crew_disbanded")).length === 1 && (await notice(O, "crew_disbanded")).length === 0);
  await open("Avery"); await bell("Avery"); ok("in her bell, with the day", await sees("Avery", /The West Ridge crew was disbanded · /));

  console.log("\n5. After the climb: a tagged crewmate who is not a friend is asked");
  const past = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
  const [c2] = await put("crews", { route_id: ROUTE, created_by: O, cap: 4, private: true, dates: [past], meet_place: "Boston Basin Trailhead", meet_time: "05:30" });
  await put("crew_members", [A, B].map((u) => ({ crew_id: c2.id, user_id: u, status: "confirmed", invited_by: O })));
  await put("crew_day_acks", [O, A, B].map((u) => ({ crew_id: c2.id, user_id: u, date: past })));
  await put("climb_logs", { user_id: O, route_id: ROUTE, crew_id: c2.id, discipline: "alpine", date_climbed: past, tick_type: "Lead", partners: [A, B] });
  await open("Blake"); ok("Blake's card asks", await sees("Blake", /tagged you on West Ridge/, 40000));
  await pages.Blake.locator("button", { hasText: "I was there" }).first().click();
  ok("his answer is saved", await sees("Blake", /You climbed with Olive/) && (await rows(`climb_log_confirmations?partner_id=eq.${B}&select=verdict`)).some((r) => r.verdict === "confirmed"));
  await call(`/rest/v1/crews?id=eq.${c2.id}`, { method: "DELETE" });
  ok("a crew whose day has passed goes quietly", (await notice(A, "crew_disbanded")).length === 1);
  for (const n of Object.keys(pages)) ok(n + ": nothing reads undefined / NaN / [object Object]", !/undefined|NaN|\[object Object\]/.test(await text(n)));
  ok("no page crashed", errs.length === 0, errs.join(" ; "));
} catch (e) {
  fail++; console.log("STOPPED  " + String(e.message).slice(0, 700));
  for (const [n, p] of Object.entries(pages)) { const f = path.join(process.env.CLAUDE_JOB_DIR || "/tmp", `walk-crew-${n}.png`); await p.screenshot({ path: f }).then(() => console.log("  " + f), () => {}); }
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
