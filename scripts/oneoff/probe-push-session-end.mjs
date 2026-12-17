// One-off, LIVE (2026-12-10): a session that ENDS WHILE THE APP IS CLOSED (expired, revoked, storage cleared) must not
// leave the old account's pushes arriving on the device. Against a local production build and production:
//   1. Avery turns phone notifications on and receives one push (so the device is proven, not "young");
//   2. the app is closed, her stored session is removed, and the app opens SIGNED OUT;
//   3. the browser's subscription is dropped and the recorded owner forgotten (lib/push.js usePush);
//   4. Blake's next message finds the push service saying the device is gone, and send-push deletes the row.
// Needs: npm run build && npx vite preview --port 4317; MANUAL_ACCOUNTS_FILE (Avery, Blake). Cleans up after itself.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { SUPABASE_URL, anonKey, requireServiceKey } from "../lib/supabase-env.mjs";
import { sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { tapMenuItem } from "../lib/menu-screens.mjs";

assertQuietBox("probe-push-session-end");
const BASE = "http://localhost:4317/Climbing-App/";
const accts = Object.fromEntries(JSON.parse(fs.readFileSync(process.env.MANUAL_ACCOUNTS_FILE || "manual-test-accounts.local", "utf8")).accounts.map((a) => [a.name.split(" ")[0], a]));
const AVERY = accts.Avery, BLAKE = accts.Blake;
const ANON = anonKey(), SERVICE = requireServiceKey();
let failures = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) failures++; };
const step = (m) => console.log("· " + m);
const svc = (p, init = {}) => fetch(`${SUPABASE_URL}/rest/v1/${p}`, { ...init, headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE, ...(init.headers || {}) } }).then((r) => r.json()).catch(() => null);
const signIn = async (a) => {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email: a.email, password: a.password }) });
  if (!r.ok) throw new Error("sign-in failed: " + r.status);
  return r.json();
};
const avery = await signIn(AVERY), blake = await signIn(BLAKE);
await svc(`push_subscriptions?user_id=eq.${AVERY.id}`, { method: "DELETE" });
// A direct conversation pushes once until it is read (0660): each probe message comes after Avery read the last.
const send = async (text) => { await fetch(`${SUPABASE_URL}/rest/v1/messages?sender_id=eq.${BLAKE.id}&recipient_id=eq.${AVERY.id}&read=eq.false`, { method: "PATCH", headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json" }, body: JSON.stringify({ read: true }) }).catch(() => {}); return sendRaw(text); };
const sendRaw = (text) => fetch(`${SUPABASE_URL}/rest/v1/messages`, { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + blake.access_token, "Content-Type": "application/json" }, body: JSON.stringify({ sender_id: BLAKE.id, recipient_id: AVERY.id, body: text }) });

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "cm-push-end-"));
const ctx = await chromium.launchPersistentContext(profile, { channel: "chrome", headless: false, viewport: { width: 420, height: 860 },
  ignoreDefaultArgs: ["--disable-background-networking", "--disable-component-update", "--disable-sync"] });
try {
  await ctx.grantPermissions(["notifications"], { origin: new URL(BASE).origin });
  step("Avery signs in and turns phone notifications on");
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.evaluate(() => 0).catch(() => {});
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(avery)) });
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[aria-label="Primary"]', { timeout: 60000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await tapMenuItem(page, "Settings");
  await page.getByRole("button", { name: /^Notifications/ }).first().click();
  const sw = page.getByRole("switch", { name: "Phone notifications on this device" });
  for (let i = 0; i < 3 && !(await sw.isVisible().catch(() => false)); i++) {
    const retry = page.getByRole("button", { name: "Try again" });
    if (await retry.isVisible().catch(() => false)) await retry.click();
    await sw.waitFor({ timeout: 20000 }).catch(() => {});
  }
  await sw.click();
  await page.waitForFunction(() => /Phone notifications are on|Couldn’t turn notifications on/.test(document.body.innerText), null, { timeout: 120000 }).catch(() => {});
  const rows = await svc(`push_subscriptions?user_id=eq.${AVERY.id}&select=id`);
  ok(Array.isArray(rows) && rows.length === 1, "the device is stored for Avery");
  ok((await page.evaluate(() => localStorage.getItem("cm-push-owner"))) === AVERY.id, "...and the browser records it as Avery's");

  step("one push reaches it, so the device is proven (a young unproven one is kept on a 404/410)");
  await page.goto("about:blank");
  await send("session-end probe: first");
  let proven = false;
  for (let i = 0; i < 40 && !proven; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const d = await svc(`push_subscriptions?user_id=eq.${AVERY.id}&select=last_ok_at`);
    proven = Array.isArray(d) && d[0] && !!d[0].last_ok_at;
  }
  ok(proven, "the push service accepted a push for the device");

  step("the session ends while the app is closed, and the app opens signed out");
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.evaluate((key) => localStorage.removeItem(key), STORAGE_KEY);
  await page.goto("about:blank");
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  let gone = false;
  for (let i = 0; i < 30 && !gone; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    gone = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !(r && (await r.pushManager.getSubscription())); });
  }
  ok(gone, "opened signed out, the browser dropped Avery's subscription");
  ok((await page.evaluate(() => localStorage.getItem("cm-push-owner"))) === null, "...and forgot whose it was");

  step("Blake's next message finds the device gone");
  await page.goto("about:blank");
  // FCM can take a little while to start answering "gone" for a subscription the browser just dropped, so a message
  // seconds later may still be accepted (measured 2026-12-10: one 3 s after the drop was). Up to four, 20 s apart.
  let deleted = false;
  for (let n = 0; n < 4 && !deleted; n++) {
    await send("session-end probe: after the drop " + (n + 1));
    for (let i = 0; i < 20 && !deleted; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const d = await svc(`push_subscriptions?user_id=eq.${AVERY.id}&select=id`);
      deleted = Array.isArray(d) && d.length === 0;
    }
    if (!deleted) step("still stored after message " + (n + 1));
  }
  ok(deleted, "send-push deleted Avery's row when the push service said the device is gone");
} finally {
  await svc(`push_subscriptions?user_id=eq.${AVERY.id}`, { method: "DELETE" });
  await ctx.close().catch(() => {});
  fs.rmSync(profile, { recursive: true, force: true });
}
console.log(failures ? `\nprobe-push-session-end: ${failures} FAILED` : "\nprobe-push-session-end: all passed");
process.exit(failures ? 1 : 0);
