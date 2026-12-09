// One-off, LIVE UI: the deployed Ranks screen after 0568, signed in as a throwaway fixture account
// (scripts/lib/ui-fixture.mjs; deleted at the end). No axe (the production CSP refuses an injected script;
// probe-ranks-row-a11y covers accessibility on the dev server). Asserts at 390px:
//   1. no "Backed climbs only" switch, and the Ranking menu offers no Logged or Total sends;
//   2. it opens on Days 1yr, and real rows print "N% match" where they printed "N of M backed";
//   3. on Send points, a row's points open "How N points add up", every line is Partner confirmed or GPS
//      recorded, and the sheet's Total is the row's number; no page errors.
//   node scripts/oneoff/probe-ranks-live-ui-0568.mjs [url] [shotDir]
import { chromium } from "playwright-core";
import path from "node:path";
import { createFixture, sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-ranks-live-ui-0568.mjs");

const URL = process.argv[2] || "https://barbs2989.github.io/Climbing-App/";
const SHOTS = process.argv[3] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) fails++; };
const fixture = await createFixture(() => {});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(({ key, value }) => { try { localStorage.setItem(key, value); } catch { /* storage refused */ } }, { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(fixture.session)) });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  for (let i = 0; i < 60; i++) { const t = await page.evaluate(() => { const e = [...document.querySelectorAll("button,a")].find((x) => (x.textContent || "").trim() === "Ranks"); if (e) { e.click(); return true; } return false; }); if (t) break; await page.waitForTimeout(1000); }
  await page.locator('[aria-label^="#1, "]').first().waitFor({ timeout: 60000 });
  const body = await page.evaluate(() => document.body.innerText);
  const boards = await page.locator('select[aria-label="Ranking board"] option').allInnerTexts();
  ok(!/Backed climbs only/.test(body), "1: no Backed climbs only switch");
  ok(!boards.includes("Logged") && !boards.includes("Total sends"), `1: the Ranking menu offers no Logged or Total sends (${boards.join(", ")})`);
  ok((await page.locator('select[aria-label="Ranking board"]').inputValue()) === "days", "2: it opens on Days 1yr");
  ok(/\d+% match/.test(body) && !/ of \d+ backed/.test(body), "2: real rows print a match %, not N of M backed");
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "live-days.png") });

  await page.locator('select[aria-label="Ranking board"]').selectOption("points");
  await page.locator('[aria-label^="#1, "]').first().waitFor({ timeout: 30000 });
  const btn = page.locator('button[aria-label^="How "]').first();
  const rowVal = (await btn.innerText()).trim();
  await btn.click();
  const sheet = page.locator('[role="dialog"]').first();
  await sheet.getByText("Total").first().waitFor({ timeout: 30000 });
  const sheetText = await sheet.innerText();
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "live-breakdown.png") });
  const tiers = sheetText.match(/(Partner confirmed|GPS recorded|Photo only|Self-logged) · [^\n]*/g) || [];
  const head = sheetText.split("Total")[0];
  ok(tiers.length > 0 && (head.match(/(Photo only|Self-logged) · /g) || []).length === 0, `3: every scored line is Partner confirmed or GPS recorded (${tiers.length} labelled lines)`);
  const total = (sheetText.match(/Total\s*\n?\s*([\d,]+) pts/) || [])[1];
  ok(total && total === rowVal, `3: the sheet's Total (${total}) is the row's number (${rowVal})`);
  ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs.join(" | ") : ""));
} catch (e) {
  ok(false, "threw: " + e.message.split("\n")[0]);
} finally {
  await browser.close();
  const leaked = await fixture.cleanup().catch((e) => [`cleanup threw: ${e.message}`]);
  if (leaked && leaked.length) console.log("  cleanup: " + leaked.join("; "));
}
console.log(fails ? `\nprobe-ranks-live-ui-0568: ${fails} failed.` : "\nprobe-ranks-live-ui-0568: all ok");
process.exit(fails ? 1 : 0);
