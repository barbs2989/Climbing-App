// THE REVIEW DESK'S FIRST SCREEN, RENDERED: signed in as an admin with four held edits answered locally (one the AI has
// not checked, one with one source so far, one still on one source after the deeper pass, one confirmed by two), the
// desk opens on Needs you, lists the steps in the order to work them with the right counts, keeps what the AI is still
// working on apart, and a step opens the edits table already filtered, with the AI's phase and source in the row.
// Same method as probe-review-desk-report-leads.mjs: no project, no database slot. Needs BOTH builds in one folder:
//
//   npx vite build --outDir <folder> && npx vite build --config vite.review.config.js --outDir <folder> && DIST=<folder> node scripts/oneoff/probe-review-desk-home.mjs
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

assertQuietBox("probe-review-desk-home.mjs");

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
const E = (n, o) => ({ id: "eeeeeeee-0000-4000-8000-00000000000" + n, route_id: "wa_mount_baker_coleman_deming", area_id: null, kind: "field", field: "grade", value: "II", reason: "", contributor: U2, status: "pending", created_at: "2026-12-2" + n + "T10:00:00Z", review_note: null, challenges_lock: false, routes: { name: "Coleman–Deming Glacier" }, ...o });
// four held edits, one in each place the AI can leave one: not looked at, one source so far, one source after the
// deeper pass (yours to research), and confirmed by two
const EDITS = [E(1, { field: "length" , value: 1000 }), E(2, { field: "pitches", value: 3 }), E(3, { field: "season", value: "May to July" }), E(4, { field: "fa", value: "PROBE party, 1911" })];
const V = (n, o) => ({ item_kind: "contribution", item_id: EDITS[n - 1].id, item_hash: "h" + n, ai_value: null, verdict: "agree", confidence: "1-source", sources: [{ url: "https://www.example-guide.org/baker", quote: "probe quote" }], reasoning: "probe", model: "claude sonnet (review-autopilot)", checked_at: "2026-12-26T00:00:00Z", auto_action: null, auto_note: null, auto_at: null, auto_hash: null, ...o });
const VERDICTS = [V(2, {}), V(3, { model: "claude opus (review-autopilot, deep)", auto_action: "needs_owner", auto_note: "Still only one source after deeper research.", auto_hash: "h3" }), V(4, { confidence: "2-source", sources: [{ url: "https://a.example.org/x", quote: "q" }, { url: "https://b.example.com/y", quote: "q" }] })];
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
    if (tbl === "contributions" && (m === "GET" || m === "HEAD")) return send(/kind=eq\.field/.test(url) && /status=eq\.pending/.test(url) ? EDITS : []);
    if (tbl === "review_ai_verdicts" && m === "GET") return send(VERDICTS);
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



  await page.goto(base + "review.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => /to work, in this order|Nothing is waiting on you/.test(document.body.innerText), null, { timeout: 90000 }).catch(() => {});
  const tabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((t) => (t.textContent || "").trim() + (t.getAttribute("aria-selected") === "true" ? "*" : "")));
  must(/^Needs you.*\*$/.test(tabs[0] || ""), `the desk opens on Needs you, the first tab (${tabs.slice(0, 3).join(" | ")})`);
  await page.waitForFunction(() => /The AI is still working on/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {});
  const stepsOf = () => page.evaluate(() => [...document.querySelectorAll("ol > li > button")].map((b) => (b.innerText || "").replace(/\s+/g, " ").trim()));
  const steps = await stepsOf();
  must(steps.length === 2, `two steps are yours (${steps.length}: ${steps.map((s) => s.slice(0, 40)).join(" || ")})`);
  must(/^1 Manual research .* 1$/.test(steps[0] || ""), "first: Manual research, 1 waiting");
  must(/^2 Confirmed by two sources .* 1$/.test(steps[1] || ""), "then: Confirmed by two sources, 1 waiting");
  const text = await page.evaluate(() => document.body.innerText);
  must(/The AI is still working on 2, nothing for you to do yet: 1 not checked yet, 1 in line for deeper research/.test(text), "what the AI is still working on is kept apart from your steps");
  must(/Clear: .*Safety reports and appeals.*Proposed climbs and areas/.test(text), "queues with nothing waiting are listed as clear");
  must(await page.evaluate(() => [...document.querySelectorAll("button")].some((b) => /^Start: Manual research/.test((b.textContent || "").trim()))), "Start names the first step");
  await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Start: /.test((x.textContent || "").trim())); if (b) b.click(); });
  await page.waitForSelector("table.rd-table tbody tr", { timeout: 30000 }).catch(() => {});
  const rows = await page.evaluate(() => [...document.querySelectorAll("table.rd-table tbody tr.rd-row")].map((r) => (r.innerText || "").replace(/\s+/g, " ")));
  must(rows.length === 1 && /season/i.test(rows[0]), `Start opened the edits table on the one manual-research edit (${rows.length} rows)`);
  must(/Manual research/.test(rows[0] || "") && /example-guide\.org/.test(rows[0] || ""), "its row names the phase and links the source the AI found");
  const href = await page.evaluate(() => { const a = document.querySelector("table.rd-table tbody tr.rd-row a"); return a && a.getAttribute("href"); });
  must(href === "https://www.example-guide.org/baker", `the source link goes to the page the AI read (${href})`);
  await page.selectOption('select[aria-label="AI verdict"]', "deeper"); await sleep(400);
  const deep = await page.evaluate(() => [...document.querySelectorAll("table.rd-table tbody tr.rd-row")].map((r) => (r.innerText || "").replace(/\s+/g, " ")));
  must(deep.length === 1 && /Deeper research next/.test(deep[0]), "the Deeper research filter shows the edit waiting on the AI's second pass");
  await page.selectOption('select[aria-label="AI verdict"]', "ready"); await sleep(400);
  must(await page.evaluate(() => document.querySelectorAll("table.rd-table tbody tr.rd-row").length === 1 && [...document.querySelectorAll("button")].some((b) => /Approve the 1 edit the AI confirmed/.test(b.textContent || ""))), "the Confirmed filter shows the one edit and its approve button");
  must(other.length === 0 && calls.length === 0, `looking wrote nothing (${other.length + calls.length} writes)`);
  must(pageErrors.length === 0, `no uncaught page errors${pageErrors.length ? " — " + pageErrors[0] : ""}`);
  console.log(`\n  assertions: ${asserted}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
if (bad) { console.error(`\n${bad} failure(s).`); process.exit(1); }
console.log("\n  The Review desk opens on what to do next, in order, and a step opens the right rows with the AI's phase and source.");
