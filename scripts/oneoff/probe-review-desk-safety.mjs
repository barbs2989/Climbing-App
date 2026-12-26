// THE SAFETY SECTION'S AI SUGGESTION, RENDERED: signed in as an admin with four waiting reports answered locally (one
// with a suggestion, one urgent, one the AI has not read, one that may concern a child and is never sent), each card
// shows the right box, the written rules carry the new lines, and looking writes nothing. A second pass answers the
// suggestions read with "no such table" (before migration 0693 lands) and with a failure. Needs BOTH builds in one folder:
//
//   npx vite build --outDir <folder> && npx vite build --config vite.review.config.js --outDir <folder> && DIST=<folder> node scripts/oneoff/probe-review-desk-safety.mjs
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

assertQuietBox("probe-review-desk-safety.mjs");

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
const RP = (n, o) => ({ id: "dddddddd-0000-4000-8000-00000000000" + n, reporter: UID, reporter_label: null, reported_id: U2, reported_name: "PROBE-REPORTED", reason: "Harassment or bullying", detail: "", status: "open", created_at: "2026-12-26T10:0" + n + ":00Z", reviewed_at: null, target_kind: "message", target_id: "m" + n, snapshot: "", snapshot_media: null, snapshot_at: null, ...o });
const REPORTS = [RP(1, { snapshot: "PROBE-INSULT you are useless" }), RP(2, { reason: "Threats or violence", snapshot: "PROBE-THREAT I will cut your rope" }), RP(3, { snapshot: "PROBE-UNREAD see you at 7" }), RP(4, { reason: "Something else", detail: "she told me she is 15", snapshot: "PROBE-HELD come climb, just us" })];
const SG = (n, o) => ({ report_id: REPORTS[n - 1].id, report_hash: "h", summary: "PROBE-SUMMARY-" + n, rule: "harassment_hate_or_private_info", content_action: "remove", account_action: "suspend", urgent: false, reasoning: "PROBE-WHY-" + n, model: "probe", checked_at: "2026-12-26T11:00:00Z", ...o });
const SUGS = [SG(1, {}), SG(2, { rule: "threat_or_danger", account_action: "ban", urgent: true }), SG(4, { summary: "PROBE-MUST-NOT-SHOW" })];
const CLOSED = [RP(5, { status: "actioned", reviewed_at: "2026-12-25T10:00:00Z", snapshot: "PROBE-CLOSED-SAME" }), RP(6, { status: "dismissed", reviewed_at: "2026-12-25T11:00:00Z", snapshot: "PROBE-CLOSED-DIFF" }), RP(7, { status: "dismissed", reviewed_at: "2026-12-25T12:00:00Z", snapshot: "PROBE-CLOSED-NOAI" })];
SUGS.push({ ...SG(1, {}), report_id: CLOSED[0].id, reasoning: "PROBE-WHY-5" }, { ...SG(1, {}), report_id: CLOSED[1].id, reasoning: "PROBE-WHY-6" });
const sugMode = { v: "ok" };      // ok | missing (no such table) | fail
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
    if (tbl === "user_reports" && (m === "GET" || m === "HEAD")) return send(/status=in\.\((open|"open")/.test(url) ? REPORTS : /status=in\.\(("?)actioned/.test(url) ? CLOSED : /select=reported_id(&|$)/.test(url) ? REPORTS.map((r) => ({ reported_id: r.reported_id })) : []);
    if (tbl === "safety_ai_suggestions" && m === "GET") {
      if (sugMode.v === "missing") return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ code: "PGRST205", message: "Could not find the table 'public.safety_ai_suggestions' in the schema cache" }) });
      if (sugMode.v === "fail") return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ code: "XX000", message: "probe failure" }) });
      return send(SUGS);
    }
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



  const cards = () => page.evaluate(() => { const out = {}; ["PROBE-INSULT", "PROBE-THREAT", "PROBE-UNREAD", "PROBE-HELD"].forEach((k) => { let el = [...document.querySelectorAll("div")].filter((d) => (d.innerText || "").includes(k) && /AI SUGGESTION/.test(d.innerText || "")).pop(); out[k] = el ? el.innerText.replace(/\s+/g, " ") : ""; }); return out; });
  let opened = false;
  const openSafety = async () => { if (opened) await page.reload({ waitUntil: "domcontentloaded" }); else await page.goto(base + "review.html#safety", { waitUntil: "domcontentloaded" }); opened = true; await page.waitForFunction(() => /PROBE-INSULT/.test(document.body.innerText), null, { timeout: 90000 }).catch(() => {}); await sleep(1500); };
  await openSafety();
  let c = await cards();
  must(Object.values(c).every((t) => /AI SUGGESTION — YOU DECIDE/.test(t)), "every waiting report carries a box headed AI suggestion, you decide");
  must(/PROBE-SUMMARY-1/.test(c["PROBE-INSULT"]) && /Rule it thinks applies: Harassment, hate, or private information/.test(c["PROBE-INSULT"]) && /It would: remove it; suspend the account\./.test(c["PROBE-INSULT"]) && /Why: PROBE-WHY-1/.test(c["PROBE-INSULT"]), "a suggestion shows its summary, rule, what it would do and why");
  must(/It reads this as urgent/.test(c["PROBE-THREAT"]) && /ban the account/.test(c["PROBE-THREAT"]), "an urgent one says so and names the ban");
  must(!/It reads this as urgent/.test(c["PROBE-INSULT"]), "an ordinary one is not marked urgent");
  must(/Not read by the AI yet/.test(c["PROBE-UNREAD"]), "a report the AI has not read says so, and that you need not wait");
  must(/Not sent to the AI/.test(c["PROBE-HELD"]) && !/PROBE-MUST-NOT-SHOW/.test(c["PROBE-HELD"]), "a report that may concern a child says it was never sent, even if a row exists for it");
  const all = await page.evaluate(() => document.body.innerText);
  must(!/PROBE-MUST-NOT-SHOW/.test(all), "that stray suggestion shows nowhere on the page");
  must(await page.evaluate(() => [...document.querySelectorAll("button")].some((b) => /Remove|Dismiss|Keep/.test(b.textContent || ""))), "the owner's own buttons are still there");
  await page.evaluate(() => { const b = [...document.querySelectorAll("button, summary")].find((x) => /How to decide/.test(x.textContent || "")); if (b) b.click(); }); await sleep(600);
  const rules = await page.evaluate(() => document.body.innerText);
  must(/The AI’s suggestion/.test(rules) && /Someone who may harm themselves/.test(rules) && /Something that happened in person/.test(rules) && /Following, watching, turning up/.test(rules), "How to decide carries the new written rules");
  // the three later items: saved replies, the spot-check on closed reports, and j / k
  const clickBtn = (re) => page.evaluate((src) => { const b = [...document.querySelectorAll("button")].find((x) => new RegExp(src).test((x.textContent || "").trim())); if (b) b.click(); return !!b; }, re.source);
  await clickBtn(/^Waiting/); await sleep(800);
  await page.keyboard.press("j"); await page.keyboard.press("j"); await sleep(300);
  must(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("data-report-card")) === "1", "j steps to the next report card (two presses reach the second)");
  await page.keyboard.press("k"); await sleep(200);
  must(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("data-report-card")) === "0", "k steps back");
  await clickBtn(/^Suspend…$/); await sleep(400);
  must(await page.evaluate(() => !!document.querySelector('[role="group"][aria-label="Saved replies"]')), "Suspend offers saved replies");
  await page.evaluate(() => { const g = document.querySelector('[role="group"][aria-label="Saved replies"]'); const b = [...g.querySelectorAll("button")].find((x) => x.textContent.trim() === "Threats"); b.click(); }); await sleep(300);
  const shown = await page.evaluate(() => { const g = document.querySelector('[role="group"][aria-label="Saved replies"]'); const i = g.parentElement.querySelector("input.rd-in"); return i ? i.value : ""; });
  must(/^A threat of violence or intimidation/.test(shown) && !/PROBE|reporter/i.test(shown), `a saved reply fills what the person is shown, naming nobody (${shown.slice(0, 40)}…)`);
  await clickBtn(/^Closed$/); await page.waitForFunction(() => /PROBE-CLOSED-SAME/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {}); await sleep(800);
  let closed = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  must(/Of 2 closed reports the AI read, its suggestion matched what you did on 1\./.test(closed), "Closed counts how often the AI's suggestion matched what was done");
  must(/The AI had suggested the same: .*PROBE-WHY-5/.test(closed) && /The AI had suggested otherwise: .*PROBE-WHY-6/.test(closed), "each closed report says whether the AI had suggested the same or otherwise");
  must(await page.evaluate(() => document.querySelectorAll("[data-ai-was]").length) === 2, "a closed report the AI never read carries no such line");
  await clickBtn(/^Show the 1 where it differed$/); await sleep(400);
  closed = await page.evaluate(() => document.body.innerText);
  must(/PROBE-CLOSED-DIFF/.test(closed) && !/PROBE-CLOSED-SAME/.test(closed) && !/PROBE-CLOSED-NOAI/.test(closed), "the filter leaves only the report where it differed");
  sugMode.v = "missing"; await openSafety(); c = await cards();
  must(/Not read by the AI yet/.test(c["PROBE-INSULT"]) && !/could not be read/.test(c["PROBE-INSULT"]), "before the table exists, cards say not read yet, not an error");
  sugMode.v = "fail"; await openSafety(); await page.waitForFunction(() => /could not be read/.test(document.body.innerText), null, { timeout: 45000 }).catch(() => {}); c = await cards();
  must(/could not be read\. Decide from the report itself/.test(c["PROBE-INSULT"]), "a failed read says so and does not look like no suggestion");
  must(/Not sent to the AI/.test(c["PROBE-HELD"]), "the never-sent card says the same whatever the read did");
  must(other.length === 0 && calls.length === 0, `looking wrote nothing (${other.length + calls.length} writes)`);
  must(pageErrors.length === 0, `no uncaught page errors${pageErrors.length ? " — " + pageErrors[0] : ""}`);
  console.log(`\n  assertions: ${asserted}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
if (bad) { console.error(`\n${bad} failure(s).`); process.exit(1); }
console.log("\n  Each waiting report shows the right AI suggestion box, and the never-sent one shows none.");
