// CREWS › REQUESTS, driven in the real app (Requests audit, 2026-12-25): it lists only what can still be answered, puts what
// waits above the empty boxes, names a list that did not load, and answers a group invite here and on the group's page.
// Phone viewport, vite dev, throwaway accounts on the reserved .invalid domain, everything removed in `finally`.
//
//   node scripts/oneoff/walk-requests-screen.mjs [screenshot dir]
//
// Needs the service key and a DB slot.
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
const ANON = anonKey(), SVC = requireServiceKey(), PORT = 5469, base = `http://127.0.0.1:${PORT}/Climbing-App/`;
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
  const stamp = randomBytes(4).toString("hex"), email = `ui-req${tag}-${stamp}@climbmatch-qa.invalid`, password = `Qa!${randomBytes(12).toString("hex")}Aa1`;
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
try {
  server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
  const up = (async () => { for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) return; } catch { /* not up yet */ } await sleep(1000); } throw new Error("dev server never came up"); })();
  await Promise.all([makeUser("vera", "Vera Walker"), makeUser("hugo", "Hugo Walker"), makeUser("bart", "Bart Walker")]);
  const V = U.vera.id, H = U.hugo.id, B = U.bart.id;
  const crew = async (by, dates) => { const c = must(await svc("crews", post({ created_by: by, area_id: AREA, discipline: "trad", dates, cap: 4, private: true })), "crew")[0]; must(await svc("crew_members", post([{ crew_id: c.id, user_id: by, status: "confirmed", invited_by: by }].slice(must(await svc(`crew_members?crew_id=eq.${c.id}&user_id=eq.${by}&select=user_id`), "seat").length).concat([{ crew_id: c.id, user_id: V, status: "invited", invited_by: by }]))), "invite"); return c.id; };
  await crew(H, [day(-60)]); await crew(H, [day(9)]); await crew(B, [day(9)]);
  const group = async (by, name, o) => { const id = crypto.randomUUID(); must(await svc("groups", post({ id, name, created_by: by, ...o })), "group"); must(await svc("group_members", post({ group_id: id, user_id: V, role: "member", status: "invited", invited_by: by })), "group invite"); return id; };
  await group(H, "Walk Private Club", { policy: "approval", visibility: "private" }); const open = await group(H, "Walk Open Club", { policy: "open", visibility: "public" }); await group(B, "Walk Blocked Club", { policy: "open", visibility: "public" });
  must(await svc("connections", post({ requester: V, addressee: H })), "request"); must(await svc(`connections?requester=eq.${V}`, { method: "PATCH", body: JSON.stringify({ status: "declined", created_at: new Date(Date.now() - 100 * 864e5).toISOString() }) }), "decline");
  must(await svc("blocked_users", post({ blocker: V, blocked: B })), "block");
  await up; browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  // The reads land a few seconds after the page: tap Crews, as a climber would, until it answers.
  const crews = async (re) => { for (let i = 0; i < 12; i++) { await quiet("vera"); await btn("vera", "Home").last().click(); await btn("vera", "Crews").last().click(); if (await waitText("vera", re, 3000)) return true; } return false; };
  const requests = async () => { await crews(/waiting on you/); await btn("vera", /waiting on you/).first().click(); await waitText("vera", /What’s waiting on you/); };

  await phone("vera");
  ok("Crews, with no crew yet, opens on the three that can be answered", await crews(/3 requests are waiting on you/), await text("vera"));
  await requests(); ok("the crew invite ahead and both of Hugo's groups are listed", await waitText("vera", /Crew invites \(1\)[\s\S]*Group invites \(2\)/i), await text("vera"));
  let t = await text("vera"); await shot("vera", "1-requests");
  ok("nothing from the climber Vera blocked", !/Bart|Blocked Club/.test(t), t);
  ok("the empty box sits under what waits", t.search(/No friend requests yet/) > t.search(/Group invites/i), t);
  ok("no box says there are no crew invites", !/No crew invites/.test(t));
  ok("a request declined 100 days ago is no longer waiting", !/Waiting on others/i.test(t), t);
  ok("nothing reads undefined or NaN", !/undefined|NaN|\[object/.test(t));

  await btn("vera", "Look at Walk Private Club").click();
  ok("Group opens the group, which offers the invite", await waitText("vera", /Walk Private Club[\s\S]*Accept invite/) , await text("vera")); await shot("vera", "2-group");
  await P.vera.goto(base + "?group=" + open, { waitUntil: "domcontentloaded" });
  await btn("vera", /Accept invite/).last().click({ timeout: 90000 });
  let seat = null; for (let i = 0; i < 20 && !(seat && seat.status === "active"); i++) { seat = must(await svc(`group_members?group_id=eq.${open}&user_id=eq.${V}&select=status`), "seat")[0]; await sleep(500); }
  ok("accepting on an open group's page joins it", seat && seat.status === "active", JSON.stringify(seat));

  await P.vera.goto(base, { waitUntil: "domcontentloaded" }); await btn("vera", "Crews").last().waitFor({ timeout: 120000 }); await crews(/2 requests are waiting on you/); await requests(); await waitText("vera", /Group invites \(1\)/i);
  await btn("vera", "Decline").last().click(); ok("declining takes the group invite off at once", await waitText("vera", /^(?![\s\S]*Walk Private Club)/), await text("vera"));
  await sleep(1500); ok("...and removes the row", must(await svc(`group_members?user_id=eq.${V}&status=eq.invited&select=group_id`), "left").length === 1);  // the blocked club's stays

  await P.vera.route(/rest\/v1\/(group_members|group_event_invites)\?/, (r) => r.fulfill({ status: 500, contentType: "application/json", body: '{"message":"walk outage"}' }));
  await P.vera.goto(base, { waitUntil: "domcontentloaded" }); await btn("vera", "Crews").last().waitFor({ timeout: 120000 }); await requests();
  ok("a failed read is named", await waitText("vera", /Couldn’t load your group invites and requests, event invites\./, 60000), await text("vera")); await shot("vera", "3-outage");
  ok("no page error", !errs.length, errs.join(" | "));
} catch (e) {
  fail++; console.log("FAIL  the walk stopped: " + e.message.slice(0, 400));
  for (const t in P) { console.log("      " + (await text(t).catch(() => "")).slice(0, 700).replace(/\s+/g, " ")); await P[t].screenshot({ path: path.join(OUT || process.env.CLAUDE_JOB_DIR || "/tmp", `stopped-${t}.png`) }).catch(() => {}); }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (made.length) {
    await svc(`crews?created_by=in.(${made})`, { method: "DELETE" });
    await svc(`groups?created_by=in.(${made})`, { method: "DELETE" });
    for (const id of made) await call("/auth/v1/admin/users/" + id, SVC, SVC, { method: "DELETE" });
    const left = [await svc(`profiles?id=in.(${made})&select=id`), await svc(`crews?created_by=in.(${made})&select=id`), await svc(`user_notices?user_id=in.(${made})&select=id`)];
    ok("cleanup: no account, crew or notice left", left.every((r) => Array.isArray(r.json) && !r.json.length), JSON.stringify(left.map((r) => r.json)));
  }
}
console.log(fail ? `\n${fail} FAILED` : "\nall passed"); process.exit(fail ? 1 : 0);
