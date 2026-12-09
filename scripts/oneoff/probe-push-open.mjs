#!/usr/bin/env node
// probe-push-open — once app_settings.push_open = 'true', does a climber who is NOT on the old allow-list really get
// phone notifications? (0562; opened 2026-12-09.) Companion to probe-push-delivery.mjs, which drives the Settings UI
// as an example account; this one asks the question the allow-list used to answer "no" to.
//
//   1. a throwaway account on the QA fixture domain (climbmatch-qa.invalid: not admin, not an example account);
//   2. push_config() as that account -> allowed, with the key;
//   3. a REAL browser subscription (installed Chrome, Google's push service) registered with push_subscribe as it;
//   4. a real message to it from the example account Avery;
//   5. the push queued, delivered, and shown by the service worker (the app is not open in that browser);
//   6. the account deleted (its device and the message go with it), even when a step fails.
//
//   npx vite preview --port 4317 --strictPort   (in another shell, after a build)
//   node scripts/oneoff/probe-push-open.mjs [--base http://localhost:4317/Climbing-App/] [--anyway]
// Needs .env with the service key (to create and delete the account) and MANUAL_ACCOUNTS_FILE (Avery).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { SUPABASE_URL, anonKey, requireServiceKey } from "../lib/supabase-env.mjs";

assertQuietBox("probe-push-open");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("--base", "http://localhost:4317/Climbing-App/");
const ACCOUNTS = process.env.MANUAL_ACCOUNTS_FILE || "manual-test-accounts.local";
const AVERY = JSON.parse(fs.readFileSync(ACCOUNTS, "utf8")).accounts.find((a) => a.name.startsWith("Avery"));
const ANON = anonKey(), SERVICE = requireServiceKey();
let failures = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) failures++; };
const step = (m) => console.log("· " + m);
const svcH = { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json" };
const svc = (p, init = {}) => fetch(`${SUPABASE_URL}/${p}`, { ...init, headers: { ...svcH, ...(init.headers || {}) } });
const token = async (email, password) => {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  if (!r.ok) throw new Error(`sign-in failed for ${email}: ${r.status}`);
  return (await r.json()).access_token;
};
const rpc = (jwt, fn, body) => fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + jwt, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });

