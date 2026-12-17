#!/usr/bin/env node
// probe-push-delivery — does a phone notification REALLY arrive? End to end, against production (0562, #4192).
//
//   1. a production build served locally (the service worker only registers in a PROD build);
//   2. an installed Chrome (Google's push service, the same one an Android phone uses), signed in as the example
//      account Avery (on the rollout allow-list) — never the owner's account;
//   3. Settings › Notifications › Phone notifications, switched on through the real UI;
//   4. the app tab hidden (the worker shows nothing over a visible app, decision 7);
//   5. a real direct message from the example account Blake, written with Blake's own session;
//   6. the outcome read from the database (push_outbox delivered) and from the browser (a notification shown).
// Then the switch is turned back off through the UI, which removes the device again.
//
//   npm run preview -- --port 4317 --strictPort   (in another shell, after npm run build)
//   node scripts/oneoff/probe-push-delivery.mjs [--base http://localhost:4317/Climbing-App/] [--anyway]
//
// Needs .env (+ the service key, for the reads), the manual-test-accounts file (MANUAL_ACCOUNTS_FILE), and Chrome.
// Writes to production: one message Blake -> Avery, and Avery's own subscription row (removed at the end).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { SUPABASE_URL, anonKey, requireServiceKey } from "../lib/supabase-env.mjs";
import { sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { tapMenuItem } from "../lib/menu-screens.mjs";

assertQuietBox("probe-push-delivery");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("--base", "http://localhost:4317/Climbing-App/");
const ACCOUNTS = process.env.MANUAL_ACCOUNTS_FILE || "manual-test-accounts.local"; // the main checkout keeps it; from a worktree set MANUAL_ACCOUNTS_FILE
const acct = Object.fromEntries(JSON.parse(fs.readFileSync(ACCOUNTS, "utf8")).accounts.map((a) => [a.name.split(" ")[0], a]));
const AVERY = acct.Avery, BLAKE = acct.Blake;
if (!AVERY || !BLAKE) throw new Error("Avery and Blake are not both in " + ACCOUNTS);

const ANON = anonKey(), SERVICE = requireServiceKey();
const step = (m) => console.log("· " + m);
let failures = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) failures++; };

async function signIn(a) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email: a.email, password: a.password }) });
  if (!r.ok) throw new Error(`sign-in failed for ${a.email}: ${r.status}`);
  return r.json();
}
const svc = (p) => fetch(`${SUPABASE_URL}/rest/v1/${p}`, { headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE } }).then((r) => r.json()).catch(() => null); // a flaky gateway answers "upstream connect error" as text

