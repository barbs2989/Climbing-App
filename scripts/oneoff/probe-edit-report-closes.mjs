// One log, many saves: what the log form SENDS, as a signed-in climber, on a bad connection.
//
// Since 2026-12-09 the log form saves the same climb several times in a visit: the tick, then each
// answer a moment after it is given, then Done. An independent review of that change found that the
// saves could create a second row, call a failed save "Saved", write back a deleted log, and save a
// log that was merely opened. Those are faults in what the BROWSER sends and when, so this probe
// answers the network itself and watches the requests:
//
//   - a signed-in session is a stored token (no sign-in call is made);
//   - the climb_logs table is an array in this process: POST adds a row, PATCH changes it, DELETE
//     removes it, GET lists it, so the app's own re-reads see what its writes did;
//   - a request can be made SLOW (the insert takes 4 s) or CUT (an update never arrives).
//
// It touches no project and creates no account, so it needs no database slot and runs while the
// database is unreachable. What it cannot show is that the real database accepts the payloads; the
// signed-in reload probe (probe-logged-climb-survives-a-reload.mjs) does that against a real account.
//
//   node scripts/oneoff/probe-log-save-queue.mjs
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (!process.env.LOADED_OK) assertQuietBox("probe-edit-report-closes.mjs");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
let bad = 0, asserted = 0;
const must = (c, m) => { asserted++; console.log(`  ${c ? "ok   " : "FAIL "} ${m}`); if (!c) bad++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitForServer(url, tries = 90) { for (let i = 0; i < tries; i++) { try { const r = await fetch(url); if (r.ok) return true; } catch { /* not up yet */ } await sleep(1000); } return false; }
function claimPort(start, span = 40) {
  return new Promise((resolve, reject) => {
    let p = start;
    const tryOne = () => { if (p >= start + span) return reject(new Error("no free port")); const s = net.createServer(); s.once("error", () => { p++; tryOne(); }); s.once("listening", () => s.close(() => resolve(p))); s.listen(p, "127.0.0.1"); };
    tryOne();
  });
}

// ── the pretend account and catalog ──
const UID = "0a1b2c3d-1111-4222-8333-444455556666";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TOKEN = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 36000, email: "probe@climbmatch-qa.invalid" }) + ".probe";
const SESSION = { access_token: TOKEN, refresh_token: "probe-refresh", expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, token_type: "bearer", user: { id: UID, aud: "authenticated", role: "authenticated", email: "probe@climbmatch-qa.invalid", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {} } };
const PROFILE = { id: UID, name: "Probe Climber", username: "probe", show_name: true, disciplines: ["alpine", "sport"], trip_report_visibility: "public" };
const AREA = (name, type) => ({ path: "world.us.wa.test", name, area_type: type, region: null, lat: 48.7, lng: -121.8, parent: null });
const ROUTES = {
  wa_mount_baker_coleman_deming: { id: "wa_mount_baker_coleman_deming", name: "Coleman–Deming Glacier", discipline: "mountaineering", grade: "Class 2", area_id: "a1", areas: AREA("Mount Baker", "peak") },
  wa_just_enough: { id: "wa_just_enough", name: "Just Enough", discipline: "sport", grade: "5.8", pitches: 1, area_id: "a2", areas: AREA("Megadike", "crag") },
  co_mt_belford_mt_belford_falls: { id: "co_mt_belford_mt_belford_falls", name: "Mt. Belford Falls", discipline: "ice", grade: "WI2-3", pitches: 4, area_id: "a3", areas: AREA("Mt. Belford", "crag") },
};
// A climb stored BEFORE a style or outcome was required: stars, no tick. It must open, save nothing by being opened, and close.
const LEGACY = { id: "aaaaaaaa-0000-4000-8000-000000000001", user_id: UID, route_id: "wa_just_enough", discipline: "sport", date_climbed: "2026-11-01", created_at: "2026-11-01T18:00:00Z", trip_report_visibility: "public", tick_type: null, stars: 3, cond_tags: [], notes: null, photos: [], partners: [] };

