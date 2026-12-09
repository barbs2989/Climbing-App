// One-off (2026-12-09): Settings › Notifications when the push settings read FAILS. push_config is aborted in the
// browser, so nothing is written anywhere. Prints what the row says, saves a screenshot, then lets the read through
// and checks that Try again brings the switch back. Needs a local build on --base and MANUAL_ACCOUNTS_FILE.
import fs from "node:fs";
import { chromium } from "playwright-core";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { SUPABASE_URL, anonKey } from "../lib/supabase-env.mjs";
import { sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { tapMenuItem } from "../lib/menu-screens.mjs";

assertQuietBox("shot-push-failed-row");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("--base", "http://localhost:4317/Climbing-App/"), OUT = arg("--out", "push-failed-row.png");
const acct = JSON.parse(fs.readFileSync(process.env.MANUAL_ACCOUNTS_FILE || "manual-test-accounts.local", "utf8")).accounts.find((a) => a.name.startsWith("Avery"));
const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: anonKey(), "Content-Type": "application/json" }, body: JSON.stringify({ email: acct.email, password: acct.password }) });
if (!r.ok) throw new Error("sign-in failed: " + r.status);
const session = await r.json();

const browser = await chromium.launch({ channel: "chrome", headless: true });
let failures = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) failures++; };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  let block = true;
  await ctx.route("**/rest/v1/rpc/push_config*", (route) => (block ? route.abort() : route.continue()));
  const page = await ctx.newPage();
  await page.addInitScript(({ key, value }) => { try { if (!localStorage.getItem(key)) localStorage.setItem(key, value); } catch (_e) { /* storage blocked */ } },
    { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(session)) });
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[aria-label="Primary"]', { timeout: 60000 });
  await tapMenuItem(page, "Settings");
  await page.getByRole("button", { name: /^Notifications/ }).first().click();
  const row = page.getByText("Couldn’t check phone notifications");
  ok(await row.waitFor({ timeout: 20000 }).then(() => true, () => false), "a failed read shows \"Couldn’t check phone notifications\", not a missing row");
  await page.screenshot({ path: OUT });
  console.log("· screenshot: " + OUT);
  block = false;
  await page.getByRole("button", { name: "Try again" }).click();
  const sw = page.getByRole("switch", { name: "Phone notifications on this device" });
  ok(await sw.waitFor({ timeout: 30000 }).then(() => true, () => false), "Try again, once the read works, brings the switch back");
} finally {
  await browser.close();
}
process.exit(failures ? 1 : 0);
