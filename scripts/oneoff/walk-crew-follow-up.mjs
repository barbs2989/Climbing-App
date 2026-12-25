#!/usr/bin/env node
// AFTER THE CLIMB, by taps, on two new climbers' phones (owner note, 2026-12-25: "Does the follow up work? Is it easy to
// keep in touch with your crews?"). Ana and Ben were on a crew yesterday and Ana logged it; Ben wrote in the crew chat.
// It asks what the first walk found missing: the chat still there once read, one reminder per climb, a way to write to
// the crew and to add a partner. walk-three-climbers-find-each-other.mjs is the half before the climb.
//
//   node scripts/oneoff/walk-crew-follow-up.mjs [shotDir] [--dist DIR]     (DIR: an existing vite build, else it builds one)
//
// Throwaway accounts on the reserved .invalid domain, removed at the end and counted. The climb is one nobody has saved
// and the log is friends-only, so no real climber hears of it. Needs the service key and a DB slot.
import { chromium } from "playwright-core";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { SUPABASE_URL, anonKey, requireServiceKey } from "../lib/supabase-env.mjs";
import { POLICY_VERSION } from "../../lib/policy.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const at = process.argv.indexOf("--dist"), given = at > 0 ? process.argv[at + 1] : null;
const OUT = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : null;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const DIST = given || fs.mkdtempSync(path.join(os.tmpdir(), "cm-followup-"));
const ANON = anonKey(), SVC = requireServiceKey(), PORT = 5900 + (process.pid % 90), base = `http://127.0.0.1:${PORT}/Climbing-App/`;
const ROUTE = "wa_spinnaker_peak_s_route", PLACE = "South Slopes Scramble";
let fail = 0;
const ok = (label, cond, detail) => { console.log(`${cond ? "  ok  " : "FAIL  "}${label}${cond || !detail ? "" : "  -- " + String(detail).replace(/\s+/g, " ").slice(0, 400)}`); if (!cond) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const call = async (url, key, init = {}) => { const r = await fetch(SUPABASE_URL + url, { ...init, headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", Prefer: "return=representation" } }); const t = await r.text(); let json = null; try { json = t ? JSON.parse(t) : null; } catch { json = t; } if (r.status >= 300) throw new Error(`${init.method || "GET"} ${url.slice(0, 60)}: ${r.status} ${t.slice(0, 200)}`); return json; };
const svc = (p, init) => call("/rest/v1/" + p, SVC, init), body = (method, b) => ({ method, body: JSON.stringify(b) });
const d = new Date(Date.now() - 864e5), YESTERDAY = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const made = [], U = {}, P = {}, errs = [];
let server, browser;
async function makeUser(tag, name) {
  const stamp = randomBytes(4).toString("hex"), email = `ui-follow${tag}-${stamp}@climbmatch-qa.invalid`, password = `Qa!${randomBytes(12).toString("hex")}Aa1`;
  const u = await call("/auth/v1/admin/users", SVC, body("POST", { email, password, email_confirm: true, user_metadata: { name, terms_version: POLICY_VERSION } }));
  made.push(u.id);
  await svc("profiles?id=eq." + u.id, body("PATCH", { name, username: `${tag}_${stamp}`, show_name: true, discoverable: false, disciplines: ["mountaineering"], location: "Bellingham, WA" }));
  U[tag] = { id: u.id, session: await call("/auth/v1/token?grant_type=password", ANON, body("POST", { email, password })) };
}
async function phone(tag) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const p = P[tag] = await ctx.newPage(); p.setDefaultTimeout(30000);
  p.on("pageerror", (e) => errs.push(tag + ": " + e.message.slice(0, 200)));
  await p.addInitScript(([k, v]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, v); } catch { /* no storage */ } }, [STORAGE_KEY, JSON.stringify(sessionForStorage(U[tag].session))]);
  await home(tag);
}
const home = async (t) => { await P[t].goto(base, { waitUntil: "domcontentloaded", timeout: 120000 }); await btn(t, /^Notifications/).first().waitFor({ timeout: 120000 }); };
const btn = (t, name) => P[t].getByRole("button", { name, exact: typeof name === "string" });
const text = (t) => P[t].evaluate(() => { const v = [...document.querySelectorAll('[role="dialog"]')].pop(); return v ? v.innerText : document.body.innerText; });
const waitText = async (t, re, ms = 25000) => { const end = Date.now() + ms; while (Date.now() < end) { if (re.test(await text(t))) return true; await sleep(400); } return false; };
const shot = (t, n) => (OUT ? P[t].screenshot({ path: path.join(OUT, `${n}.png`) }).catch(() => {}) : null);

try {
  if (!given) { const b = spawnSync(NPX, [...NPX_PRE, "vite", "build", "--outDir", DIST, "--emptyOutDir"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "true" } }); if (b.status) throw new Error("vite build: " + (b.stderr || "").slice(-400)); }
  const src = (fs.readFileSync(path.join(DIST, "index.html"), "utf8").match(/assets\/index-[^"]+\.js/) || [])[0];
  server = spawn(NPX, [...NPX_PRE, "vite", "preview", "--outDir", DIST, "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
  let up = ""; for (let i = 0; i < 60 && !up; i++) { try { up = await (await fetch(base)).text(); } catch { await sleep(500); } }
  // Another session's server on this port would answer too, and be walked in place of this build (it happened, 2026-12-25).
  if (!src || !up.includes(src)) throw new Error("the server on port " + PORT + " is not serving this build");
  await makeUser("ana", "Ana Walker"); await makeUser("ben", "Ben Walker");
  const back = new Date(Date.now() - 6 * 864e5).toISOString();
  const crew = (await svc("crews", body("POST", { created_by: U.ana.id, route_id: ROUTE, dates: [YESTERDAY], agreed_date: YESTERDAY, cap: 4, private: true, meet_place: "Trailhead", meet_time: "05:00" })))[0];
  await svc("crew_members", body("POST", { crew_id: crew.id, user_id: U.ben.id, status: "confirmed", invited_by: U.ana.id }));
  await svc("crew_members?crew_id=eq." + crew.id, body("PATCH", { joined_at: back, confirmed_at: back }));
  await svc("crew_day_acks", body("POST", [U.ana, U.ben].map((u) => ({ crew_id: crew.id, user_id: u.id, date: YESTERDAY }))));
  await svc("crews_messages", body("POST", { crew_id: crew.id, user_id: U.ben.id, body: "Great day, thanks Ana" }));
  await svc("climb_logs", body("POST", { user_id: U.ana.id, crew_id: crew.id, route_id: ROUTE, date_climbed: YESTERDAY, discipline: "mountaineering", tick_type: "Summit", stars: 4, partners: [U.ben.id], trip_report_visibility: "friends" }));
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  await Promise.all([phone("ana"), phone("ben")]);

  console.log("\n1. Ana, the day after");
  await btn("ana", /^Notifications/).first().click(); await waitText("ana", new RegExp("How did " + PLACE)); await sleep(3000);
  const bell = await text("ana");
  ok("the bell asks how it went", new RegExp("How did " + PLACE + " go").test(bell), bell);
  ok("...once, not again as a climb with no write-up", !/haven’t written it up/.test(bell), bell); await shot("ana", "1-bell");
  await home("ana"); await sleep(4000); await btn("ana", "Crews").last().click();
  ok("Crews opens on Mine", await waitText("ana", /No trip coming up/), await text("ana"));
  ok("...which does not say she has no crews", !/You have no crews yet/.test(await text("ana"))); await shot("ana", "2-mine");
  await btn("ana", /^Past crews/).click();
  // Ana logged the crew's own trip, so the database lists that day twice for her: as her log and as the trip.
  const listed = P.ana.waitForResponse((r) => r.url().includes("vouch_climbs_with") && r.status() === 200);
  await btn("ana", "Vouch").first().click(); const sent = (await (await listed).json()).length;
  await P.ana.getByRole("radiogroup", { name: "Climb you did together" }).waitFor(); await shot("ana", "2b-vouch");
  const rows = await P.ana.getByRole("radiogroup", { name: "Climb you did together" }).getByRole("radio").count();
  ok("the vouch lists one day out once", sent === 2 && rows === 1, `${sent} sent, ${rows} drawn`);
  await P.ana.getByRole("dialog", { name: /vouch/i }).last().getByRole("button", { name: "Close" }).click();
  await btn("ana", "Crew chat").click();
  ok("Crew chat on the past crew opens its chat", await waitText("ana", /Great day, thanks Ana/), await text("ana")); await shot("ana", "3-chat");
  const box = P.ana.getByRole("textbox", { name: "Message" }); await box.fill("Same again soon?"); await box.press("Enter"); await sleep(3000);
  await home("ana"); await btn("ana", /^Messages/).first().click();
  ok("a chat already read is still in Messages, with its last words", await waitText("ana", new RegExp(PLACE + "[\\s\\S]*You: Same again soon\\?")), await text("ana")); await shot("ana", "4-messages");

  console.log("\n2. Ben, tagged");
  await btn("ben", /^Notifications/).first().click(); await btn("ben", /^Confirm you climbed/).click();
  ok("I was there offers to stay in touch", await waitText("ben", /Stay in touch[\s\S]*\+ Add Ana/i), await text("ben")); await shot("ben", "5-after");
  await btn("ben", "+ Add Ana").click(); await btn("ben", /^Send without/).click();
  ok("...and says once Ana has been asked", await waitText("ben", /Requested · undo/), await text("ben"));
  let asked = []; for (let i = 0; i < 10 && !asked.length; i++) { asked = await svc(`connections?requester=eq.${U.ben.id}&addressee=eq.${U.ana.id}&select=status`); if (!asked.length) await sleep(700); }
  ok("...and the database has the request", asked.length === 1);
  ok("no page error", !errs.length, errs.join(" | "));
} catch (e) {
  fail++; console.log("FAIL  the walk stopped: " + e.message.slice(0, 500));
  for (const t in P) { console.log(`      ${t}: ${(await text(t).catch(() => "")).slice(0, 300).replace(/\s+/g, " ")}`); await shot(t, "stopped-" + t); }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (!given) fs.rmSync(DIST, { recursive: true, force: true });
  if (made.length) {
    await svc(`crews?created_by=in.(${made})`, { method: "DELETE" }).catch((e) => ok("delete the crew", false, e.message));
    for (const id of made) await call("/auth/v1/admin/users/" + id, SVC, { method: "DELETE" }).catch((e) => ok("delete " + id, false, e.message));
    const left = [await svc(`profiles?id=in.(${made})&select=id`), await svc(`crews?created_by=in.(${made})&select=id`), await svc(`climb_logs?user_id=in.(${made})&select=id`)];
    ok("cleanup: no account, crew or log left", left.every((r) => Array.isArray(r) && !r.length), JSON.stringify(left));
  }
}
console.log(fail ? `\n${fail} failed` : "\nall ok"); process.exit(fail ? 1 : 0);
