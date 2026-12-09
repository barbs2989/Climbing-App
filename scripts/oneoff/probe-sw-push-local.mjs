// One-off, LOCAL ONLY (2026-12-09): the service worker's push handler, driven through Chrome's DevTools protocol
// (ServiceWorker.deliverPushMessage), so it needs no account, no push service and no database. Against a local
// production build (npm run build && npx vite preview --port 4317):
//   1. three pushes about one chat in quick succession: all shown as ONE notification (same tag), and only the first
//      buzzes (the later ones keep the first one's buzz time, so the phone treats them as quiet updates);
//   2. a push about another chat buzzes on its own;
//   3. a push carrying an ack address that is not *.supabase.co is shown but reports nothing.
import { chromium } from "playwright-core";
import { assertQuietBox } from "../lib/quiet-box.mjs";

assertQuietBox("probe-sw-push-local");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("--base", "http://localhost:4317/Climbing-App/");
let failures = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) failures++; };

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const ctx = await browser.newContext();
  await ctx.grantPermissions(["notifications"], { origin: new URL(BASE).origin });
  const page = await ctx.newPage();
  const acked = [];
  await ctx.route("**/functions/v1/send-push", (r) => { acked.push(r.request().url()); r.fulfill({ status: 200, body: "{}" }); });
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  const ready = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 30000))]));
  ok(ready, "the service worker is installed (local production build)");

  const cdp = await ctx.newCDPSession(page);
  const regs = [];
  cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => regs.push(...e.registrations));
  await cdp.send("ServiceWorker.enable");
  for (let i = 0; i < 20 && !regs.some((r) => BASE.startsWith(r.scopeURL)); i++) await page.waitForTimeout(250);
  const reg = regs.find((r) => BASE.startsWith(r.scopeURL));
  ok(!!reg, "found the registration over the DevTools protocol");
  const origin = new URL(BASE).origin;
  const deliver = (m) => cdp.send("ServiceWorker.deliverPushMessage", { origin, registrationId: reg.registrationId, data: JSON.stringify(m) });
  const shown = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => ({ tag: n.tag, body: n.body, at: n.data && n.data.at })));

  const A = "?push=crewchat&id=10000000-0000-4000-8000-000000000001";
  await deliver({ title: "Sam in Liberty Ridge", body: "first", url: A, tag: "crewchat-A" });
  await page.waitForTimeout(1500);
  const first = (await shown()).find((n) => n.tag === "crewchat-A");
  await deliver({ title: "Sam in Liberty Ridge", body: "second", url: A, tag: "crewchat-A" });
  await page.waitForTimeout(1500);
  await deliver({ title: "Sam in Liberty Ridge", body: "third", url: A, tag: "crewchat-A" });
  await page.waitForTimeout(1500);
  const now = (await shown()).filter((n) => n.tag === "crewchat-A");
  ok(!!first && typeof first.at === "number", "the first push is shown and records when it buzzed");
  ok(now.length === 1 && now[0].body === "third", "three pushes about one chat are ONE notification, showing the newest (" + JSON.stringify(now.map((n) => n.body)) + ")");
  ok(!!first && now[0] && now[0].at === first.at, "...and the later two kept the first one's buzz time: quiet updates, not new buzzes");

  await deliver({ title: "Blake", body: "other chat", url: "?push=dm&id=20000000-0000-4000-8000-000000000002", tag: "dm-B" });
  await page.waitForTimeout(1500);
  const other = (await shown()).find((n) => n.tag === "dm-B");
  ok(!!other && other.at !== first.at, "a push about another chat buzzes on its own");

  await deliver({ title: "x", body: "foreign ack", url: "?push=requests", tag: "freq-x", ack: { u: "https://evil.example/functions/v1/send-push", id: "a", t: "b" } });
  await deliver({ title: "x", body: "our ack", url: "?push=requests", tag: "freq-y", ack: { u: "https://abcdef.supabase.co/functions/v1/send-push", id: "a", t: "b" } });
  await page.waitForTimeout(2000);
  ok(!acked.some((u) => u.includes("evil.example")), "an ack address that is not *.supabase.co is never called");
  ok(acked.some((u) => u.includes("abcdef.supabase.co")), "...and a *.supabase.co one is, after the push is shown (" + acked.length + " call)");
} finally {
  await browser.close();
}
console.log(failures ? `\nprobe-sw-push-local: ${failures} FAILED` : "\nprobe-sw-push-local: all passed");
process.exit(failures ? 1 : 0);
