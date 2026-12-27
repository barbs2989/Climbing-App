// EVERY PAGE, photographed at phone width for the page-by-page mock-ups (owner note 2026-12-25: "We can implement more
// things that we did with the home and climbs page on all pages ... less boxes. More branding ... Go through all the
// pages. Let's create a mock up one by one"). For each screen this saves a full-height picture AND the drawn page as
// HTML (scripts removed), so a proposed look can be drawn on the real screen without the dev server.
// Every Supabase call is answered here: no database. What a screen asked for and got nothing back is listed in
// asked.json, so a later run can fill it.
//   OUT=dir node scripts/oneoff/probe-pages-look.mjs [screen,screen]
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { ROUTE_EXTRA, TOPO_SVG } from "./probe-pages-look-fixture.mjs";
if (!process.env.CI) assertQuietBox("probe-pages-look.mjs");
const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const DIR = process.env.OUT || (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/pages-look"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false", VITE_USE_DB: "true", VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || "https://probe.supabase.co", VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || "probe" } });
const id = n => "00000000-0000-4000-8000-0000000000" + n, UID = id("aa"), MATE = id("bb"), OTHER = id("cc"), REQ = id("ee"), CREW = id("d1"), CREW2 = id("d2"), CREW3 = id("d3"), CREW4 = id("d4");
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const mine = { id: UID, name: "Robin Calder", username: "robincalder", show_name: true, location: "Leavenworth, WA", bio: "Weekend alpine, weekday cragging. Happy to carry the rope.", disciplines: ["trad", "alpine", "sport"], trad_grade: "5.10a", sport_grade: "5.11a", alpine_grade: "5.8", years_climbing: 9, availability: [], avail_week: [], terms_accepted_version: "2026-12-25", terms_accepted_at: "2026-12-23T00:00:00Z", photos: [], created_at: "2026-01-01T00:00:00Z" };
const mate = { id: MATE, name: "River Walker", username: "riverwalker", show_name: true, avatar: null, location: "Seattle, WA", disciplines: ["trad", "alpine"], trad_grade: "5.9", availability: [], avail_week: [] };
const other = { id: OTHER, name: "Morgan Hill", username: "morganhill", show_name: true, avatar: null, location: "Index, WA", disciplines: ["trad"], trad_grade: "5.10c", availability: [], avail_week: [] };
const asker = { id: REQ, name: "Dana Whitfield", username: "danaw", show_name: true, avatar: null, location: "Leavenworth, WA", disciplines: ["trad", "alpine"], trad_grade: "5.9", availability: [], avail_week: [] };
const PEOPLE = [mine, mate, other, asker];
const ymd = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const area = { id: "wa", name: "Index Town Walls", path: "usa.washington.wa", area_type: "crag", parent_id: "us_washington", lat: 47.82, lng: -121.57, route_count: 2, description: "Steep granite above the Skykomish River, a short walk from the road." };
const R = (i, name, grade, extra) => ({ id: i, name, grade, discipline: "trad", style: "trad", area_id: "wa", areas: area, pitches: 3, length_ft: 300, lat: 47.82, lng: -121.57, description: "A steep corner to a finger crack, then a wide finish on good holds.", approach: "Ten minutes from the parking lot on a good trail. Turn left at the first fork and follow the wall to the big corner.", descent: "Rappel the route with one 70m rope.", gear: "Doubles to 3 inches.", stars: 3.6, star_votes: 41, season: "May to October", aspect: "S", ...extra });
Object.assign(area, ROUTE_EXTRA.area_wa);
const CRAG = [R("r1", "Godzilla", "5.9"), R("r2", "Princely Ambitions", "5.9", { pitches: 2, length_ft: 180, stars: 3.2, star_votes: 18 })];
// A fuller climb, so the route page draws the sections a thin crag row leaves out (pitches, descent, trip plan, hazards, what to bring).
const peakArea = { id: "pk", name: "Sample Peak", path: "usa.washington.pk", area_type: "peak", parent_id: "us_washington", lat: 48.51, lng: -121.06, route_count: 1 };
const ALPINE = { id: "r3", name: "West Ridge", grade: "5.6", alpine_grade: "III", discipline: "alpine", style: "alpine", area_id: "pk", areas: peakArea, pitches: 6, length_ft: 900, lat: 48.51, lng: -121.06, gain_ft: 5600, dist_km: 12.8, high_point_ft: 8815, stars: 4.6, star_votes: 212, season: "July to September", aspect: "W", rock: "Gneiss", fa: "1940",
  description: "A long, exposed ridge of solid rock above a glacier basin. The climbing is easy for the grade and the position is the reason to go.",
  approach: "Follow the climbers' trail up the basin to the high camps, then cross the snowfield to the couloir below the notch.", descent_text: "Reverse the ridge to the notch, then downclimb or rappel the gully beside the couloir.", beta: "Stay on the crest. The crux tower is passed on its left side.", crux: "A short steep step on the tower.",
  gear: "A light rack to 2 inches, long slings.", hazards: ["Loose rock in the couloir", "Moat at the couloir base late season"], what_to_bring: ["Ice axe", "Crampons", "Helmet"], pro_tips: ["Start before dawn so the couloir is frozen."], features: ["Ridge", "Glacier"],
  pitch_detail: [1, 2, 3, 4, 5, 6].map(n => ({ pitch: n, grade: n === 4 ? "5.6" : "5.4", length_ft: 150, description: n === 4 ? "Pass the tower on its left by a steep step." : "Blocky ridge crest with good belays." })),
  waypoints: [{ type: "Trailhead", name: "Basin trailhead", lat: 48.49, lng: -121.08, elev_ft: 3200 }, { type: "Campsite", name: "High camp", lat: 48.505, lng: -121.065, elev_ft: 6400 }, { type: "Summit", name: "Summit", lat: 48.51, lng: -121.06, elev_ft: 8815 }],
  itinerary: { days: [{ title: "Walk in to high camp", objective: "High camp", note: "Steady climb up the basin.", gainFt: 3200, lossFt: 0, hours: 4, miles: 3.5, packLb: 35, schedule: [] }, { title: "Summit and walk out", objective: "Summit", note: "Couloir at first light, ridge by mid-morning.", gainFt: 2400, lossFt: 5600, hours: 11, miles: 4.5, packLb: 20, schedule: [] }], cal: null, totalNote: null } };
