// The route page's Conditions tab, photographed top to bottom in slices for the 2026-12-25 look review (owner: "make the
// conditions page feel less like it was created by ai in its ui"): a crag route (the score card) and an alpine route
// (the flags card), on the phone and the website. Every Supabase call is answered here: no database. The forecast
// itself is the real one, read from the weather service.   node scripts/oneoff/probe-conditions-look.mjs [prefix] [crag,alpine] [390,1280]
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-conditions-look.mjs");
const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const DIR = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/shots"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const UID = "00000000-0000-4000-8000-0000000000aa";
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const mine = { id: UID, name: "Probe Climber", username: "probeclimber", show_name: true, disciplines: ["trad", "alpine"], trad_grade: "5.10a", availability: [], avail_week: [], terms_accepted_version: "2026-12-25", terms_accepted_at: "2026-12-23T00:00:00Z", photos: [], created_at: "2026-01-01T00:00:00Z" };
const crag = { id: "wa", name: "Index Town Walls", path: "usa.washington.wa", area_type: "crag", lat: 47.82, lng: -121.57, elevation_ft: 600, aspect: "S", rock_type: "granite", season_months: [4, 5, 6, 7, 8, 9, 10] };
const peak = { id: "pk", name: "Sample Peak", path: "usa.washington.pk", area_type: "peak", lat: 47.4751, lng: -120.9026, elevation_ft: 9415 };
const ROUTES = {
  crag: { id: "r1", name: "Godzilla", grade: "5.9", discipline: "trad", style: "trad", area_id: "wa", areas: crag, pitches: 3, length_ft: 300, lat: 47.82, lng: -121.57, aspect: "S", season: "April to October", description: "A steep corner to a finger crack, then a wide finish.", stars: 3.6, star_votes: 41 },
  alpine: { id: "r2", name: "North Ridge", grade: "5.9", commitment_grade: "IV", discipline: "alpine", style: "alpine", area_id: "pk", areas: peak, pitches: 20, length_ft: 2800, lat: 47.4751, lng: -120.9026, elevation_ft: 9415, high_point_ft: 9415, gain_ft: 6200, dist_km: 29, aspect: "N", season: "July to September", description: "A long granite ridge to a high summit.", stars: 4.8, star_votes: 120 },
};
const PRE = process.argv[2] || "now", KINDS = (process.argv[3] || "crag,alpine").split(","), WIDTHS = (process.argv[4] || "390").split(",").map(Number);
let browser, page;
const text = () => page.evaluate(() => document.body.innerText);
const until = async (re, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (re.test(await text())) return true; await page.waitForTimeout(250); } return false; };
try {
  for (let i = 0; i < 120; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 500)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 60000 });
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(body) }).catch(() => {});
  for (const width of WIDTHS) for (const kind of KINDS) {
    const R = ROUTES[kind];
    const ctx = await browser.newContext({ viewport: { width, height: width > 900 ? 1000 : 844 }, serviceWorkers: "block", deviceScaleFactor: 1 });
    page = await ctx.newPage(); page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(180000);
    page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 200)); });
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: JSON.stringify(session) });
    await page.route(/supabase\.co\//, r => {
      const q = r.request(), u = decodeURIComponent(q.url()), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
      if (q.method() === "OPTIONS") return json(r, {});
      if (q.method() !== "GET" && !/\/rpc\//.test(u)) return json(r, one ? {} : [{}]);
      if (/\/auth\/v1\/user/.test(u)) return json(r, user);
      if (/rpc\/my_profile/.test(u)) return json(r, one ? mine : [mine]);
      if (/\/rest\/v1\/profiles\?/.test(u)) return json(r, one ? mine : [mine]);
      if (/\/rest\/v1\/areas\?/.test(u)) return json(r, one ? R.areas : [R.areas]);
      if (/\/rest\/v1\/routes\?/.test(u)) return json(r, one ? R : [R]);
      return json(r, one ? null : []);
    });
    await page.goto(base + "?route=" + R.id, { waitUntil: "domcontentloaded" });
    want(await until(new RegExp(R.name), 150000), `${kind} at ${width}: route drawn`);
    for (let i = 0; i < 120 && /Loading climb/.test(await text()); i++) await page.waitForTimeout(500);
    const t = page.locator("[data-cm-route-tabs] button", { hasText: /^Conditions/ });
    await t.first().click({ timeout: 60000 }).catch(e => log("no Conditions tab", e.message.slice(0, 120)));
    want(await until(/Day by day/i, 90000), `${kind} at ${width}: forecast drawn`);
    await page.waitForTimeout(6000);
    const h = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
    log(`${kind} ${width}: page height ${h}`);
    await page.setViewportSize({ width, height: Math.min(h + 40, 30000) }); await page.waitForTimeout(1500);
    const H = Math.min(await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)), 30000), STEP = width > 900 ? 1400 : 1300;
    for (let y = 0, n = 1; y < H; y += STEP, n++) await page.screenshot({ path: `${DIR}/${PRE}-${kind}-${width}-${String(n).padStart(2, "0")}.png`, clip: { x: 0, y, width, height: Math.min(STEP, H - y) }, fullPage: true }).catch(e => log("shot", e.message.slice(0, 100)));
    await ctx.close();
  }
} catch (e) { bad++; log("threw", e.message.slice(0, 400)); }
finally { if (browser) await browser.close().catch(() => {}); server.kill(); }
log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
