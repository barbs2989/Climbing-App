// THE LOG FORM, AS THE OWNER'S 2026-12-25 NOTE ASKED IT TO BE TESTED: a section opens at its own top; a logged climb's
// date can be found and changed; the glacier chips, the short ropes and the party picker are there; and a day-by-day
// plan, a GPX file, a photo and a topo photo each reach what stores them.
//
// Same method as probe-log-save-queue.mjs (which this copies its pretend account and network from): the browser's
// requests are answered here, so it touches no project, needs no database slot, and shows what the app SENDS. What it
// cannot show is that the real database accepts the payloads.
//
//   npx vite build --outDir <folder> && DIST=<folder> node scripts/oneoff/probe-log-form-sections-and-attachments.mjs
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

assertQuietBox("probe-log-form-sections-and-attachments.mjs");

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

// An alpine climb logged with the WRONG DATE and no write-up: the row the owner could not find an Edit on.
const WRONGDATE = { id: "aaaaaaaa-0000-4000-8000-000000000002", user_id: UID, route_id: "wa_mount_baker_coleman_deming", discipline: "mountaineering", date_climbed: "2026-11-20", created_at: "2026-11-20T18:00:00Z", trip_report_visibility: "public", tick_type: "Summit", stars: 4, cond_tags: [], partners: [], photos: [], moderation: "visible" };
const table = [WRONGDATE];           // climb_logs
const other = [];                 // every write to anything else: { tbl, m, body }
// a real 64x48 PNG, built here: the app decodes and re-scales a photo before it uploads it, so a made-up one never leaves the phone
const PNG = (() => { const W = 64, H = 48, raw = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * (W * 3 + 1) + 1 + x * 3; raw[o] = 40 + x * 3; raw[o + 1] = 90 + y * 2; raw[o + 2] = 160; } const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }); const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); }; const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]); })();
const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="probe"><wpt lat="48.7400" lon="-121.8300"><name>High camp</name></wpt><trk><name>t</name><trkseg>` + Array.from({ length: 40 }, (_, k) => `<trkpt lat="${(48.72 + k * 0.001).toFixed(5)}" lon="${(-121.85 + k * 0.001).toFixed(5)}"><ele>${1500 + k * 30}</ele><time>2026-07-04T${String(4 + Math.floor(k / 6)).padStart(2, "0")}:${String((k % 6) * 10).padStart(2, "0")}:00Z</time></trkpt>`).join("") + `</trkseg></trk></gpx>`;
const calls = [];                 // every write the app attempted: { m, id, body, at }
const net_ = { slowInsertMs: 0, cutUpdates: false, cutInserts: false, loseReply: false, cutTopo: false };
const rpcs = [], TRACK_EDIT = "dddddddd-0000-4000-8000-000000000001";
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
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.setDefaultNavigationTimeout(120000); page.setDefaultTimeout(60000);
  const pageErrors = []; page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));
  await page.addInitScript(({ key, value }) => { try { window.localStorage.setItem(key, value); } catch { /* storage refused */ } }, { key: STORAGE_KEY, value: JSON.stringify(SESSION) });

  await page.route(/\/(rest|auth|storage|functions|realtime)\/v1\//, async (route) => {
    // decoded: supabase-js percent-encodes the parentheses of id=in.(…)
    const req = route.request(), m = req.method(); let url = req.url(); try { url = decodeURIComponent(url); } catch { /* keep the raw url */ }
    if (/\/auth\/v1\/user/.test(url)) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(SESSION.user) });
    if (/\/storage\/v1\/object\//.test(url)) { if ((m === "POST" || m === "PUT") && net_.cutTopo) return route.abort("internetdisconnected"); if (m === "POST" || m === "PUT") { other.push({ tbl: "storage", m, url }); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ Key: "topo-photos/x", Id: newId() }) }); } return route.fulfill({ status: 200, contentType: "image/png", body: PNG }); }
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
    if (/\/rest\/v1\/rpc\/withdraw_my_field_edit/.test(url)) { rpcs.push(req.postDataJSON()); return route.fulfill({ status: 200, contentType: "application/json", body: "true" }); }
    // the climber's own waiting map-line edit: the one the log's track was sent as
    if (tbl === "contributions" && m === "GET" && /field=eq\.gpxPts/.test(url) && /status=eq\.pending/.test(url)) return send(other.filter((o) => o.tbl === "contributions" && o.m === "POST").map((o) => (Array.isArray(o.body) ? o.body[0] : o.body)).filter((b) => b.field === "gpxPts").map((b) => ({ id: TRACK_EDIT, value: b.value })));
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
    if (m !== "GET" && m !== "HEAD") { let b2 = null; try { b2 = JSON.parse(req.postData() || "null"); } catch { /* no body */ } other.push({ tbl, m, body: b2 }); const one = Array.isArray(b2) ? b2[0] : b2; return send(m === "POST" && one ? [{ id: newId(), created_at: new Date().toISOString(), ...one }] : [], m === "POST" ? 201 : 200); }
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

  const until = async (fn, ms = 12000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(300); } return !!fn(); };
  const dlgText = () => page.evaluate((q) => { const d = document.querySelector(q); return d ? d.innerText : ""; }, DLG);
  const secTop = (id) => page.evaluate((id) => { const el = document.getElementById("log-sec-" + id); if (!el) return null; let sc = el.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement; if (!sc) return { off: 0, scrolls: false }; return { off: Math.round(el.getBoundingClientRect().top - sc.getBoundingClientRect().top), scrolls: true, open: !!el.querySelector('button[aria-expanded="true"]') }; }, id);
  const openSec = async (name) => { const okTap = await tap(name, DLG); await sleep(700); return okTap; };

  await openRoute("wa_mount_baker_coleman_deming");
  await page.waitForFunction(() => /18 or older — I accept/.test(document.body.innerText), null, { timeout: 45000 }).catch(() => {});
  await tap("I’m 18 or older — I accept"); await page.waitForFunction(() => !/18 or older — I accept/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {}); await sleep(1200);

  // ── A. the wrong date on a logged climb ──
  console.log("\nA. a logged climb with the wrong date");
  await tap("Logbook"); await sleep(1200); await tap("Completed"); await sleep(1500);
  must(await tap("Details: "), "opened the row's details");
  await sleep(500);
  const rowBtns = await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => (b.textContent || "").trim()));
  must(rowBtns.includes("Edit log"), "the row offers Edit log (it offered only Add trip report)");
  must(rowBtns.includes("Add trip report"), "Add trip report is still there, on its own line");
  must(await tap("Edit log"), "pressed Edit log");
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  await sleep(1200);
  const dateBox = DLG + ' input[aria-label="Date climbed"]';
  must(!!(await page.$(dateBox)) && await page.isVisible(dateBox).catch(() => false), "the date box is on screen as the form opens, with nothing to open first");
  must(/Nov\D{0,6}20|20\D{0,6}Nov|11\/20|20\/11/.test(await dlgText()), "The climb's heading shows the date the log holds");
  await page.fill(dateBox, "2026-11-13");
  must(await until(() => WRONGDATE.date_climbed === "2026-11-13"), `the new date reached the account by itself (${WRONGDATE.date_climbed})`);
  must(calls.filter((c) => c.m === "PATCH" && c.id === WRONGDATE.id).length >= 1 && !calls.some((c) => c.m === "POST"), "it UPDATED that log; no second log was made");
  await tap("Done", DLG); await sleep(900);
  must(!(await page.$(DLG)), "Done closed the form");

  // ── B. a new log: sections, glacier, rope, party ──
  console.log("\nB. a new log: where a section opens, and what the sections hold");
  await openRoute("wa_mount_baker_coleman_deming");
  // the climb is already logged once (A), so its button reads as logging it AGAIN: found by what its label holds
  const logBtn = await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((e) => /log this climb/i.test(e.getAttribute("aria-label") || e.textContent || "")); if (!b) return null; b.scrollIntoView({ block: "center" }); b.click(); return (b.getAttribute("aria-label") || b.textContent || "").trim(); });
  must(!!logBtn, `opened the form (${logBtn})`);
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  await sleep(600);
  await tap("Summit", DLG); await sleep(200);
  must(await tap("✓ Log it", DLG), "logged it");
  must(await until(() => table.length === 2), "the log reached the account");
  const row = table[1];
  must(/The climbing itself, from its base to the top/.test(await dlgText()), "the snow question says it is about the climbing, not the walk in");
  must(await openSec("On the route"), "opened On the route");
  const t1 = await secTop("route");
  must(!!t1 && t1.open && Math.abs(t1.off) <= 12, `On the route opened with its heading at the top of the sheet (${t1 && t1.off}px from it)`);
  const g = await dlgText();
  must(/GLACIER/.test(g) && /Moat wide \/ hard to cross/.test(g) && /Snow bridge collapsed/.test(g) && /Snow bridges solid/.test(g), "the Glacier chips name the moat and the snow bridges");
  await tap("Moat wide / hard to cross", DLG); await tap("Snow bridge collapsed", DLG);
  await page.evaluate((q) => { const d = document.querySelector(q); const sc = [...d.querySelectorAll("div")].find((x) => x.scrollHeight > x.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(x).overflowY)); if (sc) sc.scrollTop = sc.scrollHeight; }, DLG);
  await sleep(300);
  must(await openSec("The descent"), "from the foot of that long section, opened The descent");
  const t2 = await secTop("descent");
  must(!!t2 && t2.open && Math.abs(t2.off) <= 12, `The descent opened with its heading at the top of the sheet (${t2 && t2.off}px; it used to land wherever the page was)`);
  const d = await dlgText();
  must(["Single 30 m", "Single 40 m", "Single 50 m", "Single 60 m"].every((r) => d.includes(r)), "the rope choices include 30, 40 and 50 m");
  must(await tap("Single 40 m", DLG), "picked a 40 m rope");
  must(await openSec("Your party"), "opened Your party");
  const t3 = await secTop("party");
  // the LAST section: the sheet ends under it, so it can only come as high as the sheet scrolls; its heading must be on screen
  must(!!t3 && t3.open && t3.off >= -4 && t3.off <= 120, `Your party, the last section, opened with its heading on screen (${t3 && t3.off}px from the top; the sheet ends under it)`);
  const who = DLG + ' input[aria-label^="Search friends, crews or ClimbMatch"]';
  must(!!(await page.$(who)), "Your party has the people picker, not only a number");
  must(/you can say here that you would climb with them again/.test(await dlgText()), "and says how to vouch when nobody is tagged");
  await page.fill(who, "Sam Rivers"); await tap("Add", DLG); await sleep(300);
  must(/Sam Rivers/.test(await dlgText()), "a partner typed there is listed");
  must(await until(() => (row.cond_tags || []).includes("Moat wide / hard to cross") && (row.cond_tags || []).includes("Snow bridge collapsed") && row.rappel_rope === "Single 40 m"), `the glacier chips and the rope were saved (${JSON.stringify(row.cond_tags)}, ${row.rappel_rope})`);

  // ── C. the day-by-day plan ──
  console.log("\nC. the day-by-day plan");
  must(await openSec("Your write-up"), "opened Your write-up");
  must(await tap("+ Add your day-by-day plan", DLG), "opened the plan editor");
  await sleep(500);
  await sleep(2500);
  must(row.itinerary == null, `a plan opened and left blank is not saved as a plan (${JSON.stringify(row.itinerary)})`);
  await page.fill(DLG + ' [aria-label="Day title"]', "Trailhead to high camp");
  await page.fill(DLG + ' [aria-label="Hours"]', "5");
  must(await until(() => row.itinerary && Array.isArray(row.itinerary.days) && row.itinerary.days.length === 1 && row.itinerary.days[0].title === "Trailhead to high camp"), `the plan was saved on the log, day by day (${JSON.stringify(row.itinerary && row.itinerary.days)})`);

  // ── D. a GPX file, a photo, a topo photo ──
  console.log("\nD. a GPX file, a photo and a topo photo");
  must(await openSec("Photos and track"), "opened Photos and track");
  await page.setInputFiles(DLG + ' input[type="file"][accept=".gpx"]', { name: "baker.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX) });
  must(await until(async () => true) && await page.waitForFunction((q) => /baker\.gpx/.test(document.querySelector(q).innerText), DLG, { timeout: 15000 }).then(() => true, () => false), "the form shows the attached file by name");
  must(/1 waypoint found in this GPX/.test(await dlgText()), "its named waypoint is offered for the climb");
  must(await until(() => row.gpx_track && Array.isArray(row.gpx_track.pts) && row.gpx_track.pts.length > 1), `the track was saved on the log (${row.gpx_track && row.gpx_track.pts && row.gpx_track.pts.length} points)`);
  await page.setInputFiles(DLG + ' input[type="file"][accept="image/*"][multiple]', { name: "summit.png", mimeType: "image/png", buffer: PNG });
  must(await until(() => other.some((o) => o.tbl === "storage")), "the photo was uploaded");
  must(await until(() => Array.isArray(row.photos) && row.photos.length === 1 && /^https?:\/\//.test(String(row.photos[0] && row.photos[0].url))), `the log holds the photo's stored address, not a device-only one (${JSON.stringify(row.photos)})`);
  const topoIn = DLG + ' input[type="file"][aria-label^="Add a topo photo"]';
  must(!!(await page.$(topoIn)), "Add topo photo is offered");
  await page.setInputFiles(topoIn, { name: "wall.png", mimeType: "image/png", buffer: PNG });
  await page.waitForSelector('[role="dialog"][aria-label^="Draw the"]', { timeout: 30000 }).catch(() => {});
  must(await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => (b.textContent || "").trim() === "Use photo without a line"), null, { timeout: 60000 }).then(() => true, () => false), "the drawing tools opened on the photo");
  await tap("Use photo without a line"); await sleep(800);
  must(/Topo photo added/.test(await dlgText()), "the form shows the topo photo as added");
  const before = other.length;
  must(await tap("Done", DLG), "pressed Done");
  must(await until(() => other.slice(before).some((o) => o.tbl === "topos" && o.m === "POST")), "on Done the topo photo was filed for the climb");
  must(await until(() => other.some((o) => o.tbl === "contributions" && o.m === "POST" && (Array.isArray(o.body) ? o.body[0] : o.body).field === "gpxPts")), "and the track was offered for the climb's page as an edit to review");
  const toast = await page.evaluate(() => [...document.querySelectorAll('[role="status"],[role="alert"]')].map((x) => (x.textContent || "").trim()).join(" | "));
  must(!/GPS track added to this route/.test(toast), `no toast claims the track is already on the climb (${toast.slice(0, 120)})`);

  // ── E. your own report, opened from the climb's page ──
  console.log("\nE. your own report, opened from the climb's Reports tab");
  await sleep(1500);
  const tabOk = await page.evaluate(() => { const bar = document.querySelector("[data-cm-route-tabs]"); const b = bar && [...bar.querySelectorAll("button")].find((e) => /^Reports/.test((e.textContent || "").trim())); if (!b) return false; b.click(); return true; });
  must(tabOk, "opened the climb's Reports tab");
  await sleep(1500);
  const card = await page.evaluate(() => { const els = [...document.querySelectorAll('[role="button"]')].filter((e) => /Trailhead to high camp|Sam Rivers|Moat wide/.test(e.innerText || "") || /trip report|full report/i.test(e.getAttribute("aria-label") || "")); const el = els.find((e) => !e.closest('[role="dialog"]')); if (!el) return [...document.querySelectorAll('[role="button"]')].slice(0, 30).map((e) => (e.getAttribute("aria-label") || e.innerText || "").trim().slice(0, 50)).join(" | "); el.scrollIntoView({ block: "center" }); el.click(); return true; });
  must(card === true, "opened my report from the list" + (card === true ? "" : " — clickable things on screen: " + card));
  await sleep(1500);
  const editBtn = 'button[aria-label="Edit this trip report"], button[aria-label="Edit this log"]';
  must(!!(await page.$(editBtn)), "the opened report offers Edit (it had none when opened from here)");
  await page.click(editBtn).catch(() => {});
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  must(!!(await page.$(DLG)), "Edit opened the log form on that log");

  // ── F. the track taken off the log, and a topo photo added with no signal ──
  console.log("\nF. a track taken off the log, and a topo photo added with no signal");
  must(await openSec("Photos and track"), "opened Photos and track on the saved log");
  must(await tap("Remove GPS track", DLG), "took the track off the log");
  await page.setInputFiles(topoIn, { name: "wall2.png", mimeType: "image/png", buffer: PNG });
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => (b.textContent || "").trim() === "Use photo without a line"), null, { timeout: 60000 }).catch(() => {});
  await tap("Use photo without a line"); await sleep(800);
  net_.cutTopo = true;
  const toposBefore = other.filter((o) => o.tbl === "topos" && o.m === "POST").length;
  must(await tap("Done", DLG), "pressed Done with no way through for the photo");
  must(await until(() => rpcs.some((r) => r && r.p_id === TRACK_EDIT)), `the track's waiting edit was taken back (${JSON.stringify(rpcs).slice(0, 120)})`);
  const said = async (re) => page.waitForFunction((src) => [...document.querySelectorAll('[role="status"],[role="alert"]')].some((x) => new RegExp(src).test(x.textContent || "")), re.source, { timeout: 20000 }).then(() => true, () => false);
  const seenToasts = []; const watch = setInterval(() => { page.evaluate(() => [...document.querySelectorAll('[role="status"],[role="alert"]')].map((x) => (x.textContent || "").trim()).filter(Boolean)).then((t) => t.forEach((x) => { if (!seenToasts.includes(x)) seenToasts.push(x); }), () => {}); }, 150);
  const keptSaid = await said(/topo photo is kept on this device/); clearInterval(watch);
  must(keptSaid, "the climber is told the topo photo is kept on this device" + (keptSaid ? "" : " — said instead: " + seenToasts.map((x) => x.slice(0, 110)).join(" || ")));
  must(other.filter((o) => o.tbl === "topos" && o.m === "POST").length === toposBefore, "nothing was filed while there was no way through");
  const keptN = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open("climbmatch-unsent-topos"); r.onsuccess = () => { try { const q = r.result.transaction("topos").objectStore("topos").getAll(); q.onsuccess = () => res(q.result.length); q.onerror = () => res(-1); } catch { res(-1); } }; r.onerror = () => res(-1); }));
  must((await keptN()) === 1, "the photo is held on the device");
  net_.cutTopo = false;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  must(await until(() => other.filter((o) => o.tbl === "topos" && o.m === "POST").length === toposBefore + 1, 30000), "when the signal returned the topo photo was filed for the climb");
  const sentTopo = other.filter((o) => o.tbl === "topos" && o.m === "POST").pop(), tb = sentTopo && (Array.isArray(sentTopo.body) ? sentTopo.body[0] : sentTopo.body);
  must(!!(tb && tb.id && tb.route_id === "wa_mount_baker_coleman_deming"), "under the id it was kept with, so a second send cannot make a second photo");
  must(await until(() => false, 1500) || (await keptN()) === 0, "and it is no longer held on the device");
  must(await said(/topo photo kept on this device is now on its climb/), "the climber is told it is on the climb now");

  must(pageErrors.length === 0, `no uncaught page errors${pageErrors.length ? " — " + pageErrors[0] : ""}`);
  console.log(`\n  assertions: ${asserted}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
if (bad) { console.error(`\n${bad} failure(s).`); process.exit(1); }
console.log("\n  The log form opens each section at its top, lets a date be corrected, stores a plan, a track, a photo and a topo, takes a removed track back from review, and keeps a topo photo until there is signal.");
