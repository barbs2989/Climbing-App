// One-off, LIVE UI: the deployed Ranks screen after 0568, signed in as a throwaway fixture account
// (scripts/lib/ui-fixture.mjs; deleted at the end, whatever fails). No axe (the production CSP refuses an
// injected script; probe-ranks-row-a11y covers accessibility on the dev server). Asserts at 390px:
//   1. no "Backed climbs only" switch, and the Ranking menu offers no Logged or Total sends;
//   2. it opens on Days 1yr, and real rows print "N% match" where they printed "N of M backed";
//   3. on Send points, the #1 row's points open "How N points add up": above the Total there is at least one
//      Partner confirmed or GPS recorded line and no Photo only or Self-logged one, and the LINES THEMSELVES
//      (every "N pts" above the Total, a private-climbs line included) add up to the row's number. The sheet's
//      own Total is not compared: it is the row's number copied across, so it could not fail. No page errors.
//   node scripts/oneoff/probe-ranks-live-ui-0568.mjs [url] [shotDir]
import { chromium } from "playwright-core";
import path from "node:path";
import { createFixture, sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { patchRow } from "../lib/supabase-env.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-ranks-live-ui-0568.mjs");

const URL = process.argv[2] || "https://barbs2989.github.io/Climbing-App/";
const SHOTS = process.argv[3] || null;
let fails = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) fails++; };
const fixture = await createFixture(() => {});
/* The % hides at three unknowns (compatUnknown >= 3, #612): the bare fixture viewer has no countable objective, no
   listed area, no pace and no availability, so it scored no % for anybody -- correctly, and step 2 failed on the
   fixture, not on Ranks (2026-12-09). Give it availability, as a climber who filled in their profile has. */
