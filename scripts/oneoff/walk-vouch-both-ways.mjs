#!/usr/bin/env node
// VOUCHING BOTH WAYS, by taps, on two new climbers' phones (owner note, 2026-12-25: "go through the whole process of
// vouching for real climbers and have them vouch for me ... does the vouch persist and correctly show up in the
// profile"; and "what if your logbook is very long. That would fill up the screen"). Ana has logged TWELVE climbs with
// Ben, Ben one with Ana. Ana vouches for Ben on a climb that is not the newest, Ben vouches back, each reads the other's
// on their own profile after a reload, Ana edits hers (it stays on its climb) and withdraws it.
//
//   node scripts/oneoff/walk-vouch-both-ways.mjs [shotDir] [--dist DIR]     (DIR: an existing vite build, else it builds one)
//
// Throwaway accounts on the reserved .invalid domain, not listed in Find, removed at the end and counted. The logs are
// friends-only. Needs the service key and a DB slot.
import { chromium } from "playwright-core";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { tapMenuItem } from "../lib/menu-screens.mjs";
import { SUPABASE_URL, anonKey, requireServiceKey } from "../lib/supabase-env.mjs";
import { POLICY_VERSION } from "../../lib/policy.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const at = process.argv.indexOf("--dist"), given = at > 0 ? process.argv[at + 1] : null;
const OUT = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : null;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const DIST = given || fs.mkdtempSync(path.join(os.tmpdir(), "cm-vouchwalk-"));
const ANON = anonKey(), SVC = requireServiceKey(), PORT = 5700 + (process.pid % 90), base = `http://127.0.0.1:${PORT}/Climbing-App/`;
let fail = 0;
const ok = (label, cond, detail) => { console.log(`${cond ? "  ok  " : "FAIL  "}${label}${cond || !detail ? "" : "  -- " + String(detail).replace(/\s+/g, " ").slice(0, 400)}`); if (!cond) fail++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const call = async (url, key, init = {}) => { const r = await fetch(SUPABASE_URL + url, { ...init, headers: { apikey: init.apikey || key, Authorization: "Bearer " + key, "Content-Type": "application/json", Prefer: "return=representation" } }); const t = await r.text(); let json = null; try { json = t ? JSON.parse(t) : null; } catch { json = t; } if (r.status >= 300) throw new Error(`${init.method || "GET"} ${url.slice(0, 80)} -> ${r.status} ${t.slice(0, 200)}`); return json; };
const svc = (p, init) => call("/rest/v1/" + p, SVC, init), body = (method, b) => ({ method, body: JSON.stringify(b) });
const rpc = (tag, fn, args) => call("/rest/v1/rpc/" + fn, U[tag].session.access_token, { ...body("POST", args || {}), apikey: ANON });
const dayAgo = (n) => { const d = new Date(Date.now() - n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const made = [], U = {}, P = {}, errs = [];
let server, browser;
async function makeUser(tag, name) {
  const stamp = randomBytes(4).toString("hex"), email = `ui-vouch${tag}-${stamp}@climbmatch-qa.invalid`, password = `Qa!${randomBytes(12).toString("hex")}Aa1`;
  const u = await call("/auth/v1/admin/users", SVC, body("POST", { email, password, email_confirm: true, user_metadata: { name, terms_version: POLICY_VERSION } }));
  made.push(u.id);
  await svc("profiles?id=eq." + u.id, body("PATCH", { name, username: `${tag}_${stamp}`, show_name: true, discoverable: false, disciplines: ["mountaineering"], location: "Bellingham, WA" }));
  U[tag] = { id: u.id, name, session: await call("/auth/v1/token?grant_type=password", ANON, body("POST", { email, password })) };
}
async function phone(tag) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const p = P[tag] = await ctx.newPage(); p.setDefaultTimeout(30000);
  p.on("pageerror", (e) => errs.push(tag + ": " + e.message.slice(0, 200)));
  await p.addInitScript(([k, v]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, v); } catch { /* no storage */ } }, [STORAGE_KEY, JSON.stringify(sessionForStorage(U[tag].session))]);
  await home(tag);
}
const home = async (t) => { await P[t].goto(base, { waitUntil: "domcontentloaded", timeout: 120000 }); await btn(t, /^Notifications/).first().waitFor({ timeout: 120000 }); await sleep(3500); };
const btn = (t, name) => P[t].getByRole("button", { name, exact: typeof name === "string" });
const text = (t) => P[t].evaluate(() => { const v = [...document.querySelectorAll('[role="dialog"]')].pop(); return v ? v.innerText : document.body.innerText; });
const waitText = async (t, re, ms = 25000) => { const end = Date.now() + ms; while (Date.now() < end) { if (re.test(await text(t))) return true; await sleep(400); } return false; };
const shot = (t, n) => (OUT ? P[t].screenshot({ path: path.join(OUT, `${n}.png`) }).catch(() => {}) : null);
// The friend's profile, from the Menu's Friends list (neither is listed in Find, so Find > Friends shows nobody).
async function openProfile(t, who) {
  if (!(await tapMenuItem(P[t], "Friends", 2500))) throw new Error("no Friends tile in the Menu");
  const first = who.name.split(" ")[0];
  await P[t].getByText(new RegExp(who.name + "|" + first)).first().waitFor({ timeout: 30000 });
  const open = P[t].getByRole("button", { name: new RegExp("profile", "i") }).filter({ hasText: new RegExp(first) }).first();
  if (await open.count()) await open.click(); else await P[t].getByText(new RegExp(who.name + "|" + first)).first().click();
  await sleep(1500);
  const full = P[t].getByRole("button", { name: /^Full profile/ }).first(); if (await full.count()) { await full.click(); await sleep(1500); }
  const prof = P[t].getByRole("dialog").filter({ has: P[t].getByRole("button", { name: /^Vouch for / }) }).last(); await prof.waitFor();
  return prof;
}
const myProfile = async (t) => { await home(t); await btn(t, /^(Profile|Me)\b/).last().click(); await sleep(2500); };

