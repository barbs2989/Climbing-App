// Walks the Route finder on a phone (390px) and on the website, with two reads made to fail on purpose: the COUNT (which can
// time out on a big area) and the first Load more. Usage: node scripts/oneoff/walk-route-finder.mjs <app url> <screenshot dir>
// Checks: the list can still be paged with no count; a failed page is asked for again, not skipped; Clear all never leaves
// the Sort button blank; "1 (single)" asks for exactly one pitch; a filter its type does not use leaves with the type.
import { chromium } from "playwright-core";
const [URL, DIR] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? "ok    " : "FAIL  ") + m); };
async function walk(width) {
  console.log("\n" + width + "px");
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.on("pageerror", e => ok(false, "page error " + e.message));
  let failCount = true, failPage = true; const asked = [];
  await page.route("**/rpc/routes_in_subtree_count", r => failCount ? r.fulfill({ status: 500, body: '{"code":"57014","message":"stub"}' }) : r.continue());
  await page.route("**/rpc/routes_in_subtree", r => { const b = r.request().postDataJSON() || {}; asked.push(b); if (b.off === 40 && failPage) { failPage = false; return r.fulfill({ status: 500, body: '{"code":"57014","message":"stub"}' }); } return r.continue(); });
  const main = () => page.locator('[role="main"]').innerText();
  const shot = n => page.screenshot({ path: `${DIR}/${width}-${n}.png` });
  const tap = async (name, o = {}) => { await page.getByRole("button", { name, exact: false, ...o }).first().click({ timeout: 20000 }); await page.waitForTimeout(700); };
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 }); await page.waitForTimeout(5000);
  const guest = page.getByRole("button", { name: /View as guest/i }); if (await guest.count()) await guest.first().click();
  await page.waitForTimeout(1500);
  await tap("Climbs", { exact: true }); await page.waitForTimeout(2500);
  // The state list, then a mid-sized region.
  await page.evaluate(() => { const s = [...document.querySelectorAll("select")].find(x => [...x.options].some(o => /^Washington/.test(o.label))); if (!s) return; s.value = [...s.options].find(o => /^Washington/.test(o.label)).value; s.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForTimeout(4000); await shot("state");
  await tap(/Route finder/); await page.waitForTimeout(3000); await shot("pick-area");
  await page.locator('[role="main"]').getByText(/Northwest/).first().click({ timeout: 15000 }); await page.waitForTimeout(5000); await shot("list");
  ok(/\b40\+ routes/.test(await main()), "no count: the list says 40+ routes");
  await tap("Load more"); await page.waitForTimeout(3000);
  ok(/Couldn't load more climbs/.test(await main()), "a failed page says so"); await shot("page-failed");
  await tap("Try again"); await page.waitForTimeout(3000);
  ok(asked.filter(a => a.off === 40).length === 2 && !asked.some(a => a.off === 80), "Try again asks for the same page (offsets " + asked.map(a => a.off).join(",") + ")");
  ok(/\b80\+ routes/.test(await main()), "80 climbs are listed after it");
  failCount = false;
  await tap(/^Filters/); const dlg = page.getByRole("dialog", { name: "Filter routes" });
  const dtap = async n => { await dlg.getByRole("button", { name: n, exact: true }).first().click({ timeout: 8000 }); await page.waitForTimeout(250); };
  await dtap("Sport"); await dtap("1 (single)"); await page.waitForTimeout(2500); await shot("sheet");
  await dlg.getByRole("button", { name: /^Show/ }).click(); await page.waitForTimeout(3500);
  const last = asked[asked.length - 1];
  ok(last.min_pitches === 1 && last.max_pitches === 1 && last.off === 0, "1 (single) asks for exactly one pitch, from the first page");
  ok(/Filters \(2\)/.test(await main()), "Sport + 1 pitch count as two filters"); await shot("filtered");
  await page.getByLabel("Sort routes").selectOption("grade_desc"); await page.waitForTimeout(2500); await shot("hardest");
  await tap("Clear all"); await page.waitForTimeout(2500);
  ok(/Sort: By wall/.test(await main()), "Clear all with Hardest picked leaves a named order"); await shot("cleared");
  await tap(/^Filters/); await dtap("Sport"); await dtap("Bouldering"); await dtap("2+ (multi-pitch)"); await dlg.getByRole("button", { name: /^Show/ }).click(); await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Remove filter: Sport" }).click(); await page.waitForTimeout(3000);
  ok(!/2\+ pitches/.test(await main()) && !/No (routes|problems) match/.test(await main()), "removing Sport takes the pitch filter with it"); await shot("bouldering");
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing runs off the side");
  await page.close();
}
for (const w of [390, 1280]) await walk(w).catch(e => ok(false, w + "px stopped: " + e.message.split("\n")[0]));
await browser.close(); console.log(bad ? `\n${bad} FAILED` : "\nall held"); process.exit(bad ? 1 : 0);
