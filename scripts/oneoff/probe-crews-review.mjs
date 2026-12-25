// The crews review of 2026-12-25: a crewmate whose profile failed to load stays on the crew, days gone are not offered,
// the invite search never offers yourself or calls a failure "no match", gear names
// a climber who hides their real name, and a crew with no size limit is not "Full" on its share link.
// Every Supabase call is answered here: no database.   node scripts/oneoff/probe-crews-review.mjs
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-crews-review.mjs");
const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const DIR = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/shots"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const id = n => "00000000-0000-4000-8000-0000000000" + n, UID = id("aa"), MATE = id("bb"), OTHER = id("cc"), CREW = id("d1"), CREW2 = id("d2");
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const mine = { id: UID, name: "Probe Climber", username: "probeclimber", show_name: true, disciplines: ["trad"], trad_grade: "5.10a", availability: [], avail_week: [], terms_accepted_version: "2026-12-23", terms_accepted_at: "2026-12-23T00:00:00Z", photos: [], created_at: "2026-01-01T00:00:00Z" };
const mate = { id: MATE, name: null, username: "riverwalker", show_name: false, avatar: null, availability: [], avail_week: [] };
const other = { id: OTHER, name: "Probert Hill", username: "probert", show_name: true, avatar: null, disciplines: ["trad"], availability: [], avail_week: [] };
const ymd = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const area = { id: "wa", name: "Index Town Walls", path: "usa.washington.wa", area_type: "crag" };
const ROUTES = [["r1", "Godzilla"], ["r2", "Princely Ambitions"]].map(([i, name]) => ({ id: i, name, grade: "5.9", discipline: "trad", style: "trad", area_id: "wa", areas: area }));
const member = (u, extra) => ({ user_id: u, status: "confirmed", joined_at: "2026-12-01T00:00:00Z", gear_extras: [], gear_claims: [], ...extra });
const crew = (i, r, dates, extra) => ({ id: i, route_id: r, created_by: UID, dates, cap: 4, share_token: i, share_on: true, created_at: "2026-12-01T00:00:00Z", crew_past_state: [], crew_float_filings: [], crew_removal_votes: [], crew_day_acks: [], crew_members: [member(UID, { gear_extras: ["Rope"] }), member(MATE, { gear_claims: ["Rope"] })], ...extra });
const ack = (u, d) => ({ user_id: u, date: d, rank: null });
const CREWS = [
  crew(CREW, "r1", [ymd(-3), ymd(-2)], { crew_day_acks: [ack(UID, ymd(-3))] }),
  crew(CREW2, "r2", [ymd(-1)], { agreed_date: ymd(-1), crew_day_acks: [ack(UID, ymd(-1)), ack(MATE, ymd(-1))] }),
];
let mateFails = true, searchFails = false, browser, page;
const text = () => page.evaluate(() => document.body.innerText);
const until = async (re, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (re.test(await text())) return true; await page.waitForTimeout(200); } return false; };
const openCrews = async () => { await page.goto(base, { waitUntil: "domcontentloaded" }); const tab = page.getByRole("button", { name: "Crews", exact: true }).last(); await tab.waitFor({ timeout: 60000 }); for (let i = 0; i < 8; i++) { await tab.click(); const m = page.getByRole("button", { name: /^Mine/ }); await m.first().waitFor(); await m.first().click(); if (await until(/Godzilla/, 4000)) return; } };
const card = i => page.locator(`[id="crewcard-db_${i}"]`);
try {
  for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 500)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 60000 });
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" })).newPage();
  page.setDefaultTimeout(15000); page.setDefaultNavigationTimeout(90000);
  page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 200)); });
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: JSON.stringify(session) });
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(body) }).catch(() => {});
  const fail = r => json(r, { message: "timeout", code: "57014" }, 500);
  await page.route(/supabase\.co\//, r => {
    const q = r.request(), u = decodeURIComponent(q.url()), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
    if (q.method() === "OPTIONS") return json(r, {});
    if (/\/auth\/v1\/user/.test(u)) return json(r, user);
    if (/rpc\/my_profile/.test(u)) return json(r, one ? mine : [mine]);
    if (/rpc\/profile_search_ids/.test(u)) return searchFails ? fail(r) : json(r, [UID, OTHER]);
    if (/rpc\/crew_share_preview/.test(u)) return json(r, { crew_id: CREW, place_name: "Godzilla", dates: [ymd(-1), ymd(9)], agreed_date: null, cap: 0, going: 2, first_names: ["Sam"] });
    if (/crew_email_invites/.test(u)) return fail(r);
    if (/\/rest\/v1\/profiles\?/.test(u)) { if (u.includes(MATE) && mateFails) return fail(r); const rows = [mine, mate, other].filter(p => u.includes(p.id)); return json(r, one ? rows[0] || mine : rows); }
    if (/\/rest\/v1\/crews\?/.test(u)) return json(r, one ? CREWS[0] : CREWS);
    if (/\/rest\/v1\/areas\?/.test(u)) return json(r, one ? area : [area]);
    if (/\/rest\/v1\/routes\?/.test(u)) return json(r, one ? ROUTES.find(x => u.includes(x.id)) || null : ROUTES.filter(x => u.includes(x.id)));
    return json(r, one ? null : []);
  });
  await openCrews();
  await card(CREW).waitFor({ timeout: 30000 }); await until(/days have passed/);
  const a = await card(CREW).innerText(), b = await card(CREW2).innerText();
  await page.screenshot({ path: DIR + "/crew-mate-failed.png", fullPage: true });
  want(/2 of 2 in/.test(a) && /Crewmate/.test(a), "a crewmate whose profile did not load is still counted and drawn");
  want(/proposed days have passed/.test(a) && !/waiting on/i.test(a) && /Propose days/.test(a), "days all gone: the card says so and offers Propose days");
  want(/Log the climb/.test(b) && !/Climbed [A-Z]/.test(b), "a trip whose day passed unlogged asks for the log");
  await card(CREW).locator('[data-crew-step="crew"]').click(); await until(/Crew settings/i);
  const s = await text(); want(/Leave crew/.test(s) && !/Remove crew/.test(s), "with that read failed, the way out is Leave crew (which warns), not Remove crew");
  want(await until(/invites you sent by email/), "a failed email-invites read is named");
  const box = page.getByLabel("Search anyone else by name or place");
  await box.fill("prob"); want(await until(/Probert Hill/), "the search finds another climber");
  want((await page.getByRole("button", { name: "Invite to crew", exact: true }).count()) === 1, "and never offers an invite to yourself");
  searchFails = true; await box.fill("probz"); await page.waitForTimeout(300);
  want(!/No climbers match/.test(await text()), "a search still out is not \"no match\"");
  want(await until(/Couldn’t search just now/), "a failed search says it failed");
  await page.screenshot({ path: DIR + "/crew-search-failed.png" });
  mateFails = false; searchFails = false; await openCrews(); await card(CREW).waitFor({ timeout: 30000 });
  await card(CREW).locator('[data-crew-step="gear"]').click();
  want(await until(/Bringing: @riverwalker/), "gear names a climber who hides their real name by their handle"); await page.screenshot({ path: DIR + "/crew-gear.png" });
  await openCrews(); await card(CREW).waitFor({ timeout: 30000 }); await card(CREW).locator('[data-crew-step="day"]').click(); await until(/This day has passed/);
  const d = await text(); want((d.match(/This day has passed/g) || []).length === 2 && !/Lock this day anyway/.test(d), "a day gone cannot be picked or locked"); await page.screenshot({ path: DIR + "/crew-day.png" });
  await page.goto(base, { waitUntil: "domcontentloaded" }); await page.getByRole("button", { name: "Crews", exact: true }).last().waitFor({ timeout: 60000 });
  await page.getByRole("button", { name: /menu/i }).last().click(); await page.getByRole("button", { name: /^Requests/ }).first().click();
  want(await until(/No crew invites/i), "Requests opens with nothing waiting (it crashed)"); await page.screenshot({ path: DIR + "/requests-empty.png" });
  await page.goto(base + "?crew=" + CREW, { waitUntil: "domcontentloaded" }); await until(/Crew shared with you/i, 40000); await until(/With Sam/);
  const p = await page.locator("[data-crew-share]").first().innerText().catch(() => ""); log("share:", p.replace(/\n+/g, " | "));
  want(/2 in/.test(p) && /Ask to join/.test(p) && !/full/i.test(p), "a crew with no size limit can be joined from its link"); await page.screenshot({ path: DIR + "/crew-share.png" });
} catch (e) { bad++; log("threw", e.message.slice(0, 400)); if (page) { await page.screenshot({ path: DIR + "/crew-threw.png" }).catch(() => {}); log((await text().catch(() => "")).slice(0, 600)); } }
finally { if (browser) await browser.close().catch(() => {}); server.kill(); }
log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