const rosters = await import("../../lib/rosters.js");
const peakRoute = p => ({ id: "probe_" + p.id, name: "Standard Route", grade: "Class 3", discipline: "mountaineering", style: "mountaineering", area_id: p.id, areas: { id: p.id, name: p.name, path: "usa.x." + p.id, area_type: "peak" } });
const peaks = [...rosters.PEAK_ROSTERS.bulgers.slice(0, 23), ...rosters.PEAK_ROSTERS.cascade.slice(0, 4)].filter((p, i, a) => a.findIndex(x => x.id === p.id) === i);
const fifty = rosters.FIFTY_CLASSICS.filter(e => e.id && !e.closed).slice(8, 20).map(e => ({ id: e.id, name: e.route, grade: "5.8", discipline: "alpine", style: "alpine", area_id: "a_" + e.id, areas: { id: "a_" + e.id, name: e.peak, path: "usa.x.a", area_type: "peak" } }));
Object.assign(CRAG[0], ROUTE_EXTRA.r1); Object.assign(ALPINE, ROUTE_EXTRA.r3);
const ROUTES = [...CRAG, ALPINE, ...peaks.map(peakRoute), ...fifty];
const LOGS = [...peaks.map(peakRoute), ...fifty, CRAG[1]].map((r, i) => ({ id: "00000000-0000-4000-8000-" + String(100000000000 + i), user_id: UID, route_id: r.id, discipline: r.discipline, date_climbed: "2026-0" + (1 + i % 9) + "-1" + (i % 9), created_at: "2026-10-01T00:00:00Z", trip_report_visibility: "public", tick_type: r.discipline === "mountaineering" ? "Summit" : "Redpoint", summited: true, stars: 4, notes: i % 5 === 0 ? "Dry rock and a cold start. The upper ridge was quicker than we planned for." : null, cond_tags: i % 5 === 0 ? ["Dry"] : [], photos: [], partners: [] }));
const member = (u, extra) => ({ user_id: u, status: "confirmed", joined_at: "2026-12-01T00:00:00Z", gear_extras: [], gear_claims: [], ...extra });
const crew = (i, r, dates, extra) => ({ id: i, route_id: r, created_by: UID, dates, cap: 4, share_token: i, share_on: true, created_at: "2026-12-01T00:00:00Z", crew_past_state: [], crew_float_filings: [], crew_removal_votes: [], crew_day_acks: [], crew_members: [member(UID, { gear_extras: ["Rope"] }), member(MATE, { gear_claims: ["Rope"] })], ...extra });
const ack = (u, d) => ({ user_id: u, date: d, rank: null });
const CREWS = [
  crew(CREW, "r1", [ymd(5), ymd(6)], { crew_day_acks: [ack(UID, ymd(5))], crew_members: [member(UID, { gear_extras: ["Rope"] }), member(MATE, { gear_claims: ["Rope"] }), member(REQ, { status: "pending", note: "I have a 70m rope and a double rack." })] }),
  crew(CREW2, "r2", [ymd(12)], { agreed_date: ymd(12), crew_day_acks: [ack(UID, ymd(12)), ack(MATE, ymd(12))] }),
  crew(CREW3, "r2", [ymd(20)], { created_by: OTHER, crew_members: [member(OTHER), member(UID, { status: "invited" })] }),
  // A crew whose day has passed, so Past crews has a row (third pass, 2026-12-26).
  crew(CREW4, "r2", [ymd(-6)], { agreed_date: ymd(-6), crew_day_acks: [ack(UID, ymd(-6)), ack(MATE, ymd(-6))], crew_members: [member(UID), member(MATE), member(OTHER)] }),
];
const CONNS = [{ id: id("f1"), requester: REQ, addressee: UID, status: "pending", note: "We met at Index last month.", created_at: "2026-12-20T00:00:00Z", responded_at: null }, { id: id("f2"), requester: UID, addressee: MATE, status: "accepted", note: null, created_at: "2026-11-01T00:00:00Z", responded_at: "2026-11-02T00:00:00Z" }, { id: id("f3"), requester: OTHER, addressee: UID, status: "accepted", note: null, created_at: "2026-10-01T00:00:00Z", responded_at: "2026-10-02T00:00:00Z" }];
const COUNTRIES = [{ id: "usa", name: "United States", path: "usa", parent_id: null, area_type: "country", route_count: 14620 }];
const STATES = [{ id: "us_washington", name: "Washington", path: "usa.washington", parent_id: "usa", area_type: "state", route_count: 14620 }];
// A region with areas under it, and a crag with walls: the two page orders the leaf crag "wa" does not draw.
const TREE = [["skykomish", "Skykomish Valley", "usa.washington.skykomish", "region", "us_washington", 812], ["castle", "Castle Rock", "usa.washington.skykomish.castle", "crag", "skykomish", 240], ["baring", "Baring Wall", "usa.washington.skykomish.baring", "crag", "skykomish", 64], ["upper", "Upper Castle", "usa.washington.skykomish.castle.upper", "wall", "castle", 140], ["lower", "Lower Castle", "usa.washington.skykomish.castle.lower", "wall", "castle", 100]].map(([id, name, path, area_type, parent_id, route_count]) => ({ id, name, path, area_type, parent_id, route_count, lat: 47.8, lng: -121.5, blurb: "Granite walls above the river, from short sport climbs beside the road to long trad lines on the upper cliffs." }));
let EXTRA = {}; try { EXTRA = (await import("./probe-pages-look-fixture.mjs")).default({ id, UID, MATE, OTHER, REQ, ymd, area, PEOPLE }); } catch (e) { console.log("no extra answers:", e.message); }
// The look the owner chose for each screen (2026-12-25, "do all that you recommend but leave log a climb alone"): a = open rows, b = quiet cards.
// Home, Climbs and Log a climb are protected: a source line that draws a box there is never changed for another screen.
const LOOKS = { friends: "a", requests: "b", "crews-mine": "b", "crews-mine-day": "b", "crews-find": "a", groups: "a", "groups-events": "a", "groups-discover": "a", "group-open": "a", logbook: "a", "logbook-completed": "a", "logbook-challenges": "a", "logbook-saved": "a", profile: "a", climber: "a", ranks: "a", notifications: "a", menu: "b", settings: "a", area: "b", "route-overview": "b", "route-plan": "b", "route-conditions": "b", "route-reports": "a", "route-safety": "b", "route-find": "a", "route-photos": "a", "route2-overview": "b", "route2-plan": "b", "route2-conditions": "b", "route2-safety": "b", home: "keep", climbs: "keep", "log-a-climb": "keep" };
const RESTYLE = readFileSync(new URL("./pages-look-restyle.js", import.meta.url), "utf8"), marks = {};
const ONLY = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2].split(",") : null;
const asked = {}; let screen = "boot";
let browser, page;
const text = () => page.evaluate(() => document.body.innerText);
const until = async (re, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (re.test(await text())) return true; await page.waitForTimeout(250); } return false; };
const snap = async name => { const html = await page.evaluate(() => { const d = document.documentElement.cloneNode(true); d.querySelectorAll("script,link[rel=modulepreload],link[rel=manifest],#cm-boot,#cm-splash,vite-error-overlay").forEach(n => n.remove()); const b = document.createElement("base"); b.href = "https://barbs2989.github.io/Climbing-App/"; d.querySelector("head").prepend(b); return "<!DOCTYPE html>" + d.outerHTML; }); writeFileSync(`${DIR}/${name}.html`, html); };
// tall: grow the window to the page's height so one picture holds the whole screen. A pop-up is fixed to the window, so it is photographed as the phone shows it.
const shot = async (name, tall = true) => { await page.waitForTimeout(1200); const vp = page.viewportSize(); if (tall) { const h = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, ...[...document.querySelectorAll("#appscroll,[role=dialog]")].map(n => n.scrollHeight + 140))); if (h > vp.height) { await page.setViewportSize({ width: vp.width, height: Math.min(h + 90, 9000) }); await page.waitForTimeout(900); } } await page.screenshot({ path: `${DIR}/${name}.png` }); await snap(name); const pop = /^pop-/.test(name); if (LOOKS[name] || pop) { await page.addScriptTag({ content: RESTYLE }); marks[name] = { look: pop ? "a" : LOOKS[name], marks: await page.evaluate(([l, pop]) => window.__restyle(l === "keep" ? "a" : l, pop ? { dry: true, root: "dialog" } : { dry: true }), [pop ? "a" : LOOKS[name], pop]) }; } await page.setViewportSize(vp); log("shot ", name); };
try {
  for (let i = 0; i < 240; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 500)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 60000 });
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*", "content-range": Array.isArray(body) ? `0-${Math.max(0, body.length - 1)}/${body.length}` : "*/*" }, body: JSON.stringify(body) }).catch(() => {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: "block" });
  page = await ctx.newPage(); page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(180000);
  page.on("pageerror", e => { log("pageerror", screen, e.message.slice(0, 200)); });
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: JSON.stringify(session) });
  await page.route(/supabase\.co\//, r => {
    const q = r.request(), u = decodeURIComponent(q.url()), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
    if (q.method() === "OPTIONS") return json(r, {});
    if (/storage\/v1\/object\/public\/topo-photos/.test(u)) return r.fulfill({ contentType: "image/svg+xml", body: TOPO_SVG }).catch(() => {});
    const what = (u.match(/\/(?:rest\/v1|auth\/v1|storage\/v1)\/([a-z_/]+)/) || [])[1] || u.slice(0, 80);
    for (const [k, v] of Object.entries(EXTRA)) if (what === k) { const body = typeof v === "function" ? v(u, q) : v; if (body !== undefined) return json(r, one && Array.isArray(body) ? body[0] || null : body); }
    if (q.method() !== "GET" && !/\/rpc\//.test(u)) return json(r, one ? {} : [{}]);
    if (/\/auth\/v1\/user/.test(u)) return json(r, user);
    if (/rpc\/my_profile/.test(u)) return json(r, one ? mine : [mine]);
    if (/\/rest\/v1\/profiles\?/.test(u)) { const rows = PEOPLE.filter(p => u.includes(p.id)); return json(r, one ? rows[0] || mine : rows.length ? rows : /id=in|id=eq/.test(u) ? [] : PEOPLE); }
    if (/\/rest\/v1\/connections\?/.test(u)) return json(r, CONNS);
    if (/\/rest\/v1\/crews\?/.test(u)) return json(r, one ? CREWS[0] : CREWS);
    if (/profile_tracked_lists/.test(u)) return json(r, one ? { keys: ["fifty", "bulgers", "cascade"] } : [{ keys: ["fifty", "bulgers", "cascade"] }]);
    if (/\/rest\/v1\/climb_logs\?/.test(u)) return json(r, /select=id&|select=route_id&/.test(u) ? [] : LOGS);
    if (/\/rest\/v1\/areas\?/.test(u) && /area-(region|crag)|wide-region/.test(screen)) { const hit = TREE.find(x => new RegExp("[?&]id=eq\\." + x.id + "(&|$)").test(u)); if (hit) return json(r, one ? hit : [hit]); const kids = (u.match(/parent_id=eq\.([a-z_]+)/) || [])[1]; if (kids) return json(r, TREE.filter(x => x.parent_id === kids)); }
    if (/\/rest\/v1\/areas\?/.test(u)) { if (/parent_id=(eq\.wa|in\.\(wa\))(&|$)/.test(u)) return json(r, []); if (/parent_id=is\.null/.test(u)) return json(r, COUNTRIES); if (/parent_id=in\./.test(u) && !/us_washington/.test(u)) return json(r, STATES); if (/us_washington|parent_id=eq\.us_w/.test(u) && !/id=eq\.wa/.test(u) && /parent_id/.test(u)) return json(r, [area]); return json(r, one ? area : [area]); }
    if (/\/rest\/v1\/routes\?/.test(u)) { if (/area_id=(eq|in)[.(]+wa/.test(u)) return json(r, one ? CRAG[0] : CRAG); const rows = ROUTES.filter(x => u.includes(x.id)).map(x => /area-(region|crag)|wide-region/.test(screen) && x.area_id === "wa" ? { ...x, area_id: "upper", areas: TREE[3] } : x); return json(r, one ? rows[0] || null : rows); }
    (asked[screen] = asked[screen] || {})[what] = (u.split("?")[1] || "").slice(0, 400);
    return json(r, one ? null : []);
  });
  const go = async q => { await page.goto(base + q, { waitUntil: "domcontentloaded" }); await page.getByRole("button", { name: "Crews", exact: true }).last().waitFor({ timeout: 180000 }); };
  const doing = n => { const on = !ONLY || ONLY.includes(n) || /^wide-/.test(n) && ONLY.includes("wide"); if (on) screen = n; return on; };
  const menu = async label => { await go(""); await page.getByRole("button", { name: /menu/i }).last().click(); await page.waitForTimeout(600); if (label) await page.getByRole("button", { name: label }).first().click(); };
  const bar = async name => { await go(""); await page.getByRole("button", { name, exact: true }).last().click(); await page.waitForTimeout(800); };
  const step = async (name, fn) => { if (!doing(name)) return; try { await fn(); } catch (e) { bad++; log("FAIL ", name, e.message.slice(0, 300)); await shot(name + "-failed", false).catch(() => {}); } };

  await step("home", async () => { await go(""); want(await until(/Your next climb|Good (morning|afternoon|evening)/i), "home drawn"); await page.waitForTimeout(2500); await shot("home"); });
  await step("climbs", async () => { await bar("Climbs"); await until(/Washington/); await shot("climbs"); });
  await step("crews", async () => {
    await go(""); const tab = page.getByRole("button", { name: "Crews", exact: true }).last();
    for (let i = 0; i < 8; i++) { await tab.click(); const m = page.getByRole("button", { name: /^Mine/ }); await m.first().waitFor(); await m.first().click(); if (await until(/Godzilla/, 6000)) break; }
    want(await until(/Godzilla/), "crews drawn"); await shot("crews-mine");
    const c = page.locator(`[id="crewcard-db_${CREW}"]`); const b = c.locator('[data-crew-step="day"]'); if (await b.count()) { await b.first().click().catch(() => {}); await page.waitForTimeout(900); await shot("crews-mine-day"); }
    
  });
  await step("find", async () => { await go(""); await until(/Find partners/); await page.getByRole("button", { name: /Find partners/ }).first().click(); await page.waitForTimeout(5000); await shot("crews-find"); });
  await step("requests", async () => { await menu(/^Requests/); want(await until(/Dana/), "requests drawn"); await shot("requests"); });
  await step("friends", async () => { await menu(/^Friends/); want(await until(/River|Find more friends/), "friends drawn"); await shot("friends"); });
  await step("groups", async () => {
    await menu(/^Groups/); want(await until(/Create group|Start a group|Discover/), "groups drawn"); await shot("groups");
    for (const v of ["Events", "Discover"]) { await page.getByRole("button", { name: new RegExp("^" + v) }).first().click().catch(e => log("no " + v, e.message.slice(0, 80))); await page.waitForTimeout(2500); await shot("groups-" + v.toLowerCase()); }
  });
  await step("group", async () => { await menu(/^Groups/); await until(/Create group|Start a group|Discover/); /* the LAST match: the first is the next event's own line, which opens the event */ const g = page.getByText("Index Dawn Patrol").last(); if (await g.count()) { await g.click(); await page.waitForTimeout(3000); await shot("group-open"); } else log("no group to open"); });
  await step("finder", async () => { await go("?area=wa"); await until(/Index Town Walls/); await page.waitForTimeout(3000); await page.getByRole("button", { name: /Route finder/ }).first().click(); await page.waitForTimeout(4000); await shot("route-finder"); });
  await step("logbook", async () => {
    await bar("Logbook"); want(await until(/Objectives/), "logbook drawn"); await shot("logbook");
    const words = await page.evaluate(() => { const o = [...document.querySelectorAll("button")].find(b => /^Objectives/i.test((b.innerText || "").trim())); return o ? [...o.parentElement.children].filter(n => n.tagName === "BUTTON").map(n => (n.innerText || "").trim().split("\n")[0]) : []; }); log("logbook words", JSON.stringify(words));
    for (const w of words.slice(1)) { await page.locator("button:visible", { hasText: new RegExp("^" + w.replace(/[^A-Za-z ]/g, ""), "i") }).first().click().catch(() => {}); await page.waitForTimeout(2000); await shot("logbook-" + w.toLowerCase().replace(/[^a-z]+/g, "-")); }
  });
  await step("profile", async () => { await bar("Profile"); want(await until(/Edit profile/), "profile drawn"); await page.waitForTimeout(2000); await shot("profile"); });
  await step("ranks", async () => { await bar("Ranks"); await page.waitForTimeout(4000); await shot("ranks"); });
  await step("menu", async () => { await menu(null); await shot("menu"); });
  await step("settings", async () => { await menu(/^Settings/); await page.waitForTimeout(1500); await shot("settings"); });
  await step("notifications", async () => { await go(""); await until(/Notifications/); const n = page.getByRole("button", { name: /Notifications/ }).first(); await n.click(); await page.waitForTimeout(1500); await shot("notifications"); });
  await step("climber", async () => { await menu(/^Friends/); await until(/River/); await page.getByText("River Walker").first().click(); await page.waitForTimeout(3000); await shot("climber"); });
  for (const [name, aid, title] of [["area-region", "skykomish", /Skykomish Valley/], ["area-crag", "castle", /Castle Rock/]]) await step(name, async () => {
    await go("?area=" + aid); want(await until(title), name + " drawn"); await until(/Classic climbs/i); await page.waitForTimeout(3000);
    const top = await page.evaluate(() => { const y = re => { const n = [...document.querySelectorAll("button,h2,[role=heading],div")].filter(e => !e.children.length || e.tagName === "BUTTON" || e.tagName === "H2").find(e => re.test((e.innerText || "").trim())); return n ? Math.round(n.getBoundingClientRect().top) : null; }; return { finder: y(/^Route finder/), objectives: y(/^\d*\s*Objectives$/), classics: y(/^Classic climbs/i), suggested: y(/^Suggested climbs/), areas: y(/^(Areas|Walls)\b.*\d/i) }; });
    log("order", name, JSON.stringify(top));
    want(top.finder != null && top.finder < 700, "Route finder is on the first screen"); want(top.classics < top.suggested && top.suggested < top.areas, "classics, then suggestions, then the areas");
    want(await page.locator("[data-objectives-here]").first().innerText() === "2", "the Objectives button counts climbs below the area");
    await page.screenshot({ path: `${DIR}/${name}-first-screen.png` }); await shot(name);
  });
  await step("area", async () => { await go("?area=wa"); await until(/Index Town Walls/); await page.waitForTimeout(4000); await shot("area"); });
  await step("route", async () => {
    await go("?route=r1"); want(await until(/Godzilla/) && await until(/Log|Save/, 60000), "route drawn"); for (let i = 0; i < 120 && /Loading climb/.test(await text()); i++) await page.waitForTimeout(500); await page.waitForTimeout(2500); await shot("route-overview");
    const tabs = await page.locator("[data-cm-route-tabs] button").allInnerTexts(); log("route tabs", JSON.stringify(tabs));
    for (let i = 1; i < tabs.length; i++) { if (!/[a-z]/i.test(tabs[i])) continue; await page.locator("[data-cm-route-tabs] button").nth(i).click(); await page.waitForTimeout(3000); await shot("route-" + tabs[i].trim().split("\n")[0].toLowerCase().replace(/[^a-z]+/g, "")); }
  });
  await step("route2", async () => {
    await go("?route=r3"); want(await until(/West Ridge/) && await until(/Log|Save/, 60000), "alpine route drawn"); for (let i = 0; i < 120 && /Loading climb/.test(await text()); i++) await page.waitForTimeout(500); await page.waitForTimeout(2500); await shot("route2-overview");
    const tabs = await page.locator("[data-cm-route-tabs] button").allInnerTexts();
    for (let i = 1; i < tabs.length; i++) { const nm = tabs[i].trim().split("\n")[0].toLowerCase().replace(/[^a-z]+/g, ""); if (!["plan", "conditions", "safety"].includes(nm)) continue; await page.locator("[data-cm-route-tabs] button").nth(i).click(); await page.waitForTimeout(3500); await shot("route2-" + nm); }
  });
  await step("log", async () => { await go("?route=r1"); await until(/Godzilla/); await page.waitForTimeout(2500); await page.getByRole("button", { name: /^Log/ }).first().click(); await page.waitForTimeout(2500); await shot("log-a-climb"); });

  // ---- POP-UPS AND SHEETS (second pass, 2026-12-26): each is opened from a fresh load and photographed with the reader
  // pointed at the pop-up alone. tap() takes the LAST visible match, which is the one on the top layer.
  const tap = async (re, ms = 9000) => { const t = Date.now(); for (;;) { for (const loc of [page.getByRole("button", { name: re }), page.getByRole("link", { name: re }), page.getByText(re)]) { const n = await loc.count(); for (let i = n - 1; i >= 0; i--) if (await loc.nth(i).isVisible().catch(() => false)) { await loc.nth(i).click({ timeout: 4000 }).catch(() => loc.nth(i).evaluate(n => n.click())); await page.waitForTimeout(900); return; } } if (Date.now() - t > ms / 2) { const hid = page.getByRole("button", { name: re, includeHidden: true }); const n = await hid.count(); if (n) { await hid.nth(n - 1).evaluate(el => el.click()); await page.waitForTimeout(900); return; } } if (Date.now() - t > ms) throw new Error("nothing to tap for " + re + " | buttons: " + (await page.evaluate(() => [...document.querySelectorAll("button,[role=button]")].filter(b => b.offsetParent).map(b => (b.getAttribute("aria-label") || b.innerText || "").trim().split("\n")[0].slice(0, 34)).filter(Boolean).slice(-70).join(" ; ")))); await page.waitForTimeout(400); } };
  const rtab = async w => { await page.locator("[data-cm-route-tabs] button", { hasText: w }).first().click(); await page.waitForTimeout(2500); };
  const route = async (r = "r1", w) => { await go("?route=" + r); await until(/Log|Save/, 60000); for (let i = 0; i < 120 && /Loading climb/.test(await text()); i++) await page.waitForTimeout(500); await page.waitForTimeout(2000); if (w) await rtab(w); };
  const pop = (name, start, ...taps) => step("pop-" + name, async () => { await start(); for (const t of taps) await tap(t); await page.waitForTimeout(1200); await shot("pop-" + name); });
  const friends = async () => { await menu(/^Friends/); await until(/River|Find more friends/); }, groups = async () => { await menu(/^Groups/); await until(/Create group|Start a group|Discover/); };
  const areaPg = async () => { await go("?area=wa"); await until(/Index Town Walls/); await page.waitForTimeout(3500); }, wash = async () => { await bar("Climbs"); await until(/Washington/); await tap(/^Washington/); await page.waitForTimeout(2500); };
  await pop("settings-privacy", () => menu(/^Settings/), /^Privacy & safety/);
  await pop("settings-notifs", () => menu(/^Settings/), /^Notifications$/);
  await pop("settings-data", () => menu(/^Settings/), /^Your data & account/);
  await pop("settings-legal", () => menu(/^Settings/), /^Legal & help/);
  await pop("blocked", () => menu(/^Settings/), /^Privacy & safety/, /Blocked climbers/);
  await pop("your-conditions", () => menu(/^Your conditions/));
  await pop("share-profile", () => menu(null), /Share profile/);
  await pop("contributions", () => menu(/^Your contributions/));
  await pop("listed-areas", () => menu(/^Listed areas/));
  await pop("add-climb", () => menu(/^Add a climb/));
  await pop("edit-profile", () => bar("Profile"), /^Edit profile/);
  await pop("calendar", () => menu(/^Calendar/));
  await pop("manage-areas", () => bar("Climbs"), /Manage areas/);
  await pop("messages", () => go(""), /^Messages/);
  await pop("route-share", () => route(), /Share this climb/);
  await pop("contribute", () => route(), /^Contribute/);
  await pop("flag", () => route(), /^Contribute/, /^Flag/);
  await pop("wrong-place", () => route(), /^Wrong place/);
  await pop("sun", () => route("r1", "Conditions"), /sun correction|Add your sun report/);
  await pop("skill-guide", () => route("r3"), /^Guide:/);
  await pop("trip-report", () => route("r1", "Reports"), /River Walker/);
  await pop("trip-report-share", () => route("r1", "Reports"), /River Walker/, /Share trip report/);
  await pop("start-crew", () => route("r1", "Find"), /^Start a crew/);
  await pop("area-suggest", areaPg, /Suggest an edit/);
  await pop("area-warning", areaPg, /Raise a warning|Raise an access/);
  await pop("wall-order", areaPg, /Add the wall order|Suggest a different order/);
  await pop("add-area", wash, /Add an area to Washington/);
  await pop("area-tree", wash, /^Area tree/);
  await pop("new-list", () => bar("Logbook"), /Create custom list/);
  await pop("share-list", () => bar("Logbook"), /^Share Index weekend|^Share…/);
  await pop("challenges-all", () => bar("Logbook"), /^Challenges/, /Browse all/);
  await pop("rank-breakdown", async () => { await bar("Ranks"); await page.waitForTimeout(3500); }, /^How .+ got/);
  await pop("vouches-given", () => bar("Profile"), /^Vouches/, /Vouches you.ve given/);
  await pop("resume", () => bar("Profile"), /climbing résumé/);
  await pop("report-vouch", () => bar("Profile"), /^Vouches/, /Report the vouch/);
  await pop("give-vouch", friends, /Morgan Hill/, /^Vouch for Morgan/);
  await pop("friends-all", friends, /See all friends/);
  await pop("report-climber", friends, /River Walker/, /^Report$/);
  await pop("crew-invite", friends, /Morgan Hill/, /^Invite to crew/);
  await pop("group-create", groups, /Create group/);
  await pop("group-invite", groups, /Index Dawn Patrol/, /^\+ Invite/);
  await pop("group-report", groups, /Index Dawn Patrol/, /^About/, /Report this group/);
  await pop("group-settings", groups, /Cascade Alpine Starts/, /^About/, /Group settings/);
  await pop("event", groups, /^Events/, /Lower Wall laps/);
  await pop("event-form", groups, /Cascade Alpine Starts/, /^Events/, /Create event/);
  await pop("remove-member", groups, /Cascade Alpine Starts/, /^Members/, /^Remove River/);
  // ---- THIRD PASS (2026-12-26): the pop-ups the second pass could not open. Their boxes were read from the source
  // (list-boxes-in-source.mjs); these steps photograph the ones sample data can reach.
  // NOT reached: the full tracks page (needs more rows than the Plan tab shows; it draws the same rows). A shared list needs an
  // all-hex id in ?list=. Since 2026-12-26 every other step opens its screen: a full run ends "all ok".
  const mineCrews = async () => { await go(""); const tab = page.getByRole("button", { name: "Crews", exact: true }).last(); for (let i = 0; i < 8; i++) { await tab.click(); const m = page.getByRole("button", { name: /^Mine/ }); await m.first().waitFor(); await m.first().click(); if (await until(/Godzilla/, 6000)) break; } };
  await pop("past-crews", mineCrews, /^Past crews/);
  await pop("all-crews", mineCrews, /All crews/);
  const findTab = async () => { await go(""); await until(/Find partners/); await page.getByRole("button", { name: /Find partners/ }).first().click(); await page.waitForTimeout(4000); await tap(/My climbs & areas/); await page.waitForTimeout(2500); };
  await pop("shared-list", async () => { await go("?list=" + id("a9")); await until(/Climbing list/, 15000); });
  await pop("your-places", findTab, /^Change$|^Pick places$/);
  await pop("create-crew", findTab, /^Start a crew/);
  await pop("trip-recap", mineCrews, /^Past crews/, /How did it go/);
  await pop("trip-reply", async () => { await go(""); await until(/Notifications/); await page.getByRole("button", { name: /Notifications/ }).first().click(); await page.waitForTimeout(1500); /* since #4906 a tap unfolds the row; the button inside it opens the sheet */ await page.getByText(/A crewmate marked you/).first().click(); await page.locator("[data-cm-notif-more] button").filter({ hasText: "›" }).first().click(); });
  await step("tracks-plan", async () => { await route("r1", "Plan"); await until(/River Walker/, 8000); await shot("tracks-plan"); });
  // ---- WEBSITE WIDTH: the same screens at 1440px, pictures only (the boxes are the phone's own components).
  if (!ONLY || ONLY.some(n => /^wide/.test(n))) {
    await page.setViewportSize({ width: 1440, height: 900 }); const wide = (name, fn) => step("wide-" + name, async () => { await fn(); await page.waitForTimeout(1500); await page.screenshot({ path: `${DIR}/wide-${name}.png`, fullPage: true }); log("shot ", "wide-" + name); });
    await wide("region", async () => { await go("?area=skykomish"); await until(/Skykomish Valley/); await until(/Classic climbs/i); await page.waitForTimeout(3000); });
    await wide("home", async () => { await go("").catch(() => go("")); }); await wide("route", () => route()); await wide("route-plan", () => route("r3", "Plan")); await wide("area", areaPg);
    await wide("crews", async () => { await go(""); await tap(/^Crews$/); }); await wide("logbook", async () => { await go(""); await tap(/^Logbook$/); }); await wide("profile", async () => { await go(""); await tap(/^Your account/); await tap(/^Your profile/); }); await wide("ranks", async () => { await go(""); await tap(/^Ranks$/); await page.waitForTimeout(3000); }); await wide("groups", async () => { await go(""); await tap(/^Menu$/); await page.getByRole("button", { name: /^Groups/ }).first().click(); await page.waitForTimeout(2500); });
    /* At website width the page footer has its own Settings link, later in the page and under the open Menu: the Menu row is the FIRST match. */ const menuSettings = async () => { await go(""); await tap(/^Menu$/); await page.getByRole("button", { name: /^Settings/ }).first().click(); await page.waitForTimeout(1200); }; await wide("settings", menuSettings); await wide("settings-privacy", async () => { await menuSettings(); await tap(/^Privacy & safety/); }); await wide("messages", async () => { await go(""); await tap(/^Messages/); }); await wide("manage-areas", async () => { await go(""); await tap(/Manage areas/); });
    await wide("edit-profile", async () => { await go(""); await tap(/^Your account/); await tap(/^Your profile/); await tap(/^Edit profile/); }); await wide("contribute", async () => { await route(); await tap(/^Contribute/); }); await wide("draw-approach", async () => { await route(); await tap(/^Draw approach/); });
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await ctx.close();
} catch (e) { bad++; log("threw", e.message.slice(0, 400)); }
finally { if (browser) await browser.close().catch(() => {}); server.kill(); }
writeFileSync(`${DIR}/marks.json`, JSON.stringify(marks));
writeFileSync(`${DIR}/asked.json`, JSON.stringify(asked, null, 1));
log(bad ? bad + " failed" : "all ok"); process.exit(0);
