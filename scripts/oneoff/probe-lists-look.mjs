// Home's Climbing lists (open rows) and the Climbs tab's state list (the phone's list, two columns on the website), with
// sample lists, logs and regions (owner 2026-12-25: "climbing lists on home need a revamp too"). Every Supabase
// call is answered here: no database.   node scripts/oneoff/probe-lists-look.mjs [shot-prefix] [name-width,...]
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-lists-look.mjs");
const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const DIR = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/shots"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const UID = "00000000-0000-4000-8000-0000000000aa";
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const mine = { id: UID, name: "Probe Climber", username: "probeclimber", show_name: true, disciplines: ["trad", "alpine"], trad_grade: "5.10a", availability: [], avail_week: [], terms_accepted_version: "2026-12-25", terms_accepted_at: "2026-12-25T00:00:00Z", photos: [], created_at: "2026-01-01T00:00:00Z" };
// Sample logs: 12 of the Fifty Classics sent, 23 Bulgers and 4 volcanoes stood on, every Idaho 12er (a finished list).
const rosters = await import("../../lib/rosters.js");
const peakRoute = p => ({ id: "probe_" + p.id, name: "Standard Route", grade: "Class 3", discipline: "mountaineering", style: "mountaineering", area_id: p.id, areas: { id: p.id, name: p.name, path: "usa.x." + p.id, area_type: "peak" } });
const peaks = [...rosters.PEAK_ROSTERS.bulgers.slice(0, 23), ...rosters.PEAK_ROSTERS.cascade.slice(0, 4), ...rosters.PEAK_ROSTERS.id12].filter((p, i, a) => a.findIndex(x => x.id === p.id) === i);
const fifty = rosters.FIFTY_CLASSICS.filter(e => e.id && !e.closed).slice(8, 20).map(e => ({ id: e.id, name: e.route, grade: "5.8", discipline: "alpine", style: "alpine", area_id: "a_" + e.id, areas: { id: "a_" + e.id, name: e.peak, path: "usa.x.a", area_type: "peak" } }));
const ROUTES = [...peaks.map(peakRoute), ...fifty];
const LOGS = ROUTES.map((r, i) => ({ id: "00000000-0000-4000-8000-" + String(100000000000 + i), user_id: UID, route_id: r.id, discipline: r.discipline, date_climbed: "2026-0" + (1 + i % 9) + "-1" + (i % 9), created_at: "2026-10-01T00:00:00Z", trip_report_visibility: "private", tick_type: r.discipline === "mountaineering" ? "Summit" : "Redpoint", summited: true, stars: 4, cond_tags: [], photos: [], partners: [] }));
const KEYS = { some: ["fifty", "bulgers", "cascade", "id12"], many: ["fifty", "bulgers", "cascade", "id12", "co14", "sps", "ne4k", "desert", "quiver"], one: ["bulgers"], none: [] };
// Sample regions: the names are real, the climb counts are made up for the picture.
const US = "Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,Virginia,Washington,West Virginia,Wisconsin,Wyoming".split(",");
const CA = ["Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador", "Northwest Territories", "Nova Scotia", "Nunavut", "Ontario", "Quebec", "Yukon"];
const count = (n, i) => ({ California: 41210, Colorado: 28340, Utah: 19870, Washington: 14620, Nevada: 9840, Arizona: 12480, "New York": 8120, Kentucky: 7460, Wyoming: 9030, "British Columbia": 9210, Alberta: 5340, Ontario: 3120, Delaware: 14, "North Dakota": 37, Nunavut: 9 })[n] || 300 + (n.length * 977 + i * 131) % 5200;
const slug = n => n.toLowerCase().replace(/[^a-z]+/g, "_");
const COUNTRIES = [{ id: "usa", name: "United States", path: "usa", parent_id: null, area_type: "country", route_count: 0 }, { id: "canada", name: "Canada", path: "canada", parent_id: null, area_type: "country", route_count: 0 }];
const STATES = [...US.map((n, i) => ({ id: "us_" + slug(n), name: n, path: "usa." + slug(n), parent_id: "usa", area_type: "state", route_count: count(n, i) })), ...CA.map((n, i) => ({ id: "ca_" + slug(n), name: n, path: "canada." + slug(n), parent_id: "canada", area_type: "state", route_count: count(n, i) }))].sort((a, b) => a.name.localeCompare(b.name));
COUNTRIES[0].route_count = STATES.filter(s => s.parent_id === "usa").reduce((a, s) => a + s.route_count, 0); COUNTRIES[1].route_count = STATES.filter(s => s.parent_id === "canada").reduce((a, s) => a + s.route_count, 0);
const SHOTS = [["home-some", 390], ["home-some", 320], ["home-some", 1280], ["home-many", 390], ["home-one", 390], ["home-none", 390], ["home-none", 1280], ["states", 390], ["states", 1280], ["states", 1600], ["states-canada", 1280]];
const PRE = process.argv[2] || "lists", ONLY = /^[a-z-]+-\d/.test(process.argv[3] || "") ? process.argv[3].split(",") : null;
let browser, page;
try {
  for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 500)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 60000 });
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(body) }).catch(() => {});
  for (const [name, width] of SHOTS) {
    if (ONLY && !ONLY.includes(name + "-" + width)) continue;
    const keys = name.startsWith("home-") ? KEYS[name.slice(5)] : KEYS.some;
    const ctx = await browser.newContext({ viewport: { width, height: width > 900 ? 1000 : 1080 }, serviceWorkers: "block" });
    page = await ctx.newPage(); page.setDefaultTimeout(60000); page.setDefaultNavigationTimeout(120000);
    page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 200)); });
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: JSON.stringify(session) });
    await page.route(/supabase\.co\//, r => {
      const q = r.request(), u = decodeURIComponent(q.url()), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
      if (q.method() === "OPTIONS") return json(r, {});
      if (/\/auth\/v1\/user/.test(u)) return json(r, user);
      if (/rpc\/my_profile/.test(u)) return json(r, one ? mine : [mine]);
      if (/\/rest\/v1\/profiles\?/.test(u)) return json(r, one ? mine : [mine]);
      if (/profile_tracked_lists/.test(u)) return json(r, one ? { keys } : [{ keys }]);
      if (/\/rest\/v1\/climb_logs\?/.test(u)) return json(r, /select=id&|select=route_id&/.test(u) ? [] : LOGS);
      if (/\/rest\/v1\/areas\?/.test(u)) { if (/parent_id=is\.null/.test(u)) return json(r, COUNTRIES); if (/parent_id=in\./.test(u)) return json(r, STATES); return json(r, one ? null : []); }
      if (/\/rest\/v1\/routes\?/.test(u)) { const rows = ROUTES.filter(x => u.includes(x.id)); return json(r, one ? rows[0] || null : rows); }
      return json(r, one ? null : []);
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    let seen;
    if (name.startsWith("home-")) {
      const el = page.getByText(name === "home-none" ? "Choose a list" : "Climbing lists", { exact: true }).first();
      seen = await el.waitFor({ timeout: 90000 }).then(() => true, () => false);
      if (seen) { await page.waitForTimeout(2500); await el.evaluate(n => n.scrollIntoView({ block: "center" })); await page.waitForTimeout(600); }
    } else {
      await page.getByRole("button", { name: /^Climbs$/ }).first().click({ timeout: 90000 }).catch(e => log("no Climbs button", e.message.slice(0, 120)));
      if (name === "states-canada") { await page.getByRole("radio", { name: /Canada/ }).click({ timeout: 30000 }).catch(async () => { await page.getByLabel("Select a country").selectOption({ label: "Canada" }).catch(() => {}); }); }
      seen = await page.locator("button", { hasText: name === "states-canada" ? "Alberta" : "Wyoming" }).first().waitFor({ timeout: 90000 }).then(() => true, () => false);
      await page.waitForTimeout(1500);
    }
    want(seen, `${name} at ${width}: drawn`);
    await page.screenshot({ path: `${DIR}/${PRE}-${name}-${width}.png` });
    if (seen && name.startsWith("home-")) {
      // The lists section alone: from its heading (or its one box) down to the next section.
      const box = await page.evaluate(() => { const all = [...document.querySelectorAll("h2,div,button,span")]; const leaf = t => all.filter(n => n.innerText && n.innerText.trim().toLowerCase().startsWith(t) && n.getBoundingClientRect().height < 200).pop(); const a = leaf("climbing lists"), b = leaf("pinned states"); if (!a || !b) return null; const ra = (a.closest("button") || a).getBoundingClientRect(), rb = b.getBoundingClientRect(); const main = (a.closest("section") || a.parentElement.parentElement).getBoundingClientRect(); return { x: Math.max(0, main.left - 16), y: ra.top - 14 + scrollY, width: main.width + 32, height: rb.top - ra.top - 4 }; });
      if (box && box.height > 20) await page.screenshot({ path: `${DIR}/${PRE}-${name}-${width}-crop.png`, clip: box, fullPage: true }).catch(e => log("crop", e.message.slice(0, 100))); else log("no crop box", JSON.stringify(box));
    }
    if (name.startsWith("states")) await page.screenshot({ path: `${DIR}/${PRE}-${name}-${width}-full.png`, fullPage: true });
    if (seen && name.startsWith("home-") && name !== "home-none") {
      const m = await page.evaluate(() => { const h = [...document.querySelectorAll("h2")].find(n => /climbing lists/i.test(n.innerText)); const sec = h && h.closest("section"); if (!sec) return null; const rows = [...sec.querySelectorAll("button")]; return { rows: rows.length, small: rows.filter(b => b.getBoundingClientRect().height < 44).length, boxed: rows.filter(b => parseFloat(getComputedStyle(b).borderLeftWidth) > 0).length, over: sec.scrollWidth > sec.clientWidth + 1 }; });
      log("     ", JSON.stringify(m)); want(!!m && m.rows > 1 && !m.boxed && !m.over && (width > 900 || !m.small), `${name} at ${width}: open rows, nothing boxed, fits` + (width > 900 ? "" : ", every button at least 44px tall"));
    }
    if (seen && name.startsWith("states") && width > 900) {
      const m = await page.evaluate(() => { const rg = document.querySelector('[role="radiogroup"][aria-label="Country"]'); const rows = [...document.querySelectorAll("button[aria-label$=\" climbs\"]")].filter(b => b.children.length === 4); const xs = new Set(rows.map(b => Math.round(b.getBoundingClientRect().left))); return { tabs: rg ? rg.querySelectorAll("button").length : 0, rows: rows.length, columns: xs.size, boxed: rows.filter(b => parseFloat(getComputedStyle(b).borderLeftWidth) > 0).length, cut: rows.filter(b => b.firstElementChild.scrollWidth > b.firstElementChild.clientWidth + 1).length }; });
      log("     ", JSON.stringify(m)); want(!!m && m.tabs === 2 && m.columns === 2 && m.rows >= 10 && !m.boxed && !m.cut, `${name} at ${width}: two columns of open rows, both countries offered, no name cut`);
    }
    if (!seen) log((await page.evaluate(() => document.body.innerText)).slice(0, 400));
    await ctx.close();
  }
} catch (e) { bad++; log("threw", e.message.slice(0, 400)); }
finally { if (browser) await browser.close().catch(() => {}); server.kill(); }
log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
