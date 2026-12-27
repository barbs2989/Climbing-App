// THE CONTOUR BAND STARTS AT THE TOP BAR'S LINE on an area page (owner note, 2026-12-26), as a guest, on a phone and
// on the website; also the path header over Route finder, Objectives and Map. Reads only; needs a DB slot.
//   npx vite --port 5791 --strictPort &   then   node scripts/oneoff/probe-area-band-top.mjs [shotDir]
import { chromium } from "playwright-core";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-area-band-top.mjs");
const OUT = process.argv[2], base = "http://localhost:5791/Climbing-App/";
let fail = 0;
const ok = (c, m) => { console.log((c ? "  ok  " : "FAIL  ") + m); if (!c) fail++; };
const browser = await chromium.launch({ channel: "chrome", headless: true });
async function run(wide) {
  const p = await (await browser.newContext({ viewport: wide ? { width: 1440, height: 900 } : { width: 390, height: 844 }, serviceWorkers: "block" })).newPage();
  p.setDefaultTimeout(90000);
  p.on("pageerror", (e) => ok(false, "page error: " + e.message.slice(0, 200)));
  await p.goto(base, { waitUntil: "domcontentloaded", timeout: 120000 });
  const guest = p.getByRole("button", { name: /guest/i }).first(), climbs = p.getByRole("button", { name: /^Climbs/ }).first();
  await guest.or(climbs).first().waitFor().catch(async (e) => { if (OUT) await p.screenshot({ path: OUT + "/stuck.png" }); throw e; });
  if (await guest.isVisible().catch(() => false)) await guest.click();
  await climbs.click();
  await p.getByText("Washington", { exact: true }).last().click();
  await p.getByRole("heading", { name: "Washington", level: 1 }).first().waitFor();
  const measure = (tag) => p.evaluate(() => {
    const sc = document.getElementById("appscroll"), top = sc.getBoundingClientRect().top;
    // The first box in the page that paints the contours.
    const el = [...sc.querySelectorAll("div")].find((e) => e.offsetHeight && getComputedStyle(e).backgroundImage.includes("topo.svg"));
    const r = el.getBoundingClientRect();
    return { gap: Math.round(r.top + sc.scrollTop - top), left: Math.round(r.left), right: Math.round(innerWidth - r.right), radius: getComputedStyle(el).borderTopLeftRadius, over: document.documentElement.scrollWidth - innerWidth };
  }).then(async (m) => {
    if (OUT) await p.screenshot({ path: `${OUT}/${wide ? "wide" : "phone"}-${tag}.png` });
    const s = tag + " " + JSON.stringify(m);
    ok(wide ? m.gap >= 0 && m.radius !== "0px" : m.gap === 0 && m.left === 0 && m.right === 0 && m.over <= 0, (wide ? "website " : "phone ") + s);
  });
  await p.waitForTimeout(1500); await measure("area");
  for (const [tag, re] of [["finder", /^Route finder/], ["objectives", /Objectives/], ["map", /^Map/]]) {
    const b = p.locator("#appscroll").getByRole("button", { name: re }).first();
    if (!(await b.waitFor({ timeout: 15000 }).then(() => true, () => false))) { console.log("  --  " + tag + ": no button here"); continue; }
    await b.click(); await p.waitForTimeout(1500); await measure(tag);
    await p.evaluate(() => document.querySelector("#appscroll [data-cm-step-back]").click()); await p.waitForTimeout(800);
  }
}
try { await Promise.all([run(false), run(true)]); } catch (e) { ok(false, String(e).slice(0, 600)); }
await browser.close();
process.exit(fail ? 1 : 0);
