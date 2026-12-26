// THE REVIEW DESK'S "FROM TRIP REPORTS", RENDERED: signed in as an admin, with three public reports answered locally,
// review.html#reportleads lists what those reports hold that the climb's page lacks, links each lead to its climb, and
// prints no sentence a climber wrote. Same method as probe-log-save-queue.mjs: no project, no database slot.
//
//   npx vite build --outDir <folder> && DIST=<folder> node scripts/oneoff/probe-review-desk-report-leads.mjs
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

assertQuietBox("probe-review-desk-report-leads.mjs");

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
const PROFILE = { id: UID, is_admin: true, is_reviewer: true, name: "Probe Climber", username: "probe", show_name: true, disciplines: ["alpine", "sport"], trip_report_visibility: "public" };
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
const U2 = "0a1b2c3d-2222-4222-8333-444455556666";
const pub = (o) => ({ id: "cccccccc-0000-4000-8000-00000000000" + o.n, user_id: UID, route_id: "wa_mount_baker_coleman_deming", discipline: "mountaineering", date_climbed: "2026-08-01", trip_report_visibility: "public", moderation: "visible", tick_type: "Summit", stars: 4, cond_tags: [], notes: "", ...o });
// two parties on the glacier route (a typed camp, rappels, the same hazard, a plan, gear notes, a long write-up), and one sport send with nothing to add
const table = [
  pub({ n: 1, camp_names: ["Hogsback Camp"], nights_out: 1, rappel_count: 2, rappel_longest_m: 25, rappel_rope: "Single 40 m", gear_beta: "PROBE-GEAR-WORDS two pickets each", notes: "PROBE-WRITEUP " + "w".repeat(260), cond_tags: ["Thin snow bridges"], itinerary: { days: [{ title: "PROBE-PLAN-TITLE walk in", hours: 4 }, { title: "Summit", hours: 10 }] } }),
  pub({ n: 2, user_id: U2, date_climbed: "2026-08-09", rappel_count: 2, rappel_rope: "Single 40 m", cond_tags: ["Thin snow bridges"] }),
  pub({ n: 3, route_id: "wa_just_enough", discipline: "sport", tick_type: "Redpoint" }),
];           // climb_logs
const other = [];                 // every write to anything else: { tbl, m, body }
// a real 64x48 PNG, built here: the app decodes and re-scales a photo before it uploads it, so a made-up one never leaves the phone
const PNG = (() => { const W = 64, H = 48, raw = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * (W * 3 + 1) + 1 + x * 3; raw[o] = 40 + x * 3; raw[o + 1] = 90 + y * 2; raw[o + 2] = 160; } const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }); const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); }; const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]); })();
const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="probe"><wpt lat="48.7400" lon="-121.8300"><name>High camp</name></wpt><trk><name>t</name><trkseg>` + Array.from({ length: 40 }, (_, k) => `<trkpt lat="${(48.72 + k * 0.001).toFixed(5)}" lon="${(-121.85 + k * 0.001).toFixed(5)}"><ele>${1500 + k * 30}</ele><time>2026-07-04T${String(4 + Math.floor(k / 6)).padStart(2, "0")}:${String((k % 6) * 10).padStart(2, "0")}:00Z</time></trkpt>`).join("") + `</trkseg></trk></gpx>`;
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
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.setDefaultNavigationTimeout(120000); page.setDefaultTimeout(60000);
  const pageErrors = []; page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));
  await page.addInitScript(({ key, value }) => { try { window.localStorage.setItem(key, value); } catch { /* storage refused */ } }, { key: STORAGE_KEY, value: JSON.stringify(SESSION) });

  const filed = [];
  await page.route(/\/(rest|auth|storage|functions|realtime)\/v1\//, async (route) => {
    // decoded: supabase-js percent-encodes the parentheses of id=in.(…)
    const req = route.request(), m = req.method(); let url = req.url(); try { url = decodeURIComponent(url); } catch { /* keep the raw url */ }
    if (/\/auth\/v1\/user/.test(url)) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(SESSION.user) });
    if (/\/storage\/v1\/object\//.test(url)) { if (m === "POST" || m === "PUT") { other.push({ tbl: "storage", m, url }); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ Key: "topo-photos/x", Id: newId() }) }); } return route.fulfill({ status: 200, contentType: "image/png", body: PNG }); }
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
    // the desk's Done / Ignore (0692): remember what was filed, and hand it back as a review_worklist row
    if (/\/rest\/v1\/rpc\/file_worklist_item/.test(url)) { const b = req.postDataJSON(); filed.push(b); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(newId()) }); }
    if (tbl === "review_worklist" && m === "GET") return send(filed.map((b) => ({ id: newId(), audit: b.p_audit, item_key: b.p_item_key, route_id: b.p_route_id, title: b.p_title, detail: b.p_detail, status: b.p_status, note: b.p_note, last_seen: "2026-12-26T00:00:00Z" })));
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


  await page.goto(base + "review.html#reportleads", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => /From trip reports/.test(document.body.innerText), null, { timeout: 90000 }).catch(() => {});
  const tabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((t) => (t.textContent || "").trim() + (t.getAttribute("aria-selected") === "true" ? "*" : "")));
  must(tabs.some((t) => /^From trip reports.*\*$/.test(t)), `the desk opened on From trip reports (${tabs.join(" | ").slice(0, 200)})`);
  await page.waitForFunction(() => /lead/.test(document.body.innerText) && !/Loading…/.test(document.body.innerText), null, { timeout: 60000 }).catch(() => {});
  const text = await page.evaluate(() => document.body.innerText);
  must(/from 3 public reports/.test(text), "it read the three public reports");
  for (const [re, what] of [[/camp “Hogsback Camp” is not on the camp list/, "the camp the list lacks"], [/parties rappelled, and the page has no rappel text/, "the rappels"], [/2 parties reported rappels: most made 2.*Single 40 m/, "with the count and the rope"],
    [/logged a day-by-day plan, and the page has no trip plan/, "the logged plan"], [/described what they carried, and the page has no gear/, "the gear notes"], [/“Thin snow bridges” reported by 2 parties/, "the hazard two parties met"], [/the page has no approach, and climbers have written the climb up/, "the missing approach"]])
    must(re.test(text), "a lead for " + what);
  must(!/PROBE-GEAR-WORDS|PROBE-WRITEUP|PROBE-PLAN-TITLE/.test(text), "no lead prints a sentence a climber wrote");
  must(!/Just Enough/.test(text), "a report with nothing the page lacks raises no lead");
  if (process.env.DUMP) console.log(await page.evaluate(() => document.querySelector("main, #root").innerHTML.slice(-3000)));
  const hrefs = await page.evaluate(() => [...document.querySelectorAll("table a")].map((a) => a.getAttribute("href")));
  must(hrefs.length >= 7 && hrefs.every((h) => /\?route=wa_mount_baker_coleman_deming$/.test(h || "")), `every lead links to its climb (${hrefs.length} links)`);
  await page.selectOption('select[aria-label="Kind of lead"]', "camp");
  await sleep(400);
  const rows = await page.evaluate(() => document.querySelectorAll("table tbody tr").length);
  must(rows === 1, `the Camps filter leaves the one camp lead (${rows})`);
  must(other.length === 0 && calls.length === 0 && filed.length === 0, `showing the leads wrote nothing (${other.length + calls.length + filed.length} writes)`);
  // Done on the camp lead: one call to the admin's door, and the lead leaves the list
  await page.fill('input[aria-label="Note (optional)"]', "added to the camp list");
  await page.evaluate(() => { const b = [...document.querySelectorAll("table button")].find((e) => (e.textContent || "").trim() === "Done"); if (b) b.click(); });
  await page.waitForFunction(() => /Marked done/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {});
  const f = filed[0] || {};
  must(filed.length === 1 && f.p_audit === "trip-reports" && f.p_status === "done" && /^wa_mount_baker_coleman_deming:camp:/.test(f.p_item_key || "") && f.p_route_id === "wa_mount_baker_coleman_deming" && f.p_note === "added to the camp list", `Done filed the lead once, with its key, climb and note (${JSON.stringify(f).slice(0, 200)})`);
  await page.waitForFunction(() => /Nothing left to look at here/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {});
  must(await page.evaluate(() => /Nothing left to look at here/.test(document.body.innerText)), "the settled lead left the Camps list");
  await page.selectOption('select[aria-label="Kind of lead"]', "all"); await sleep(400);
  const left = await page.evaluate(() => document.querySelectorAll("table tbody tr").length);
  must(left === 6, `the other six leads are still there (${left})`);
  must(other.length === 0 && calls.length === 0, "nothing was written to a climb");
  must(pageErrors.length === 0, `no uncaught page errors${pageErrors.length ? " — " + pageErrors[0] : ""}`);
  console.log(`\n  assertions: ${asserted}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
if (bad) { console.error(`\n${bad} failure(s).`); process.exit(1); }
console.log("\n  The Review desk lists what trip reports hold that a climb's page lacks, remembers a lead you settle, and writes nothing to a climb.");
