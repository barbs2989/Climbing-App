// The Climbs tab audit of 2026-12-25: a failed or slow read is never a dead end, a wrong answer or a lost search.
// Every Supabase call is answered here: no database.
//   node scripts/oneoff/probe-climbs-audit.mjs [picker|search|finder|jump|latest|objectives|order]   (all when none named)
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-climbs-audit.mjs");
const port = 5423, base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const only = process.argv.slice(2), run = p => !only.length || only.includes(p);
const DIR = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/shots"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const up = await fetch(base).then(r => r.ok).catch(() => false);
const server = up ? { kill() {} } : spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const UID = "00000000-0000-4000-8000-0000000000ab", b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const mine = { id: UID, name: "Probe Climber", username: "probeclimber", show_name: true, location: "Seattle, WA", availability: [], avail_week: [], disciplines: ["trad"], terms_accepted_version: "2026-12-27", terms_accepted_at: "2026-12-23T00:00:00Z", photos: [], created_at: "2026-01-01T00:00:00Z" };
const area = (id, name, area_type, path, route_count) => ({ id, name, area_type, path, route_count, parent_id: path.split(".").slice(-2, -1)[0] || null, region: null, lat: 47, lng: -121 });
const AREAS = [area("usa", "United States", "country", "usa", 5000), area("canada", "Canada", "country", "canada", 900), area("washington", "Washington", "state", "usa.washington", 3000), area("bc", "British Columbia", "state", "canada.bc", 900), area("nw", "Northwest Region", "region", "usa.washington.nw", 100), area("indexwall", "Index Town Walls", "crag", "usa.washington.nw.indexwall", 100), area("castle", "Castle Rock", "crag", "usa.washington.nw.castle", 40), area("castlewall", "Upper Castle", "wall", "usa.washington.nw.castle.castlewall", 40), area("squam", "Squamish", "region", "canada.bc.squam", 900)];
const CLIMBS = Array.from({ length: 100 }, (_, i) => ({ id: "r" + i, name: "Crack " + String(i + 1).padStart(3, "0"), grade: "5.9", grade_num: 9, grade_system: "yds", discipline: "trad", area_id: "indexwall", sort_order: i + 1, stars: null, pitches: 1 }));
const F = { finderPage: null, area: null, areaSearch: 0, objectives: "ok", classics: "ok", routeCalls: 0, states: false }; // what to fail or slow, set by each pass
let browser, page;
try {
  for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 1000)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" })).newPage();
  page.setDefaultTimeout(+process.env.PROBE_TIMEOUT || 40000);
  page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 200)); });
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: JSON.stringify(session) });
  const sleep = ms => new Promise(z => setTimeout(z, ms));
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(body) }).catch(() => {});
  const fail = r => json(r, { message: "canceling statement due to statement timeout", code: "57014" }, 500);
  await page.route(/supabase\.co\//, async r => {
    const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
    if (m === "OPTIONS") return json(r, {});
    if (/\/auth\/v1\/user/.test(u)) return json(r, user);
    if (/rpc\/my_profile/.test(u) || /\/rest\/v1\/profiles\?/.test(u)) return json(r, one ? mine : [mine]);
    if (/rpc\/area_classics/.test(u)) { while (F.classics === "slow") await sleep(200); return json(r, CLIMBS.slice(0, 7).map(c => ({ ...c, name: "Classic " + c.id, classic: true, area_name: "Upper Castle", total: 7 }))); }
    if (/rpc\/routes_in_subtree_count/.test(u)) return json(r, 100);
    if (/rpc\/routes_in_subtree/.test(u)) { const b = q.postDataJSON(); if (b.q) F.routeCalls++; const p = b.off / b.lim; if (F.finderPage === p) return fail(r); return json(r, CLIMBS.slice(b.off, b.off + b.lim)); }
    if (/rpc\/areas_in_subtree/.test(u)) { const b = q.postDataJSON(), hits = AREAS.filter(a => a.name.toLowerCase().includes(b.q.toLowerCase())); if (F.areaSearch && hits.length) await sleep(F.areaSearch); return json(r, hits.map(a => ({ id: a.id, name: a.name, area_type: a.area_type, route_count: a.route_count, parent_name: "x", total: hits.length }))); }
    if (/\/rest\/v1\/saved_areas/.test(u) && m === "GET") return json(r, [{ area_id: "indexwall", created_at: "2026-02-01T00:00:00Z" }]);
    if (/\/rest\/v1\/objectives/.test(u) && m === "GET") { while (F.objectives === "slow") await sleep(200); return F.objectives === "fail" ? fail(r) : json(r, []); }
    if (/\/rest\/v1\/areas/.test(u) && m === "GET") {
      const eq = (u.match(/[?&]id=eq\.([^&]+)/) || [])[1], par = (u.match(/parent_id=eq\.([^&]+)/) || [])[1], inn = (u.match(/[?&]id=in\.\(([^)]*)\)/) || [])[1], pin = (u.match(/parent_id=in\.\(([^)]*)\)/) || [])[1];
      if (eq && F.area === eq) return fail(r);
      const list = s => s.replace(/"/g, "").split(",");
      const rows = eq ? AREAS.filter(a => a.id === eq) : par ? AREAS.filter(a => a.parent_id === par) : inn ? AREAS.filter(a => list(inn).includes(a.id)) : pin ? AREAS.filter(a => list(pin).includes(a.parent_id)) : /parent_id=is\.null/.test(u) ? AREAS.filter(a => !a.parent_id) : [];
      if (pin && F.states) return fail(r);
      return json(r, one ? rows[0] || null : rows);
    }
    if (/\/rest\/v1\/routes\?/.test(u) && /area_id=eq\.indexwall/.test(u)) return json(r, CLIMBS);
    return json(r, one ? null : []);
  });
  const body = () => page.evaluate(() => document.body.innerText);
  const shot = n => page.screenshot({ path: `${DIR}/climbs-${n}.png` });
  const btn = (name, exact = true) => page.getByRole("button", { name, exact }).first();
  const tab = async n => { await page.locator('[aria-label="Primary"]').getByRole("button", { name: n }).click(); await page.waitForTimeout(500); };
  const has = (re, ms = +process.env.PROBE_TIMEOUT || 40000) => page.waitForFunction(([s, f]) => new RegExp(s, f).test(document.body.innerText), [re.source, re.flags], { timeout: ms }).then(() => true, () => false);
  const open = async () => { await page.goto(base, { waitUntil: "load", timeout: 120000 }); await page.waitForSelector('[aria-label="Primary"]', { timeout: 60000 }); await page.evaluate(async () => { for (const d of await indexedDB.databases()) if (/query|cache/i.test(d.name)) indexedDB.deleteDatabase(d.name); }); await tab(/Climbs/); };
  const wa = async () => { await page.getByLabel("Select a state").selectOption("washington"); await has(/Search Washington/i); };
  const pass = async (name, fn) => { if (!run(name)) return; log("— " + name); try { await open(); await fn(); } catch (e) { bad++; log("ERROR", name, e.message.slice(0, 300)); await shot("error-" + name).catch(() => {}); } };

  await pass("picker", async () => {
    await page.getByLabel("Select a country").selectOption("canada"); await page.getByLabel(/Select a (province|state)/).selectOption("bc"); await has(/Squamish/);
    await btn("All areas").click(); await page.waitForTimeout(500); want(await page.getByLabel("Select a country").inputValue() === "canada", "back from British Columbia, the picker is still on Canada"); await shot("picker");
  });
  await pass("search", async () => {
    await wa(); const box = page.getByLabel("Search areas, crags, peaks"); await box.fill("zzz"); want(await has(/No areas match/), "words that match nothing say so");
    F.areaSearch = 4000; await box.fill("index"); await page.waitForTimeout(1500); const t = await body(); want(!/No areas match/.test(t), "while the next words are searched, it does not say No areas match"); await shot("search-busy"); want(await has(/Index Town Walls/), "then the answer lands"); F.areaSearch = 0;
    await btn("Routes").click(); F.routeCalls = 0; await page.getByLabel("Search routes").fill(""); await page.getByLabel("Search routes").pressSequentially("crack", { delay: 60 }); await has(/Crack 001/); await page.waitForTimeout(500);
    want(F.routeCalls <= 2, "typing five letters asks once or twice, not five times (" + F.routeCalls + ")"); want(/first 40/.test(await body()), "a list cut at 40 says so");
  });
  await pass("finder", async () => {
    await wa(); await btn("Route finder").click(); await page.locator('[role="button"]', { hasText: "Northwest Region" }).first().click(); await has(/Crack 001/);
    F.finderPage = 1; await btn("Load more").click(); want(await has(/Couldn['’]t load more climbs/), "a page that fails says so, at the foot of the list"); await shot("finder-fail"); F.finderPage = null;
    const again = page.getByRole("button", { name: /^(Try again|Load more)$/ }).last(); await again.click(); await has(/Crack 0(41|81)/); want(/Crack 041/.test(await body()), "asking again brings that page, not the one after it");
    await page.getByLabel("Search routes").fill("crack"); await page.waitForTimeout(900);
    await tab(/Home/); await tab(/Climbs/); await page.waitForTimeout(1200);
    want(await page.getByLabel("Search routes").inputValue().catch(() => "") === "crack" && /Searching in/i.test(await body()), "another tab and back keeps the finder's words and place"); await shot("finder-back");
    await page.locator('[aria-label="Area path"]').getByRole("button", { name: "Washington" }).click(); await btn("Route finder").click(); await page.waitForTimeout(500); want(await page.getByLabel("Search routes").inputValue() === "", "opened afresh from the area page, the finder is empty");
  });
  await pass("jump", async () => {
    await wa(); F.area = "indexwall"; await page.getByLabel("Search areas, crags, peaks").fill("index"); await has(/Index Town Walls/); await page.locator('[role="button"]', { hasText: "Index Town Walls" }).first().click();
    want(await has(/Couldn['’]t open that page/, 25000), "a search hit that cannot be read says so"); want(!/Not on file yet/.test(await body()), "and claims nothing about the place"); await shot("jump-fail");
    F.area = null; await btn("Try again").click().catch(() => {}); want(await has(/100 climbs/), "Try again opens it"); await page.waitForTimeout(400); want(/Northwest Region/.test(await page.locator('[aria-label="Area path"]').innerText().catch(() => "")), "with its whole path");
  });
  await pass("latest", async () => {
    F.area = "indexwall"; await tab(/Logbook/); await btn("Saved").click(); await has(/Index Town Walls/); await page.getByRole("button", { name: /Index Town Walls/ }).first().click();
    want(await has(/Couldn['’]t open that page/, 25000), "a saved area that cannot be read says so");
    await tab(/Home/); await page.getByRole("button", { name: /near me/i }).first().click(); await page.waitForTimeout(2500);
    want(!/Couldn['’]t open that page/.test(await body()) && await page.locator('[data-area-jump]').count() === 0 && await page.locator('[aria-label="Primary"] [aria-current="page"]').innerText().catch(() => "") !== "Home", "Near me, asked for after it, is not covered by that failure"); await shot("latest"); F.area = null;
  });
  // Classic climbs, then Suggested climbs, directly above the list of areas (owner note, 2026-12-26).
  await pass("order", async () => {
    const tops = child => page.evaluate(name => { const top = re => { const el = [...document.querySelectorAll("h2,button,[role=button]")].find(e => re.test(e.textContent.trim()) && e.getBoundingClientRect().height); return el ? Math.round(el.getBoundingClientRect().top + scrollY) : null; }; return { search: top(/^Search /), classics: top(/^Classic climbs · 7/i), suggested: top(/^Suggested climbs/), area: top(new RegExp("^" + name)) }; }, child);
    const rising = t => [t.search, t.classics, t.suggested, t.area].every((v, i, a) => v != null && (!i || v > a[i - 1]));
    F.classics = "slow"; await page.getByLabel("Select a state").selectOption("washington"); await has(/Northwest Region/); want(await has(/Loading classic climbs/), "classics still loading hold their place"); const before = (await tops("Northwest Region")).area;
    F.classics = "ok"; await has(/Classic climbs · 7/i); await has(/Suggested climbs/); await page.waitForTimeout(800);
    for (const [name, child] of [["state", "Northwest Region"], ["region", "Castle Rock"], ["crag", "Upper Castle"]]) {
      if (name !== "state") { await page.locator('[role="button"],button', { hasText: name === "region" ? "Northwest Region" : "Castle Rock" }).last().click(); await has(new RegExp("Search " + (name === "region" ? "Northwest" : "Castle"), "i")); await has(/Classic climbs · 7/i); await has(/Suggested climbs/); await page.waitForTimeout(800); }
      const t = await tops(child); want(rising(t), name + ": search, classics, suggested, areas, in that order " + JSON.stringify(t)); if (name === "state") log("     the areas list moved " + (t.area - before) + "px when the classics landed");
      await page.screenshot({ path: `${DIR}/climbs-order-${name}.png`, fullPage: true });
    }
  });
  F.objectives = "slow";
  await pass("objectives", async () => {
    await wa(); await btn(/objectives/i, false).click(); await page.waitForTimeout(600); want(!/No objectives here yet/.test(await body()), "objectives still loading are not called empty"); await shot("obj-slow");
    F.objectives = "fail"; await page.waitForTimeout(12000); const t = await body(); want(!/No objectives here yet/.test(t) && /Couldn['’]t load your objectives/.test(t), "objectives that failed say so"); await shot("obj-fail");
  });
  F.objectives = "ok";
} catch (e) { bad++; log("ERROR", e.message); if (page) await page.screenshot({ path: DIR + "/climbs-error.png" }).catch(() => {}); }
finally { if (browser) await browser.close().catch(() => {}); server.kill(); }
process.exit(bad ? 1 : 0);
