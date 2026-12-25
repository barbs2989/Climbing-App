// The Logbook audit of 2026-12-25: loading and failed reads are never called empty, "✓ Logged" shows its climb once,
// and custom lists and plans can be renamed and deleted. Every Supabase call is answered here: no database.
//   node scripts/oneoff/probe-logbook-audit.mjs [reads|loaded]   (both when none named; reuses a server already on 5417)
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-logbook-audit.mjs");
const port = 5417, base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const only = process.argv.slice(2), run = p => !only.length || only.includes(p);
const DIR = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/shots"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const up = await fetch(base).then(r => r.ok).catch(() => false);
const server = up ? { kill() {} } : spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const UID = "00000000-0000-4000-8000-0000000000aa", b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const mine = { id: UID, name: "Probe Climber", username: "probeclimber", show_name: true, bio: "Weekend trad.", location: "Seattle, WA", availability: ["weekends"], avail_week: ["sat_am", "sat_pm", "sun_am", "sun_pm"], disciplines: ["sport", "trad", "alpine", "mountaineering", "ice", "bouldering"], sport_grade: "5.11a", trad_grade: "5.10a", boulder_grade: "V4", climb_grades: { trad: { role: "lead", follow: "5.10d" }, alpine: { grade: "5.8", role: "lead" } }, level: "Intermediate", climbing_since: 2015, hiking_speed_ft_hr: 1200, skills: ["Rope soloing"], certifications: ["WFR"], cert_expiry: { WFR: "2024-05-01" }, belay_devices: { atc: "Expert" }, resume_public: true, terms_accepted_version: "2026-12-23", terms_accepted_at: "2026-12-23T00:00:00Z", photos: [], created_at: "2026-01-01T00:00:00Z" };
const route = (id, name, grade, discipline, st) => ({ id, name, grade, discipline, style: discipline, area_id: st, areas: { id: st, name: st === "wa" ? "Index Town Walls" : "Smith Rock", path: "usa." + (st === "wa" ? "washington" : "oregon") + "." + st, area_type: "crag" } });
const ROUTES = [route("r1", "Godzilla", "5.9", "trad", "wa"), route("r2", "Princely Ambitions", "5.9", "trad", "wa"), route("r3", "Chain Reaction", "5.12c", "sport", "or")];
const lg = (id, r, tick, d) => ({ id, user_id: UID, route_id: r, discipline: "trad", date_climbed: d, created_at: d + "T12:00:00Z", trip_report_visibility: "public", tick_type: tick, stars: 4, cond_tags: [], photos: [], partners: [] });
const LOGS = [lg("l1", "r1", "Lead", "2026-09-12"), lg("l2", "r2", "Onsight", "2026-08-02"), lg("l3", "r3", "Redpoint", "2026-07-02")];
let lists = [{ id: "00000000-0000-4000-8000-0000000000c1", user_id: UID, name: "Index warm-ups", description: "", route_ids: ["r1", "r2"], shared: true, created_at: "2026-02-01T00:00:00Z" }];
const day = { days: [{ title: "Day 1", objective: "Climb", hours: 6, miles: 2, gainFt: 500 }] };
let plans = [{ route_id: "r1", itinerary: day }, { route_id: "area:smith", itinerary: day }];
let mode = "slow", refuse = false, browser, page;
try {
  for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 1000)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" })).newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 200)); });
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) log("console", m.text().slice(0, 300)); });
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: JSON.stringify(session) });
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(body) }).catch(() => {});
  await page.route(/supabase\.co\//, async r => {
    const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
    if (m === "OPTIONS") return json(r, {});
    if (/\/auth\/v1\/user/.test(u)) return json(r, user);
    if (/rpc\/my_profile/.test(u)) return json(r, one ? mine : [mine]);
    const del = m === "DELETE";
    if (/\/rest\/v1\/(climb_logs|user_lists|user_itineraries|saved_areas)/.test(u) && m === "GET" && !one) {
      while (mode === "slow") await new Promise(z => setTimeout(z, 200)); // held until the slow pass is over, so a busy box cannot let the answer in early
      if (mode === "fail") return json(r, { message: "timeout", code: "57014" }, 500);
    }
    if (/\/rest\/v1\/profiles\?/.test(u)) return json(r, one ? mine : [mine]);
    if (/\/rest\/v1\/climb_logs/.test(u) && m === "GET") return json(r, one ? null : LOGS);
    if (/my_done_objectives/.test(u)) return json(r, ["r1"]);
    if (/\/rest\/v1\/objectives/.test(u)) return json(r, [{ route_id: "r1", created_at: "2026-02-01T00:00:00Z" }]);
    if (/\/rest\/v1\/user_lists/.test(u)) {
      if (del) { if (refuse) return json(r, []); const gone = lists.filter(l => u.includes(l.id)); lists = lists.filter(l => !u.includes(l.id)); return json(r, gone.map(l => ({ id: l.id }))); }
      if (m === "PATCH") { Object.assign(lists[0], q.postDataJSON()); return json(r, one ? lists[0] : lists); }
      return json(r, lists);
    }
    if (/\/rest\/v1\/user_itineraries/.test(u)) { if (del) { plans = plans.filter(p => !u.includes("eq." + p.route_id)); return json(r, null, 200); } return json(r, plans); }
    if (/\/rest\/v1\/areas/.test(u) && !one && /smith/.test(u)) return json(r, [{ id: "smith", name: "Smith Rock Gorge", area_type: "crag" }]);
    if (/\/rest\/v1\/routes\?/.test(u)) return json(r, one ? ROUTES.find(x => u.includes(x.id)) || null : ROUTES.filter(x => u.includes(x.id)));
    return json(r, one ? null : []);
  });
  const body = () => page.evaluate(() => document.body.innerText);
  const shot = n => page.screenshot({ path: `${DIR}/${n}.png` });
  const btn = (name, exact = true) => page.getByRole("button", { name, exact }).first();
  const go = async (name) => { await btn(name).click(); await page.waitForTimeout(700); };
  const open = async m => { mode = m; await page.goto(base, { waitUntil: "load", timeout: 120000 }); await page.waitForSelector('[aria-label="Primary"]', { timeout: 45000 }); await page.locator('[aria-label="Primary"]').getByRole("button", { name: /Logbook/ }).click(); await page.waitForTimeout(800); };
  // 1. still loading, then failed: nothing may read as empty
  for (const m of run("reads") ? ["slow", "fail"] : []) {
    await open(m); if (m === "fail") await page.waitForTimeout(9000);
    await go("Completed"); let t = await body(); await shot("log-" + m); want(!/Log your completed climbs here|\b0 logged climbs/.test(t), m + ": Completed is not called empty"); want(m === "slow" ? /Loading your climbs/.test(t) : /Couldn’t load your climbs/.test(t), m + ": Completed says so");
    await go("Saved"); t = await body(); want(!/No saved areas yet/.test(t), m + ": Saved areas is not called empty");
    await go("Itineraries"); t = await body(); want(!/Create a day plan/.test(t), m + ": Itineraries is not called empty"); await shot("itin-" + m);
    await go("Objectives"); t = await body(); want(!/No custom lists yet/.test(t), m + ": custom lists are not called empty");
  }
  // 2. loaded
  if (run("loaded")) {
  await open("ok"); await page.waitForTimeout(3000);
  await btn(/Logged ›/).click(); await page.waitForTimeout(700); want(await page.locator("#asc-0").count() === 1, "✓ Logged opens Completed at the climb"); await shot("focus");
  const hot = () => page.evaluate(() => { const e = document.querySelector("#asc-0"); return e ? getComputedStyle(e).borderColor : ""; }); const lit = await hot(); await page.waitForTimeout(3200); const calm = await hot(); want(lit !== calm, "the climb is lit, then fades");
  await go("Saved"); await go("Completed"); await page.waitForTimeout(200); want(await hot() === calm, "coming back to Completed does not jump to it again");
  await btn("Aid").click(); await page.waitForTimeout(300); want(/No Aid climbs logged yet/.test(await body()), "a chip with no climbs says so");
  await btn("Sport").click(); await page.getByLabel("Filter by location").selectOption("Washington"); await page.waitForTimeout(300); want(/No Sport climbs logged in Washington yet/.test(await body()), "with a location picked, the empty line names it"); await shot("filters");
  await go("Saved"); await go("Itineraries"); await page.waitForTimeout(800); want(/Smith Rock Gorge/.test(await body()), "a crag plan with no crew names its crag"); await shot("itins");
  await btn("Delete your plan for Godzilla").click(); await page.waitForTimeout(400); await shot("itin-ask"); await btn("Delete plan").click(); await page.waitForTimeout(400); await page.getByRole("alertdialog").getByRole("button", { name: "Delete plan" }).click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(900); want(!plans.some(p => p.route_id === "r1") && !/Godzilla/.test(await body()), "a plan can be deleted");
  await go("Objectives"); await btn(/^Index warm-ups/).click(); await page.waitForTimeout(400); await btn("Edit name & description").click(); await page.getByLabel("Name of Index warm-ups").fill("Index classics"); await shot("list-edit"); await btn("Save changes").click(); await page.waitForTimeout(900); want(lists[0].name === "Index classics" && /Index classics/.test(await body()), "a list can be renamed");
  const kill = async () => { await btn("Delete this list").click(); await page.waitForTimeout(400); await shot("list-ask"); await page.getByRole("alertdialog").getByRole("button", { name: "Delete list" }).click(); await page.waitForTimeout(1200); };
  refuse = true; await kill(); want(/Index classics/.test(await body()), "a refused delete puts the list back"); await shot("list-refused");
  refuse = false; if (!(await btn("Delete this list").count())) await btn(/^Index classics/).click(); await page.waitForTimeout(300); await kill(); want(!lists.length && /No custom lists yet/.test(await body()), "a list can be deleted");
  }
} catch (e) { bad++; log("ERROR", e.message); if (page) await page.screenshot({ path: DIR + "/error.png" }).catch(() => {}); }
finally { if (browser) await browser.close().catch(() => {}); server.kill(); }
process.exit(bad ? 1 : 0);