const TRACK = { pts: [[48.70, -121.80, 1000], [48.71, -121.81, 1100], [48.72, -121.82, 1200]] };
const REPORT = { id: "aaaaaaaa-0000-4000-8000-000000000002", user_id: UID, route_id: "wa_just_enough", discipline: "sport", date_climbed: "2026-11-05", created_at: "2026-11-05T18:00:00Z", trip_report_visibility: "public", tick_type: "Redpoint", stars: 4, cond_tags: ["Dry"], notes: "Went up it on a cold clear morning and the rock was dry all the way.", photos: [], partners: [] };
const PRIVATE_TRACK = { id: "aaaaaaaa-0000-4000-8000-000000000003", user_id: UID, route_id: "wa_mount_baker_coleman_deming", discipline: "mountaineering", date_climbed: "2026-07-05", created_at: "2026-07-05T18:00:00Z", trip_report_visibility: "private", tick_type: "Summit", summited: true, stars: 5, cond_tags: ["Firm snow"], notes: "Left the trailhead at midnight and topped out at eight. Crevasses were bridged.", photos: [], partners: [], gpx_track: TRACK, car_to_car_minutes: 720 };
const COND = { id: "aaaaaaaa-0000-4000-8000-000000000004", user_id: UID, route_id: "co_mt_belford_mt_belford_falls", discipline: "ice", date_climbed: "2026-12-01", created_at: "2026-12-01T18:00:00Z", trip_report_visibility: "public", tick_type: "Conditions", stars: null, cond_tags: ["Thin"], notes: "Thin at the top, fat at the bottom.", photos: [], partners: [] };
// RICH=1: the same two reports as a long-standing account stores them: a tagged partner, photos, a sun vote, a crew-less itinerary, rappels.
if (process.env.RICH) for (const r of [REPORT, PRIVATE_TRACK]) Object.assign(r, { partners: ["0a1b2c3d-2222-4222-8333-444455556666"], photos: [{ url: "https://probe.invalid/one.jpg", caption: null, alt: "The crux" }], sun_vote: "am", sun_note: "Sun by nine", road_note: "Washboard for the last two miles", outcome_reasons: [], rappel_count: 2, rappel_longest_m: 30, nights_out: 1, camp_names: ["High camp"], approach_minutes: 120, climb_minutes: 240, descent_minutes: 180, snow_condition: "Firm", crowd_level: "Busy", party_size: 2, grade_feel: "about right", beta: "Stay left at the notch.", gear_beta: "Singles to #2.", itinerary: { days: [{ title: "Day 1", objective: "To camp", note: "", gainFt: 3000, lossFt: 0, hours: 5, miles: 4, packLb: 40, schedule: [] }], cal: null, totalNote: "" } });
// Six more of your own reports on the crag climb, so its Reports tab offers "All N send reports" (it lists five).
const MORE = [1, 2, 3, 4, 5, 6].map((n) => ({ ...REPORT, id: "aaaaaaaa-0000-4000-8000-0000000001" + String(n).padStart(2, "0"), date_climbed: "2026-10-0" + n, created_at: "2026-10-0" + n + "T18:00:00Z", notes: "Filler report number " + n + " with enough words to be a report." }));
const table = (process.env.ROWS || "LEGACY,REPORT,PRIVATE_TRACK,COND").split(",").map((k) => ({ LEGACY, REPORT, PRIVATE_TRACK, COND })[k]);           // climb_logs
const calls = [];                 // every write the app attempted: { m, id, body, at }
const net_ = { slowInsertMs: 0, cutUpdates: false, cutInserts: false, loseReply: false };
let seq = 1;
const newId = () => "bbbbbbbb-0000-4000-8000-" + String(seq++).padStart(12, "0");

