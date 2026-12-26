// Screenshots of the Route finder's states on a phone (390px) and the website (1280px), for a UI audit.
// Usage: node scripts/oneoff/shots-route-finder.mjs <app url> <screenshot dir> [widths, e.g. 390,1280,1440]
import { chromium } from "playwright-core";
const [URL, DIR] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true });
async function walk(width) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.on("pageerror", e => console.log(width, "page error", e.message));
  const shot = async (n, full) => { await page.screenshot({ path: `${DIR}/${width}-${n}.png`, fullPage: !!full }); console.log(width, n); };
  const tap = async (name, o = {}) => { await page.getByRole("button", { name, exact: false, ...o }).first().click({ timeout: 10000 }); await page.waitForTimeout(700); };
  const step = async (n, fn) => { try { await fn(); } catch (e) { console.log(width, "STEP FAILED", n, e.message.split("\n")[0]); } };
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 }); await page.waitForTimeout(5000);
  const guest = page.getByRole("button", { name: /View as guest/i }); if (await guest.count()) await guest.first().click();
  await page.waitForTimeout(1500);
  await tap("Climbs", { exact: true }); await page.waitForTimeout(2500);
  const opt = page.locator('select:has(option[value="washington"])');
  if (width < 1024) { await opt.first().waitFor({ timeout: 25000 }); await opt.first().selectOption("washington"); }
  else await page.locator('[role="main"]').getByText("Washington", { exact: true }).first().click({ timeout: 25000 });
  await page.waitForTimeout(4000);
  if (width < 1024) await tap(/^Route finder/);
  if (width >= 1024) { const find = page.getByRole("button", { name: "Find climbs", exact: true }); if (!(await find.count())) await tap(/^Route finder/); await shot("00-inline"); await page.getByLabel("Type", { exact: true }).selectOption(""); await find.click(); }
  await page.waitForTimeout(3000); await shot("01-pick-area");
  await page.locator('[role="main"]').getByText(/Northwest/).first().click({ timeout: 15000 }); await page.waitForTimeout(6000); await shot("02-list");
  await step("scrolled", async () => { await page.mouse.wheel(0, 900); await page.waitForTimeout(900); await shot("03-list-scrolled"); await page.mouse.wheel(0, -900); await page.waitForTimeout(600); });
  const dlg = page.getByRole("dialog", { name: "Filter routes" });
  const dtap = async n => { await dlg.getByRole("button", { name: n, exact: true }).first().click({ timeout: 8000 }); await page.waitForTimeout(250); };
  await step("sheet", async () => { await tap(/^Filters/); await page.waitForTimeout(800); await shot("04-sheet-empty"); await dtap("Alpine"); await page.waitForTimeout(1500); await shot("05-sheet-alpine");
    await dlg.locator("div").filter({ hasText: /^Prominence/ }).last().scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(500); await shot("06-sheet-alpine-foot");
    await dtap("Alpine"); await dtap("Sport"); await dtap("Trad"); await dtap("★★+"); await dtap("2+ (multi-pitch)"); await page.waitForTimeout(1500); await shot("07-sheet-sport");
    await dlg.getByRole("button", { name: /^Show/ }).click(); await page.waitForTimeout(4500); await shot("08-filtered"); });
  await step("sorts", async () => { await page.getByLabel("Sort routes").selectOption("grade_desc"); await page.waitForTimeout(4000); await shot("09-hardest");
    await page.getByLabel("Sort routes").selectOption("name"); await page.waitForTimeout(4000); await shot("10-name"); });
  await step("typed", async () => { await page.getByLabel("Search routes").fill("crack"); await page.waitForTimeout(4500); await shot("11-typed");
    await page.getByLabel("Search routes").fill("zzzqqq"); await page.waitForTimeout(4000); await shot("12-empty"); });
  await step("areas", async () => { await tap("Areas", { exact: true }); await page.waitForTimeout(800); await shot("13-areas-empty-words"); await page.getByLabel("Search areas, crags, peaks").fill("mount"); await page.waitForTimeout(4000); await shot("14-areas-hits"); });
  await step("bottom", async () => { await tap("Routes", { exact: true }); await page.getByLabel("Search routes").fill(""); await tap("Clear all"); await page.waitForTimeout(4500); await page.keyboard.press("End"); await page.waitForTimeout(1500); await shot("15-foot"); });
  await page.close();
}
for (const w of (process.argv[4] || "390,1280").split(",").map(Number)) await walk(w).catch(e => console.log(w, "stopped:", e.message.split("\n").slice(0, 3).join(" ")));
await browser.close();