const avery = await signIn(AVERY), blake = await signIn(BLAKE);
step("signed in Avery and Blake (password grant)");
// Avery is a test account that takes many pushes a day: the 0660 ceiling (30 a day) would silence this run, so her own
// queued rows are cleared first.
await fetch(`${SUPABASE_URL}/rest/v1/push_outbox?user_id=eq.${AVERY.id}`, { method: "DELETE", headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE } }).catch(() => {});
// A run that died under an outage can leave a device row behind; start from none so the counts below are exact.
await fetch(`${SUPABASE_URL}/rest/v1/push_subscriptions?user_id=eq.${AVERY.id}`, { method: "DELETE", headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE } }).catch(() => {});

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "cm-push-probe-"));
const ctx = await chromium.launchPersistentContext(profile, {
  channel: "chrome", headless: false, viewport: { width: 420, height: 860 },
  // Playwright turns these off by default; Chrome's push registration rides on them.
  ignoreDefaultArgs: ["--disable-background-networking", "--disable-component-update", "--disable-sync"],
});
try {
  await ctx.grantPermissions(["notifications"], { origin: new URL(BASE).origin });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.addInitScript(({ key, value }) => { try { if (!localStorage.getItem(key)) localStorage.setItem(key, value); } catch (_e) { /* storage blocked */ } },
    { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(avery)) });
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[aria-label="Primary"]', { timeout: 60000 });
  const swReady = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 20000))]));
  ok(swReady, "the service worker is installed (production build)");

  step("Menu › Settings › Notifications");
  ok(await tapMenuItem(page, "Settings"), "opened Settings from the Menu");
  await page.getByRole("button", { name: /^Notifications/ }).first().click();
  const sw = page.getByRole("switch", { name: "Phone notifications on this device" });
  // A slow database answers the settings read with "Couldn't check phone notifications" and Try again (#4348): retry.
  const switchShown = async () => {
    for (let i = 0; i < 3 && !(await sw.isVisible().catch(() => false)); i++) {
      const retry = page.getByRole("button", { name: "Try again" });
      if (await retry.isVisible().catch(() => false)) { step("the settings read failed; Try again"); await retry.click(); }
      await sw.waitFor({ timeout: 20000 }).catch(() => {});
    }
    await sw.waitFor({ timeout: 20000 });
  };
  await switchShown();
  ok(await sw.getAttribute("aria-checked") === "false", "Avery's Phone notifications row is offered, and off");
  const tOn = Date.now();
  await sw.click();
  // Chrome's first registration with its push service can take a minute on a fresh profile; the switch sits
  // dimmed and disabled until it settles, then a toast says how it went. 30 s was too short (review 2026-12-09).
  // The toast shows for ~4 s, so its words are taken the moment they appear, not read back afterwards.
  const toast = await page.waitForFunction(() => (document.body.innerText.match(/Phone notifications are on for this device|Couldn’t turn notifications on[^\n]*|Notifications are blocked[^\n]*/) || [null])[0], null, { timeout: 120000, polling: 250 })
    .then((h) => h.jsonValue()).catch(() => "");
  step("turning it on took " + Math.round((Date.now() - tOn) / 1000) + "s");
  // FCM can refuse a brand-new subscription for its first seconds (send-push keeps such a device: isYoungAndUnproven).
  // A push 3 s after turning on was lost on 2026-12-10; 15 s later they arrive (measured 2026-12-09, 3 of 3).
  await page.waitForTimeout(15000);
  ok(/are on/.test(toast), "turning it on says so: " + JSON.stringify(toast));
  const subs = await svc(`push_subscriptions?user_id=eq.${AVERY.id}&select=id,endpoint,created_at`);
  ok(Array.isArray(subs) && subs.length >= 1, `the device is stored for Avery (${Array.isArray(subs) ? subs.length : "?"} row)`);
  if (Array.isArray(subs) && subs[0]) step("push service: " + new URL(subs[0].endpoint).host);

  const send = async (text) => {
    // A direct conversation pushes once until it is read (0660): each probe message is a new one Avery has read up to.
    await fetch(`${SUPABASE_URL}/rest/v1/messages?sender_id=eq.${BLAKE.id}&recipient_id=eq.${AVERY.id}&read=eq.false`, { method: "PATCH", headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json" }, body: JSON.stringify({ read: true }) }).catch(() => {});
    const r = await fetch(`${SUPABASE_URL}/rest/v1/messages`, {
      method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + blake.access_token, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ sender_id: BLAKE.id, recipient_id: AVERY.id, body: text }),
    });
    const rows = await r.json().catch(() => null);
    ok(r.status === 201 && Array.isArray(rows) && rows.length === 1, "Blake's message was written (HTTP " + r.status + ")");
  };
  const shownNow = () => page.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    return r ? (await r.getNotifications()).map((n) => ({ title: n.title, body: n.body, tag: n.tag, url: n.data && n.data.url })) : [];
  });

  // Decision 7 as narrowed (owner, 2026-12-09): a push is hidden only over the very chat it is about; anywhere else in
  // the app it shows, and the phone reports it SHOWN (push_outbox.shown_at, 0600) so a crew chat counts it as its one
  // push. (Playwright tells the PAGE every tab is visible; the service worker sees the real window, which is what
  // this asks about.)
  const waitRow = async (text) => {
    let r = null;
    for (let i = 0; i < 20 && !(r && r.sent_at); i++) {
      await page.waitForTimeout(1000);
      const q = await svc(`push_outbox?user_id=eq.${AVERY.id}&body=eq.${encodeURIComponent(text)}&select=sent_at,shown_at`);
      r = Array.isArray(q) && q[0] ? q[0] : null;
    }
    await page.waitForTimeout(4000);
    const q = await svc(`push_outbox?user_id=eq.${AVERY.id}&body=eq.${encodeURIComponent(text)}&select=sent_at,shown_at`);
    return Array.isArray(q) && q[0] ? q[0] : r;
  };
  step("app in FRONT on Settings: Blake's message must SHOW, and the phone must report it shown");
  const t0 = new Date().toISOString().slice(11, 19);
  await send(`Push test ${t0} (app open elsewhere)`);
  let r0 = await waitRow(`Push test ${t0} (app open elsewhere)`);
  ok(!!(r0 && r0.sent_at), "delivered to the device while the app was open");
  // sent_at is when send-push handed it to the push service; Chrome can get it seconds later, so wait for it to appear.
  let seen0 = false;
  for (let i = 0; i < 30 && !seen0; i++) { seen0 = (await shownNow()).some((n) => (n.body || "").startsWith(`Push test ${t0}`)); if (!seen0) await page.waitForTimeout(1000); }
  ok(seen0, "...and SHOWN, because the app is not on Blake's chat");
  r0 = await waitRow(`Push test ${t0} (app open elsewhere)`);
  ok(!!(r0 && r0.shown_at), "...and the phone reported it shown (shown_at " + (r0 && r0.shown_at) + ")");

  step("app in FRONT on the chat with Blake: his next message is delivered but NOT shown");
  await page.goto(BASE + `?push=dm&id=${BLAKE.id}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => [...document.querySelectorAll("textarea,input")].some((e) => /message/i.test((e.getAttribute("placeholder") || "") + (e.getAttribute("aria-label") || ""))), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const t1 = new Date().toISOString().slice(11, 19);
  await send(`Push test ${t1} (chat open)`);
  const r1 = await waitRow(`Push test ${t1} (chat open)`);
  ok(!!(r1 && r1.sent_at), "delivered to the device while the chat was open");
  // Not shown has to be given as long as a shown one gets, or a slow delivery would pass for a hidden push.
  await page.waitForTimeout(15000);
  ok(!(await shownNow()).some((n) => (n.body || "").startsWith(`Push test ${t1}`)), "...and NOT shown over the chat it is about (15 s on)");
  ok(!!(r1 && !r1.shown_at), "...and NOT reported shown, so it would not silence a crew chat");

  // Off Blake's chat first: Playwright reports even a background tab's page as visible, so a page left ON the chat
  // would truly answer "showing it" and hide the push (2026-12-10). A real phone's backgrounded page reports hidden.
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[aria-label="Primary"]', { timeout: 60000 });
  step("app HIDDEN (a second tab in front): Blake sends Avery a message");
  const other = await ctx.newPage();
  await other.goto("about:blank");
  await other.bringToFront();
  await page.waitForTimeout(800);
  const stamp = new Date().toISOString().slice(11, 19);
  const body = `Push test ${stamp}: are you still up for Saturday?`;
  await send(body);

  let row = null, shown = [];
  // Wait for THIS push's words: an earlier notification about the same chat is still on screen until it is replaced.
  for (let i = 0; i < 30 && !(row && row.sent_at && shown.some((n) => (n.body || "").startsWith("Push test " + stamp))); i++) {
    await page.waitForTimeout(1000);
    const q = await svc(`push_outbox?user_id=eq.${AVERY.id}&order=created_at.desc&limit=1&select=title,body,url,tag,created_at,sent_at`);
    row = Array.isArray(q) && q[0] && q[0].body === body.slice(0, 80) ? q[0] : (Array.isArray(q) && q[0] && Date.parse(q[0].created_at) > Date.now() - 120000 ? q[0] : null);
    shown = await shownNow();
  }
  ok(!!row, "the trigger queued a push for Avery" + (row ? `: "${row.title}" / "${row.body}"` : ""));
  ok(!!(row && row.sent_at), "send-push claimed and delivered it (sent_at " + (row && row.sent_at) + ")");
  const mine = shown.find((n) => n.body && n.body.startsWith("Push test " + stamp));
  ok(!!mine, "Chrome received it and the service worker showed the notification" + (mine ? `: "${mine.title}" — "${mine.body}"` : ` (shown: ${JSON.stringify(shown)})`));
  ok(!!(mine && mine.url === `?push=dm&id=${BLAKE.id}` && mine.tag === `dm-${BLAKE.id}`), "tapping it opens the chat with Blake (url + tag)");
  const devices = await svc(`push_subscriptions?user_id=eq.${AVERY.id}&select=last_ok_at`);
  ok(Array.isArray(devices) && devices.some((d) => d.last_ok_at), "the push service accepted it (last_ok_at set on the device)");
  const shownRow = await svc(`push_outbox?user_id=eq.${AVERY.id}&body=eq.${encodeURIComponent(body.slice(0, 80))}&select=shown_at`);
  ok(Array.isArray(shownRow) && shownRow[0] && shownRow[0].shown_at, "the phone reported it shown (shown_at set)");

  // A TAP. Chrome will not let a script click an OS notification, but all a tap does is open the app at the
  // notification's address (sw.js notificationclick, a closed app) — so open exactly that address and see where it lands.
  step("a tap, as the app opens it cold: " + (mine ? mine.url : "?push=dm&id=<Blake>"));
  const tap = await ctx.newPage();
  await tap.addInitScript(({ key, value }) => { try { if (!localStorage.getItem(key)) localStorage.setItem(key, value); } catch (_e) { /* storage blocked */ } },
    { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(avery)) });
  await tap.goto(BASE + `?push=dm&id=${BLAKE.id}`, { waitUntil: "domcontentloaded" });
  const chatOpen = await tap.waitForFunction((t) => {
    const box = [...document.querySelectorAll("textarea,input")].find((e) => /message/i.test(e.getAttribute("placeholder") || "") || /message/i.test(e.getAttribute("aria-label") || ""));
    return !!box && document.body.innerText.includes(t);
  }, `Push test ${stamp}`, { timeout: 30000 }).then(() => true).catch(() => false);
  ok(chatOpen, "it opens Avery's chat with Blake, showing the message the push was about");
  ok(!(await tap.evaluate(() => location.search)).includes("push="), "and the address bar is cleaned (a reload does not reopen it)");
  await tap.goto(BASE + "?push=requests", { waitUntil: "domcontentloaded" });
  const reqOpen = await tap.waitForFunction(() => /Requests/.test((document.querySelector('[role="main"]') || document.body).innerText.slice(0, 400)), null, { timeout: 30000 }).then(() => true).catch(() => false);
  ok(reqOpen, "?push=requests opens Requests");
  await tap.close();

  step("turn it back off through the UI");
  await page.bringToFront();
  // The page was moved onto the chat above: back to Settings › Notifications.
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[aria-label="Primary"]', { timeout: 60000 });
  await tapMenuItem(page, "Settings");
  await page.getByRole("button", { name: /^Notifications/ }).first().click();
  await switchShown();
  await sw.click();
  await page.waitForTimeout(3000);
  const left = await svc(`push_subscriptions?user_id=eq.${AVERY.id}&select=id`);
  ok(Array.isArray(left) && left.length === 0, "turning it off removes the device (" + (Array.isArray(left) ? left.length : "?") + " left)");
} finally {
  // A run that stopped early must not leave Avery's throwaway test device registered in production.
  await fetch(`${SUPABASE_URL}/rest/v1/push_subscriptions?user_id=eq.${AVERY.id}`, { method: "DELETE", headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE } }).catch(() => {});
  await ctx.close().catch(() => {});
  fs.rmSync(profile, { recursive: true, force: true });
}
console.log(failures ? `\nprobe-push-delivery: ${failures} FAILED` : "\nprobe-push-delivery: delivered end to end");
process.exit(failures ? 1 : 0);
