// Walks the Route finder on a phone (390px) and on the website, with two reads made to fail on purpose: the COUNT (which can
// time out on a big area) and the first Load more. Usage: node scripts/oneoff/walk-route-finder.mjs <app url> <screenshot dir>
// Checks: the list can still be paged with no count; a failed page is asked for again, not skipped; Clear all never leaves
// the Sort button blank; "1 (single)" asks for exactly one pitch; a filter its type does not use leaves with the type.
import { chromium } from "playwright-core";
const [URL, DIR] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true });
let bad = 0; const say = (c, m) => { if (!c) bad++; console.log((c ? "ok    " : "FAIL  ") + m); };
async function walk(width) {
  const ok = (c, m) => say(c, width + "px " + m);
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.on("pageerror", e => ok(false, "page error " + e.message));
  let failCount = true, failPage = true; const asked = [];
  await page.route("**/rpc/routes_in_subtree_count", r => failCount ? r.fulfill({ status: 500, body: '{"code":"57014","message":"stub"}' }) : r.continue());
  await page.route("**/rpc/routes_in_subtree", r => { const b = r.request().postDataJSON() || {}; asked.push(b); if (b.off === 40 && failPage) { failPage = false; return r.fulfill({ status: 500, body: '{"code":"57014","message":"stub"}' }); } return r.continue(); });
  const main = () => page.locator('[role="main"]').innerText();
  const shot = n => page.screenshot({ path: `${DIR}/${width}-${n}.png` });
  const tap = async (name, o = {}) => { await page.getByRole("button", { name, exact: false, ...o }).first().click({ timeout: 10000 }); await page.waitForTimeout(700); };
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 }); await page.waitForTimeout(5000);
  const guest = page.getByRole("button", { name: /View as guest/i }); if (await guest.count()) await guest.first().click();
  await page.waitForTimeout(1500);
  await tap("Climbs", { exact: true }); await page.waitForTimeout(2500);
  // The state list, then a mid-sized region.
  // A dropdown on a phone, cards on the website.
  const opt = page.locator('select:has(option[value="washington"])');
  if (width < 1024) { await opt.first().waitFor({ timeout: 25000 }); await opt.first().selectOption("washington"); }
  else await page.locator('[role="main"]').getByText("Washington", { exact: true }).first().click({ timeout: 25000 });
  await page.waitForTimeout(4000); await shot("state");
  if (width < 1024) await tap(/^Route finder/); // not a grade column, whose name ends on it
  
  // The website's button opens the form under it; "All types" is the phone button's plain finder.
  if (width >= 1024) { const find = page.getByRole("button", { name: "Find climbs", exact: true }); if (!(await find.count())) await tap(/^Route finder/); await page.getByLabel("Type", { exact: true }).selectOption("mountaineering"); await shot("inline"); await page.getByLabel("Type", { exact: true }).selectOption(""); await find.click(); }
  await page.waitForTimeout(3000); await shot("pick-area");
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
  await tap(/^Filters/); await dtap("Sport"); await dtap("Boulder"); await dtap("2+ (multi-pitch)"); await dlg.getByRole("button", { name: /^Show/ }).click(); await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Remove filter: Sport" }).click(); await page.waitForTimeout(3000);
  ok(!/2\+ pitches/.test(await main()) && !/No (routes|problems) match/.test(await main()), "removing Sport takes the pitch filter with it"); await shot("bouldering");
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing runs off the side");
  await page.close();
}
await Promise.all([390, 1280].map(w => walk(w).catch(e => say(false, w + "px stopped: " + e.message.split("\n").slice(0, 4).join(" ")))));
await browser.close(); console.log(bad ? `\n${bad} FAILED` : "\nall held"); process.exit(bad ? 1 : 0);