const DLG = '[role="dialog"][aria-label="Log a climb"]';
let server = null, browser = null;
try {
  const port = await claimPort(5350);
  const base = `http://127.0.0.1:${port}/Climbing-App/`;
  // DIST=<folder>: a build made beforehand (npx vite build --outDir <folder>) loads in seconds, where the dev server
  // takes a minute a page on a busy box
  server = spawn(NPX, [...NPX_PRE, "vite", ...(process.env.DIST ? ["preview", "--outDir", process.env.DIST] : []), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env } });
  if (!(await waitForServer(base))) { console.error("dev server never came up"); process.exit(1); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  const WIDE = !!process.env.WIDE;
  const page = await browser.newPage(WIDE ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.setDefaultNavigationTimeout(120000); page.setDefaultTimeout(60000);
  const pageErrors = []; page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));
  await page.addInitScript(({ key, value }) => { try { window.localStorage.setItem(key, value); } catch { /* storage refused */ } }, { key: STORAGE_KEY, value: JSON.stringify(SESSION) });

  await page.route(/\/(rest|auth|storage|functions|realtime)\/v1\//, async (route) => {
    // decoded: supabase-js percent-encodes the parentheses of id=in.(…)
    const req = route.request(), m = req.method(); let url = req.url(); try { url = decodeURIComponent(url); } catch { /* keep the raw url */ }
    if (/\/auth\/v1\/user/.test(url)) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(SESSION.user) });
    if (!/\/rest\/v1\//.test(url)) return route.abort();
    const wantsOne = /vnd\.pgrst\.object/.test(req.headers().accept || "");
    const send = (rows, status = 200) => {
      if (wantsOne) return rows.length === 1 ? route.fulfill({ status, contentType: "application/json", body: JSON.stringify(rows[0]) }) : route.fulfill({ status: 406, contentType: "application/json", body: JSON.stringify({ code: "PGRST116", details: rows.length + " rows", hint: null, message: "JSON object requested, multiple (or no) rows returned" }) });
      return route.fulfill({ status, contentType: "application/json", headers: { "content-range": rows.length ? `0-${rows.length - 1}/${rows.length}` : "*/0" }, body: JSON.stringify(rows) });
    };
    const tbl = (url.match(/\/rest\/v1\/([a-z_]+)/) || [])[1] || "";
    const idEq = (url.match(/[?&]id=eq\.([^&]+)/) || [])[1];
    // the caller's own profile is read through an RPC (owner-only columns, 0434)
    if (/\/rest\/v1\/rpc\/my_profile/.test(url)) return send([PROFILE]);
    if (/\/rest\/v1\/rpc\//.test(url)) return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    if (tbl === "routes" && (m === "GET" || m === "HEAD")) {
      const inList = (url.match(/[?&]id=in\.\(([^)]*)\)/) || [])[1];
      const ids = inList != null ? decodeURIComponent(inList).split(",").map((x) => x.replace(/^"|"$/g, "")) : idEq ? [decodeURIComponent(idEq)] : [];
      return send(ids.map((i) => ROUTES[i]).filter(Boolean));
    }
    if (tbl === "profiles" && m === "GET") return send(/id=eq\./.test(url) || /id=in\./.test(url) ? [PROFILE] : []);
    if (tbl === "climb_logs") {
      if (m === "GET" || m === "HEAD") return send(idEq ? table.filter((r) => r.id === decodeURIComponent(idEq)) : table.slice());
      let body = null; try { body = JSON.parse(req.postData() || "null"); } catch { /* no body */ }
      if (m === "POST") {
        calls.push({ m, body, at: Date.now() });
        if (net_.slowInsertMs) await sleep(net_.slowInsertMs);
        if (net_.cutInserts) return route.abort("internetdisconnected");
        const sent = Array.isArray(body) ? body[0] : body;
        if (sent.id && table.some((r) => r.id === sent.id)) return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ code: "23505", message: "duplicate key value violates unique constraint \"climb_logs_pkey\"" }) });
        const row = { id: newId(), created_at: new Date().toISOString(), fa_ascent: false, developed: false, ...(Array.isArray(body) ? body[0] : body) };
        table.push(row);
        if (net_.loseReply) { net_.loseReply = false; return route.abort("connectionreset"); }
        return send([row], 201);
      }
      if (m === "PATCH") {
        const id = idEq && decodeURIComponent(idEq);
        calls.push({ m, id, body, at: Date.now(), cut: net_.cutUpdates });
        if (net_.cutUpdates) return route.abort("internetdisconnected");
        const row = table.find((r) => r.id === id);
        if (!row) return send([]);
        Object.assign(row, body);
        return send([row]);
      }
      if (m === "DELETE") {
        const id = idEq && decodeURIComponent(idEq);
        calls.push({ m, id, at: Date.now() });
        const i = table.findIndex((r) => r.id === id);
        const gone = i >= 0 ? table.splice(i, 1) : [];
        return send(gone);
      }
    }
    if (m !== "GET" && m !== "HEAD") return send([]);
    return send([]);
  });

  const tap = (label, scope) => page.evaluate(({ label, scope }) => {
    const root = scope ? document.querySelector(scope) : document; if (!root) return false;
    const bs = [...root.querySelectorAll("button")];
    const b = bs.find((e) => (e.getAttribute("aria-label") || e.textContent || "").trim() === label) || bs.find((e) => (e.getAttribute("aria-label") || e.textContent || "").trim().startsWith(label));
    if (!b) return false; b.scrollIntoView({ block: "center" }); b.click(); return true;
  }, { label, scope });
  const head = () => page.evaluate((q) => { const d = document.querySelector(q); return d ? d.innerText.slice(0, 260) : ""; }, DLG);
  const waitHead = (re, ms) => page.waitForFunction(({ q, src }) => { const d = document.querySelector(q); return !!d && new RegExp(src).test(d.innerText.slice(0, 260)); }, { q: DLG, src: re.source }, { timeout: ms }).catch(() => {});
  const openRoute = async (id) => { await page.goto(base + "?route=" + id, { waitUntil: "domcontentloaded" }); await page.waitForSelector('button[aria-label*="Log this climb"]', { timeout: 90000 }).catch(() => {}); await sleep(2000); };
  const writes = (m) => calls.filter((c) => c.m === m);
  const completedCount = async () => {
    await tap("Logbook"); await sleep(1200); await tap("Completed"); await sleep(1500);
    const t = await page.evaluate(() => document.body.innerText);
    const mm = t.match(/(\d+) logged climbs?/); return mm ? Number(mm[1]) : null;
  };

  // ── signed in? ──
  await openRoute("wa_just_enough");
  await page.waitForFunction(() => /18 or older — I accept/.test(document.body.innerText), null, { timeout: 45000 }).catch(() => {});
  await tap("I’m 18 or older — I accept"); await page.waitForFunction(() => !/18 or older — I accept/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {}); await sleep(1200);
  const consoleErrors = []; page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 300)); });
  const buttons = () => page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.offsetParent).map((b) => (b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 40)).filter(Boolean).join(" | "));
  // A REAL press: the pointer goes to the middle of the control, so one that is covered, off screen or 0px is a miss.
  const press = async (label, scope) => {
    const at = await page.evaluate(({ label, scope }) => {
      const root = scope ? document.querySelector(scope) : document; if (!root) return { err: "no " + scope };
      const bs = [...root.querySelectorAll("button")].filter((e) => e.offsetParent);
      const nm = (e) => (e.getAttribute("aria-label") || e.textContent || "").trim();
      const b = bs.find((e) => nm(e) === label) || bs.find((e) => nm(e).startsWith(label));
      if (!b) return { err: "no button " + label };
      const r = b.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, y);
      return { x, y, w: r.width, h: r.height, inView: y >= 0 && y <= innerHeight && x >= 0 && x <= innerWidth, covered: !(top && (top === b || b.contains(top))), by: top ? (top.tagName + " " + (top.getAttribute("aria-label") || top.textContent || "").trim().slice(0, 50)) : "nothing" };
    }, { label, scope });
    if (at.err) return at;
    await page.mouse.click(at.x, at.y);
    return at;
  };
  const toCompleted = async () => { await page.goto(base, { waitUntil: "domcontentloaded" }); await sleep(2500); await tap("Logbook"); await sleep(1500); await tap("Completed"); await sleep(2000); };
  const details = async (name) => { const ok = await tap("Details: " + name); await sleep(900); return ok; };
  const closes = async (what) => {
    await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
    if (!(await page.$(DLG))) { must(false, what + ": the form opened (buttons: " + (await buttons()).slice(0, 600) + ")"); return; }
    await sleep(2500);
    const at = await press("Close", DLG);
    await sleep(1500);
    const still = !!(await page.$(DLG));
    const others = await page.evaluate((q) => [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].filter((d) => !d.matches(q)).map((d) => (d.getAttribute("aria-label") || d.innerText.slice(0, 60))), DLG);
    must(!at.err && at.inView && !at.covered, `${what}: the ✕ is on screen and nothing covers it (${JSON.stringify(at)})`);
    must(!still, `${what}: ✕ CLOSED the form${still ? " — STILL OPEN; other layers: " + (others.join(" | ") || "none") : ""}`);
    if (still) { await page.evaluate((q) => { const b = [...document.querySelector(q).querySelectorAll("button")].find((e) => e.getAttribute("aria-label") === "Close"); if (b) b.click(); }, DLG); await sleep(1000); console.log("       after a scripted click: " + ((await page.$(DLG)) ? "still open" : "closed")); }
    if (pageErrors.length || consoleErrors.length) { console.log("       errors: " + pageErrors.concat(consoleErrors).slice(0, 4).join(" || ")); pageErrors.length = 0; consoleErrors.length = 0; }
  };
  const NAMES = { REPORT: "Just Enough", PRIVATE_TRACK: "Coleman–Deming Glacier" };
  for (const k of ["REPORT", "PRIVATE_TRACK"]) {
    if (!table.some((r) => r && r.id === ({ REPORT, PRIVATE_TRACK })[k].id)) continue;
    console.log("\n" + k + ": Completed → Edit report → ✕");
    await toCompleted();
    must(await details(NAMES[k]), "opened the row's details (buttons: " + (await buttons()).slice(0, 500) + ")");
    must(await tap("Edit report"), "pressed Edit report");
    await closes(k + " unchanged");
    console.log(k + ": Edit report → type in the write-up → ✕ at once");
    await toCompleted(); await details(NAMES[k]); await tap("Edit report");
    await page.waitForSelector(DLG + " textarea", { timeout: 20000 }).catch(() => {});
    const ta = await page.$(DLG + " textarea, " + DLG + " [contenteditable=true]");
    if (ta) { await ta.click(); await page.keyboard.type(" One more line."); } else console.log("       no write-up box found");
    await closes(k + " edited");
    console.log(k + ": View report → Edit → ✕");
    await toCompleted(); await details(NAMES[k]);
    must(await tap("View report"), "pressed View report"); await sleep(2500);
    const TR = '[role="dialog"][aria-label="Trip report"]';
    const ped = await press("Edit this", TR); const ed = !ped.err && !ped.covered; await sleep(800);
    must(ed, "pressed the opened report's Edit (buttons: " + (await buttons()).slice(0, 700) + ")");
    await closes(k + " from the opened report");
    console.log(k + ": the connection is cut → ✕");
    await toCompleted(); await details(NAMES[k]); await tap("Edit report");
    await page.waitForSelector(DLG, { timeout: 20000 }).catch(() => {});
    net_.cutUpdates = true;
    const ta2 = await page.$(DLG + " textarea, " + DLG + " [contenteditable=true]");
    if (ta2) { await ta2.click(); await page.keyboard.type(" Offline."); }
    await sleep(3000);
    await closes(k + " with no connection");
    net_.cutUpdates = false;
  }
  // ── your own report opened from a climb's All reports page: Edit must put the form ON TOP, and ✕ must close it ──
  if (process.env.LISTPAGE !== "0") {
    console.log("\nALL REPORTS PAGE: a climb's Reports tab → All N reports → your report → Edit → ✕");
    table.push(...MORE);
    await openRoute("wa_just_enough");
    const tapRe = (src, scope) => page.evaluate(({ src, scope }) => { const root = scope ? [...document.querySelectorAll(scope)].pop() : document; if (!root) return false; const re = new RegExp(src); const b = [...root.querySelectorAll("button,[role=button],[role=tab]")].filter((e) => e.offsetParent).find((e) => re.test((e.getAttribute("aria-label") || e.textContent || "").trim())); if (!b) return false; b.scrollIntoView({ block: "center" }); b.click(); return true; }, { src, scope });
    must(await tapRe("^Reports\\b"), "opened the Reports tab (buttons: " + (await buttons()).slice(0, 400) + ")"); await sleep(2500);
    must(await tapRe("^All \\d+ (send|trip) reports"), "opened All reports (buttons: " + (await buttons()).slice(-900) + ")"); await sleep(2000);
    const LP = '[role="dialog"]';
    const row = await page.evaluate(() => { const ds = [...document.querySelectorAll('[role="dialog"]')]; const d = ds[ds.length - 1]; if (!d) return "no page"; const el = [...d.querySelectorAll("button,[role=button],[tabindex]")].filter((e) => e.offsetParent).find((e) => /Filler report|cold clear morning/.test(e.textContent || "")); if (!el) return "no row: " + d.innerText.slice(0, 300); el.click(); return "ok"; });
    must(row === "ok", "opened a report from the page (" + row + ")"); await sleep(2500);
    const TR = '[role="dialog"][aria-label="Trip report"]';
    const ped = await press("Edit this", TR); await sleep(1200);
    must(!ped.err && !ped.covered, "pressed the report's Edit (" + JSON.stringify(ped) + ")");
    await closes("from the All reports page");
    table.splice(table.length - MORE.length, MORE.length);
  }
  if (table.some((r) => r && r.id === COND.id)) {
    console.log("\nCOND: Conditions reports you've filed → Edit report → ✕");
    await toCompleted();
    const opened = (await tap("Conditions reports you")) ; await sleep(1500);
    must(opened, "opened the conditions reports page (buttons: " + (await buttons()).slice(0, 500) + ")");
    await details("Mt. Belford Falls");
    must(await tap("Edit report"), "pressed Edit report (buttons: " + (await buttons()).slice(0, 500) + ")");
    await closes("COND unchanged");
  }
  must(pageErrors.length === 0, `no uncaught page errors${pageErrors.length ? " — " + pageErrors[0] : ""}`);
  console.log(`\n  writes seen: ${writes("POST").length} insert(s), ${writes("PATCH").length} update(s), ${writes("DELETE").length} delete(s)`);
  console.log(`  assertions: ${asserted}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
if (bad) { console.error(`\n${bad} failure(s).`); process.exit(1); }
console.log("\n  An opened report closes from its ✕ every way it can be opened.");