const stamp = `${process.pid.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const email = `ui-pushopen-${stamp}@climbmatch-qa.invalid`, password = `Qa!${Math.random().toString(36).slice(2, 12)}Aa1`;
let userId = null, ctx = null, profileDir = null;
const swLogs = [];
try {
  const made = await svc("auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name: "Pat Pushtest" } }) });
  const mb = await made.json();
  if (!made.ok || !mb.id) throw new Error("could not create the throwaway account: " + made.status);
  userId = mb.id;
  await svc(`rest/v1/profiles?id=eq.${userId}`, { method: "PATCH", body: JSON.stringify({ username: ("pat_" + stamp).slice(0, 20) }) });
  step("throwaway account " + email + " (not admin, not an example account)");
  const jwt = await token(email, password);

  const cfgR = await rpc(jwt, "push_config");
  const cfg = await cfgR.json();
  ok(cfgR.ok && cfg && cfg.allowed === true && typeof cfg.key === "string" && cfg.key.length === 87, "push_config offers it to a climber off the old allow-list (allowed=" + (cfg && cfg.allowed) + ")");

  step("a real browser subscription (installed Chrome -> Google's push service)");
  profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "cm-push-open-"));
  ctx = await chromium.launchPersistentContext(profileDir, { channel: "chrome", headless: false, viewport: { width: 420, height: 700 },
    ignoreDefaultArgs: ["--disable-background-networking", "--disable-component-update", "--disable-sync"] });
  await ctx.grantPermissions(["notifications"], { origin: new URL(BASE).origin });
  ctx.on("serviceworker", (w) => { w.on("console", (m) => swLogs.push(m.text())); });
  const page = ctx.pages()[0] || await ctx.newPage();
  // A page of our origin that is NOT the app (the manifest), so the worker has no app window to stay quiet for.
  await page.goto(BASE + "manifest.webmanifest");
  await page.evaluate((u) => navigator.serviceWorker.register(u), BASE + "sw.js");
  const sub = await page.evaluate(async (key) => {
    const reg = await navigator.serviceWorker.ready;
    const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((key.length + 3) % 4));
    const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) });
    return s.toJSON();
  }, cfg.key);
  ok(!!(sub && sub.endpoint && sub.keys), "the browser subscribed with the live key (" + (sub && new URL(sub.endpoint).host) + ")");
  const subR = await rpc(jwt, "push_subscribe", { p_endpoint: sub.endpoint, p_p256dh: sub.keys.p256dh, p_auth: sub.keys.auth, p_user_agent: "probe-push-open" });
  ok(subR.ok, "push_subscribe accepts it for this climber (HTTP " + subR.status + ")");

  const settle = Number(arg("--settle", "0"));
  if (settle) { step(`waiting ${settle}s after subscribing (--settle)`); await page.waitForTimeout(settle * 1000); }
  // Any VISIBLE window of our origin keeps the worker quiet (decision 7), the manifest page included — so put a
  // blank tab in front first. (First run, 2026-12-09: delivered, correctly not shown, because the manifest was in front.)
  const front = await ctx.newPage();
  await front.goto("about:blank");
  await front.bringToFront();
  await page.waitForTimeout(800);

  step("Avery sends the throwaway account a message");
  const averyJwt = await token(AVERY.email, AVERY.password);
  const body = `Push open test ${stamp}: want to climb this weekend?`;
  const sent = await fetch(`${SUPABASE_URL}/rest/v1/messages`, { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + averyJwt, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ sender_id: AVERY.id, recipient_id: userId, body }) });
  ok(sent.status === 201, "Avery's message was written (HTTP " + sent.status + ")");
  let row = null, mine = null;
  for (let i = 0; i < 30 && !(row && row.sent_at && mine); i++) {
    await page.waitForTimeout(1000);
    const q = await (await svc(`rest/v1/push_outbox?user_id=eq.${userId}&select=title,body,url,sent_at`)).json();
    row = Array.isArray(q) && q[0] ? q[0] : null;
    const shown = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => ({ title: n.title, body: n.body, url: n.data && n.data.url })));
    mine = shown.find((n) => (n.body || "").startsWith("Push open test " + stamp)) || null;
  }
  if (process.argv.includes("--debug")) {
    const dev = await (await svc(`rest/v1/push_subscriptions?user_id=eq.${userId}&select=endpoint,last_ok_at,created_at`)).json();
    console.log("    device:", JSON.stringify(dev && dev.map((d) => ({ host: new URL(d.endpoint).host, last_ok_at: d.last_ok_at }))));
    console.log("    browser holds:", JSON.stringify(await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => n.title + " | " + n.body))));
    console.log("    page visibility:", await page.evaluate(() => document.visibilityState), "| sw logs:", JSON.stringify(swLogs.slice(-5)));
  }
  ok(!!row, "the trigger queued it" + (row ? `: "${row.title}" / "${row.body}"` : ""));
  ok(!!(row && row.sent_at), "send-push delivered it");
  ok(!!mine, "the browser showed it" + (mine ? `: "${mine.title}" — "${mine.body}"` : ""));
  ok(!!(mine && mine.url === `?push=dm&id=${AVERY.id}`), "a tap opens the chat with Avery");
} catch (e) {
  ok(false, "probe error: " + e.message);
} finally {
  if (ctx) await ctx.close().catch(() => {});
  if (profileDir) fs.rmSync(profileDir, { recursive: true, force: true });
  if (userId) {
    const del = await svc(`auth/v1/admin/users/${userId}`, { method: "DELETE" });
    const left = await (await svc(`rest/v1/push_subscriptions?user_id=eq.${userId}&select=id`)).json();
    ok(del.ok && Array.isArray(left) && left.length === 0, "the throwaway account is deleted, and its device with it");
  }
}
console.log(failures ? `\nprobe-push-open: ${failures} FAILED` : "\nprobe-push-open: a climber off the old allow-list gets phone notifications");
process.exit(failures ? 1 : 0);