await patchRow("profiles", fixture.session.user.id, { avail_week: ["sat_am", "sat_pm", "sun_am"] });
let browser = null;
try {
  browser = await chromium.launch({ channel: "chrome" });
  // en-US, so numbers print as 1,234 whatever this box's Chrome locale is
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, locale: "en-US" });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(({ key, value }) => { try { localStorage.setItem(key, value); } catch { /* storage refused */ } }, { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(fixture.session)) });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  let tapped = false;
  for (let i = 0; i < 60 && !tapped; i++) { tapped = await page.evaluate(() => { const e = [...document.querySelectorAll("button,a")].find((x) => (x.textContent || "").trim() === "Ranks"); if (e) { e.click(); return true; } return false; }); if (!tapped) await page.waitForTimeout(1000); }
  if (!tapped) throw new Error("the Ranks tab was not found in 60 s (signed out? nav label changed?)");
  await page.locator('[aria-label^="#1, "]').first().waitFor({ timeout: 60000 });
  // The % prints only once five reads have landed for that climber (rows, objectives, areas, reliability,
  // verified), after the rows themselves: wait for it rather than reading the page the moment rows appear.
  await page.getByText(/\d+% match/).first().waitFor({ timeout: 20000 }).catch(() => { /* asserted below */ });
  const body = await page.evaluate(() => document.body.innerText);
  const boards = await page.locator('select[aria-label="Ranking board"] option').allInnerTexts();
  ok(!/Backed climbs only/.test(body), "1: no Backed climbs only switch");
  ok(!boards.includes("Logged") && !boards.includes("Total sends"), `1: the Ranking menu offers no Logged or Total sends (${boards.join(", ")})`);
  ok((await page.locator('select[aria-label="Ranking board"]').inputValue()) === "days", "2: it opens on Days 1yr");
  ok(/\d+% match/.test(body) && !/ of \d+ backed/.test(body), "2: real rows print a match %, not N of M backed");
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "live-days.png") });

  await page.locator('select[aria-label="Ranking board"]').selectOption("points");
  // The Days board already has a "#1" row; wait for the POINTS board's own value button (its name ends in " pts"),
  // then take THE #1 ROW's button: the one beside the "#1, ..." profile button, not any row's.
  await page.locator('button[aria-label^="How "][aria-label$=" pts"]').first().waitFor({ timeout: 30000 });
  const btn = page.locator('xpath=//button[starts-with(@aria-label, "#1, ")]/following-sibling::button[starts-with(@aria-label, "How ") and substring(@aria-label, string-length(@aria-label) - 3) = " pts"]').first();
  if (!(await btn.count())) throw new Error("the #1 Send points row has no breakdown button");
  const rowVal = Number((await btn.innerText()).trim().replace(/,/g, ""));
  await btn.click();
  const sheet = page.locator('[role="dialog"]').first();
  await sheet.getByText("Total").first().waitFor({ timeout: 30000 });
  const sheetText = await sheet.innerText();
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "live-breakdown.png") });
  // Only the part ABOVE the Total scores; "Not counted here" sits below it.
  // the LAST "Total" + number: a climb named "Total" above it cannot cut the sheet early
  const totals = [...sheetText.matchAll(/(^|\n)Total[\t ]*\n?[\t ]*[\d,]+ pts/g)];
  if (!totals.length) throw new Error("the sheet has no Total row");
  const totalRow = totals[totals.length - 1].index;
  const head = sheetText.slice(0, totalRow);
  const scored = head.match(/(Partner confirmed|GPS recorded) · /g) || [];
  const unbackedAbove = head.match(/(Photo only|Self-logged) · /g) || [];
  ok(scored.length > 0 && unbackedAbove.length === 0, `3: above the Total, ${scored.length} Partner confirmed / GPS recorded line(s) and ${unbackedAbove.length} Photo only / Self-logged`);
  // Since 0599 the sheet is sent only the logs this account may read, and its private line ("Climbs they keep private
  // add the rest") is the row's number minus the visible lines -- so a sum that includes it proves nothing. Instead: the
  // VISIBLE lines alone never exceed the row, and a private line, when there is one, is exactly the difference.
  const privAt = head.search(/Climbs they keep private add the rest/);
  const visHead = privAt >= 0 ? head.slice(0, privAt) : head;
  const valsIn = (t) => (t.match(/([\d,]+(?:\.\d+)?) pts/g) || []).map((m) => Number(m.replace(/[^\d.]/g, "")));
  const lineVals = valsIn(visHead), visSum = lineVals.reduce((a, b) => a + b, 0);
  const tol = 0.5 + 0.05 * lineVals.length;
  ok(rowVal > 0 && visSum <= rowVal + tol, `3: the visible lines add up to ${visSum.toFixed(1)}, no more than the row's ${rowVal}`);
  if (privAt >= 0) { const pv = valsIn(head.slice(privAt))[0]; ok(pv != null && Math.abs(visSum + pv - rowVal) <= tol + 0.1, `3: the private line (${pv}) is the row minus the visible lines (${(rowVal - visSum).toFixed(1)})`); }
  else ok(Math.abs(visSum - rowVal) <= tol, `3: with no private line, the visible lines make the row's number (${visSum.toFixed(1)} vs ${rowVal})`);
  ok(errs.length === 0, "no page errors" + (errs.length ? ": " + errs.join(" | ") : ""));
} catch (e) {
  ok(false, "threw: " + e.message.split("\n")[0]);
} finally {
  // Delete the fixture and close the browser side by side. The DELETE is awaited to the end -- stopping at a time
  // limit would let process.exit() kill it halfway and leave the account in production -- while the browser close is
  // cut off after 15 s, so a hung Chrome cannot hold the delete back. A leak fails the run.
  const within = (pr, ms) => { let t; return Promise.race([pr, new Promise((r) => { t = setTimeout(r, ms); })]).finally(() => clearTimeout(t)); };
  const [leaked] = await Promise.all([
    (() => { const slow = setTimeout(() => console.log("  ...  the fixture delete is taking over 60 s; still waiting (it must finish)"), 60000); return fixture.cleanup().catch((e) => [`cleanup threw: ${e.message}`]).finally(() => clearTimeout(slow)); })(),
    browser ? within(browser.close().catch(() => {}), 15000) : null,
  ]);
  if (leaked && leaked.length) { fails++; console.log("  FAIL  cleanup left rows in production: " + leaked.join("; ") + " (run sweepOrphans)"); }
}
console.log(fails ? `\nprobe-ranks-live-ui-0568: ${fails} failed.` : "\nprobe-ranks-live-ui-0568: all ok");
process.exit(fails ? 1 : 0);