try {
  if (!given) { const b = spawnSync(NPX, [...NPX_PRE, "vite", "build", "--outDir", DIST, "--emptyOutDir"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "true" } }); if (b.status) throw new Error("vite build: " + (b.stderr || "").slice(-400)); }
  const src = (fs.readFileSync(path.join(DIST, "index.html"), "utf8").match(/assets\/index-[^"]+\.js/) || [])[0];
  server = spawn(NPX, [...NPX_PRE, "vite", "preview", "--outDir", DIST, "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
  let up = ""; for (let i = 0; i < 60 && !up; i++) { try { up = await (await fetch(base)).text(); } catch { await sleep(500); } }
  if (!src || !up.includes(src)) throw new Error("the server on port " + PORT + " is not serving this build");
  await makeUser("ana", "Ana Voucher"); await makeUser("ben", "Ben Voucher");
  await svc("connections", body("POST", { requester: U.ana.id, addressee: U.ben.id, status: "accepted" }));
  // Three climbs nobody is likely to be watching, twelve days out between them.
  // By key, then by its area: a LIKE over 317,000 ids times out.
  const first = await svc("routes?select=id,name,area_id&id=eq.wa_spinnaker_peak_s_route");
  const routes = first.length ? await svc(`routes?select=id,name&area_id=eq.${first[0].area_id}&order=id&limit=3`) : [];
  if (!routes.length) throw new Error("no route to log");
  const logs = []; for (let i = 0; i < 12; i++) { const r = routes[i % routes.length]; logs.push({ user_id: U.ana.id, route_id: r.id, date_climbed: dayAgo(2 + i * 3), discipline: "mountaineering", tick_type: "Summit", stars: 4, partners: [U.ben.id], trip_report_visibility: "friends" }); }
  const anaLogs = await svc("climb_logs", body("POST", logs));
  await svc("climb_logs", body("POST", { user_id: U.ben.id, route_id: routes[0].id, date_climbed: dayAgo(2), discipline: "mountaineering", tick_type: "Summit", stars: 5, partners: [U.ana.id], trip_report_visibility: "friends" }));
  const OLD = anaLogs.find((l) => l.date_climbed === dayAgo(2 + 7 * 3)), OLDNAME = routes.find((r) => r.id === OLD.route_id).name;
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  await Promise.all([phone("ana"), phone("ben")]);

  console.log("\n1. Ana vouches for Ben, with twelve climbs together");
  const benProf = await openProfile("ana", U.ben);
  await benProf.getByRole("button", { name: /^Vouch for / }).first().click();
  const sheet = P.ana.getByRole("dialog", { name: "Vouch for a climber" }); await sheet.waitFor();
  const change = sheet.getByRole("button", { name: /^Change the climb: 12 climbs together/ });
  ok("the sheet shows ONE climb and says there are 12", await change.waitFor({ timeout: 45000 }).then(() => true, () => false), await text("ana"));
  const box = await sheet.locator("[data-cm-vouch-climb]").boundingBox(), stars = await sheet.getByText("How were they?").boundingBox();
  ok("...in one row, with the questions right under it", !!box && box.height <= 90 && !!stars && stars.y < 844, JSON.stringify({ box, stars }));
  ok("...the newest one", new RegExp(routes[0].name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(await sheet.locator("[data-cm-vouch-climb]").innerText()), await sheet.locator("[data-cm-vouch-climb]").innerText());
  await shot("ana", "1-sheet");
  await change.click();
  const page = P.ana.getByRole("dialog", { name: "Climb you did together" }); await page.waitFor();
  ok("Change opens all twelve as a page", (await page.getByRole("radio").count()) === 12, String(await page.getByRole("radio").count()));
  await shot("ana", "2-pick");
  const q = page.getByRole("searchbox"); ok("...with a search box", (await q.count()) === 1);
  await q.fill("zzzz"); await sleep(400); ok("a search that finds nothing says so", /No climb together matches/.test(await page.innerText()), await page.innerText());
  // By the day, as the row prints it: the three climbs can share a name, a day is one row's own.
  await q.fill(""); await sleep(400);
  const dayText = ((await page.getByRole("radio").nth(7).innerText()).split("·").pop() || "").trim();
  await q.fill(dayText); await sleep(400);
  const hits = await page.getByRole("radio").count(); ok("a search by the day narrows the list", hits > 0 && hits < 12, dayText + ": " + hits);
  await q.fill("");
  const mon = new Date(OLD.date_climbed + "T12:00:00");
  const target = page.getByRole("radio").nth(7); await target.click();
  ok("picking one closes the page and shows it on the sheet", await page.waitFor({ state: "hidden", timeout: 8000 }).then(() => true, () => false) && (await sheet.locator("[data-cm-vouch-climb]").innerText()).includes(OLDNAME), await text("ana"));
  await sheet.getByRole("radio", { name: /: 5 of 5/ }).first().click();
  await sheet.getByRole("button", { name: /^\+ / }).first().click();
  await sheet.getByRole("textbox", { name: /A few words/ }).fill("Steady and careful all day.");
  await sheet.getByText(/I.d climb with .+ again/).first().click(); await shot("ana", "3-filled");
  await sheet.getByRole("button", { name: "Post vouch" }).click();
  ok("the app says Vouch posted", await P.ana.getByText(/^Vouch posted for /).first().waitFor({ timeout: 20000 }).then(() => true, () => false), await text("ana"));
  let g = (await rpc("ana", "vouches_given"))[0];
  ok("the database has it, resting on the climb she picked", !!g && g.to_id === U.ben.id && g.log_id === OLD.id, JSON.stringify(g || {}).slice(0, 300));
  await sleep(1500); await shot("ana", "4-posted");
  ok("Ben's profile, still open underneath, shows the vouch without a reload", await waitText("ana", /1 (person )?vouch/i, 8000) || /Steady and careful/.test(await text("ana")), await text("ana"));
  await myProfile("ana"); await btn("ana", /^Vouches/).first().click();
  ok("after a reload, Ana's profile still lists the vouch she gave", await waitText("ana", /Vouches you've given · 1/), await text("ana")); await shot("ana", "5-given");

  console.log("\n2. Ben reads it");
  await home("ben"); await btn("ben", /^Notifications/).first().click();
  ok("Ben's bell says Ana vouched for him", await waitText("ben", /Ana[\s\S]{0,40}vouched for you/), await text("ben")); await shot("ben", "6-bell");
  await myProfile("ben");
  const head = await text("ben");
  ok("Ben's profile header counts it", /1 (person )?vouch/i.test(head), head.slice(0, 600));
  await btn("ben", /^Vouches/).first().click(); await sleep(2500);
  const vt = await text("ben");
  ok("the Vouches tab shows her words, the climb and its month", /Steady and careful all day/.test(vt) && vt.includes(OLDNAME) && new RegExp(mon.toLocaleString("en-US", { month: "short" })).test(vt), vt.slice(0, 900)); await shot("ben", "7-vouches-tab");
  ok("...and that she would climb with him again", /Would climb again/i.test(vt), vt.slice(0, 900));
  const skillsTab = btn("ben", /^Skills/).first(); await skillsTab.click(); await sleep(2000); await shot("ben", "8-skills");
  ok("the Skills tab shows a skill Ana vouched", /vouch/i.test(await text("ben")), (await text("ben")).slice(0, 700));

  console.log("\n3. Ben vouches back, with one climb together");
  const anaProf = await openProfile("ben", U.ana);
  await anaProf.getByRole("button", { name: /^Vouch for / }).first().click();
  const sheetB = P.ben.getByRole("dialog", { name: "Vouch for a climber" }); await sheetB.waitFor();
  ok("one shared climb is shown with no Change button", await sheetB.locator("[data-cm-vouch-climb]").waitFor({ timeout: 45000 }).then(() => true, () => false) && !(await sheetB.getByRole("button", { name: /^Change the climb/ }).count()), await text("ben"));
  await sheetB.getByText(/I.d climb with .+ again/).first().click(); await shot("ben", "9-sheet");
  await sheetB.getByRole("button", { name: "Post vouch" }).click();
  ok("Vouch posted", await P.ben.getByText(/^Vouch posted for /).first().waitFor({ timeout: 20000 }).then(() => true, () => false), await text("ben"));
  const cA = (await rpc("ana", "partner_counts", { p_ids: [U.ben.id, U.ana.id] })), cB = (await rpc("ben", "partner_counts", { p_ids: [U.ben.id, U.ana.id] }));
  ok("the partner card's count is 1 for each, read by either", [cA, cB].every((c) => c.length === 2 && c.every((r) => r.vouches === 1)), JSON.stringify({ cA, cB }));
  await myProfile("ana"); await btn("ana", /^Vouches/).first().click(); await sleep(2500);
  ok("Ana's Vouches tab shows Ben's", /Ben/.test(await text("ana")) && /Would climb again/i.test(await text("ana")), (await text("ana")).slice(0, 700)); await shot("ana", "10-ana-vouches");

  console.log("\n4. Ana edits hers, then withdraws it");
  await btn("ana", /Vouches you've given/).first().click(); await sleep(1500);
  await btn("ana", /^Edit your vouch for /).first().click();
  const edit = P.ana.getByRole("dialog", { name: "Edit your vouch" }); await edit.waitFor();
  await edit.locator("[data-cm-vouch-climb]").waitFor({ timeout: 45000 });
  ok("the edit opens on the climb she picked, not the newest", (await edit.locator("[data-cm-vouch-climb]").innerText()).includes(OLDNAME), await edit.locator("[data-cm-vouch-climb]").innerText());
  ok("...and on her words and stars", (await edit.getByRole("textbox", { name: /A few words/ }).inputValue()) === "Steady and careful all day." && (await edit.getByRole("radio", { checked: true }).count()) >= 1); await shot("ana", "11-edit");
  await edit.getByRole("textbox", { name: /A few words/ }).fill("Steady, careful and good company.");
  await edit.getByRole("button", { name: "Save changes" }).click();
  ok("Vouch updated", await P.ana.getByText(/^Vouch updated for /).first().waitFor({ timeout: 20000 }).then(() => true, () => false), await text("ana"));
  g = (await rpc("ana", "vouches_given"))[0];
  ok("the saved edit kept its climb and has the new words", !!g && g.log_id === OLD.id && /good company/.test(g.reason), JSON.stringify(g || {}).slice(0, 300));
  await sleep(4500);
  await btn("ana", "Withdraw").first().click(); await sleep(600);
  await P.ana.getByRole("button", { name: "Withdraw", exact: true }).last().click();
  ok("Vouch withdrawn", await P.ana.getByText(/^Vouch withdrawn/).first().waitFor({ timeout: 20000 }).then(() => true, () => false), await text("ana"));
  const after = await rpc("ben", "partner_counts", { p_ids: [U.ben.id] });
  ok("Ben's count is back to none", after[0] && after[0].vouches === 0, JSON.stringify(after));
  await myProfile("ben"); await btn("ben", /^Vouches/).first().click(); await sleep(2500);
  ok("...and his Vouches tab no longer shows it", !/good company/.test(await text("ben")), (await text("ben")).slice(0, 500)); await shot("ben", "12-withdrawn");
  ok("no page error", !errs.length, errs.join(" | "));
} catch (e) {
  fail++; console.log("FAIL  the walk stopped: " + e.message.slice(0, 500));
  for (const t in P) { console.log(`      ${t}: ${(await text(t).catch(() => "")).slice(0, 300).replace(/\s+/g, " ")}`); await shot(t, "stopped-" + t); }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (!given) fs.rmSync(DIST, { recursive: true, force: true });
  if (made.length) {
    for (const id of made) await call("/auth/v1/admin/users/" + id, SVC, { method: "DELETE" }).catch((e) => ok("delete " + id, false, e.message));
    const left = [await svc(`profiles?id=in.(${made})&select=id`), await svc(`climb_logs?user_id=in.(${made})&select=id`), await svc(`vouches?or=(from_id.in.(${made}),to_id.in.(${made}))&select=id`), await svc(`connections?or=(requester.in.(${made}),addressee.in.(${made}))&select=requester`)];
    ok("cleanup: no account, log, vouch or friendship left", left.every((r) => Array.isArray(r) && !r.length), JSON.stringify(left));
  }
}
console.log(fail ? `\n${fail} failed` : "\nall ok"); process.exit(fail ? 1 : 0);
