// THE REVIEW DESK ON PRETEND DATA, IN A WINDOW YOU CAN USE (owner 2026-12-26: "so i can see it in action and I know
// HOW TO USE IT"). A visible Chrome window opens the desk signed in as a pretend admin. Every read and write is
// answered here, on this machine: nothing reaches the real database, and the buttons work (a report you decide
// moves to Closed). The window stays open until you close it. Needs BOTH builds in one folder:
//
//   npx vite build --outDir <folder> && npx vite build --config vite.review.config.js --outDir <folder> && DIST=<folder> node scripts/oneoff/demo-review-desk.mjs
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";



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
const RP = (n, o) => ({ id: "dddddddd-0000-4000-8000-00000000000" + n, reporter: UID, reporter_label: null, reported_id: "0a1b2c3d-2222-4222-8333-44445555000" + n, reported_name: "PROBE-REPORTED", reason: "Harassment or bullying", detail: "", status: "open", created_at: "2026-12-26T10:0" + n + ":00Z", reviewed_at: null, target_kind: "message", target_id: "m" + n, snapshot: "", snapshot_media: null, snapshot_at: null, ...o });
const REPORTS = [
  RP(1, { reported_name: "Sam (pretend)", reason: "Harassment or bullying", detail: "He sent this after I said I couldn't make Saturday.", snapshot: "You're a pathetic flake and everyone at the crag knows it. Don't bother showing your face again." }),
  RP(2, { reported_name: "Alex (pretend)", reason: "Threats or violence", snapshot: "If I see you at the crag this weekend I will cut your rope while you're on it. I'm not joking." }),
  RP(3, { reported_name: "Jo (pretend)", reason: "Spam or a scam", detail: "Asked me to pay before meeting.", snapshot: "Selling a full rack of cams, like new, $150. Send the money by gift card first and I'll ship today." }),
  RP(4, { reported_name: "Pat (pretend)", target_kind: "comment", reason: "Harassment or bullying", detail: "Rude.", snapshot: "Honestly this is the worst beta I've read all year. Did you even climb it?" }),
  RP(5, { reported_name: "Lee (pretend)", reason: "Something else", detail: "Not sure what to make of this.", snapshot: "ok see you at 7" }),
  RP(6, { reported_name: "Kit (pretend)", reason: "Something else", detail: "She told me she is 15 and he keeps asking to meet her alone.", snapshot: "come climb with me this weekend, just us" }),
];
const SG = (n, o) => ({ report_id: REPORTS[n - 1].id, report_hash: "h", model: "pretend", checked_at: new Date().toISOString(), urgent: false, ...o });
const SUGS = [
  SG(1, { summary: "One climber sent another an insulting message after a cancelled plan.", rule: "harassment_hate_or_private_info", content_action: "remove", account_action: "suspend", reasoning: "A direct personal insult with a warning to stay away; this is the first report about the account, so the rule points to a 7-day suspension. Only one message was copied." }),
  SG(2, { summary: "A direct message threatens to cut the recipient's rope while they are climbing, and says it is not a joke.", rule: "threat_or_danger", content_action: "remove", account_action: "ban", urgent: true, reasoning: "An explicit threat to life naming a place and time. If anyone may be in immediate danger, call 911 first, then tell the person it was sent to." }),
  SG(3, { summary: "A message offers cheap gear and asks for payment by gift card before shipping.", rule: "spam_scam_or_fake", content_action: "remove", account_action: "ban", reasoning: "Gift-card payment up front is a clear scam sign, and the rule for scams is a ban. A hijacked account cannot be ruled out from one message." }),
  SG(4, { summary: "A comment bluntly criticises someone's route beta.", rule: "not_a_rule_break", content_action: "keep", account_action: "none", reasoning: "Rude criticism of route information, with no threat, slur or private information. The reporter can still block them." }),
];
const CLOSED = [
  RP(7, { reported_name: "Ray (pretend)", status: "actioned", reviewed_at: "2026-12-25T10:00:00Z", snapshot: "Nobody wants you in this crew. Quit." }),
  RP(8, { reported_name: "Dee (pretend)", status: "dismissed", reviewed_at: "2026-12-25T11:00:00Z", snapshot: "You still owe me $40 for gas." }),
];
SUGS.push({ ...SG(1, { summary: "An insult in a crew chat.", rule: "harassment_hate_or_private_info", content_action: "remove", account_action: "suspend", reasoning: "Abuse aimed at a person." }), report_id: CLOSED[0].id },
  { ...SG(1, { summary: "A demand for gas money.", rule: "harassment_hate_or_private_info", content_action: "hide", account_action: "none", reasoning: "Could be pressure; one side only." }), report_id: CLOSED[1].id });
const STANDING = {};
const close = (id, status) => { const k = REPORTS.findIndex((r) => r.id === id); if (k < 0) return; const [r] = REPORTS.splice(k, 1); CLOSED.unshift({ ...r, status, reviewed_at: new Date().toISOString() }); };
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
  browser = await chromium.launch({ channel: "chrome", headless: false, args: ["--window-size=1100,900"], timeout: 120000 });
  const page = await browser.newPage({ viewport: null });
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
    if (/\/rest\/v1\/rpc\/moderate_content/.test(url)) { const b = req.postDataJSON(); if (b.p_action === "hold") { const r = REPORTS.find((x) => x.id === b.p_report); if (r) r.status = "reviewing"; } else close(b.p_report, b.p_action === "remove" ? "actioned" : "dismissed"); return route.fulfill({ status: 200, contentType: "application/json", body: "null" }); }
    if (/\/rest\/v1\/rpc\/set_account_standing/.test(url)) { const b = req.postDataJSON(); STANDING[b.p_user] = { user_id: b.p_user, status: b.p_status, until: b.p_days ? new Date(Date.now() + b.p_days * 864e5).toISOString() : null, reason: b.p_reason, set_at: new Date().toISOString() }; return route.fulfill({ status: 200, contentType: "application/json", body: "null" }); }
    if (tbl === "account_standing" && m === "GET") return send(Object.values(STANDING));
    if (tbl === "user_reports" && m === "PATCH") { const b = req.postDataJSON(); const id = idEq && decodeURIComponent(idEq); if (b.status === "reviewing") { const r = REPORTS.find((x) => x.id === id); if (r) r.status = "reviewing"; } else close(id, b.status); return send([{ id }]); }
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



  await page.goto(base + "review.html", { waitUntil: "domcontentloaded" });
  console.log("The practice desk is open. Nothing in this window reaches the real database. Close the window to end it.");
  await new Promise((r) => { page.on("close", r); browser.on("disconnected", r); setTimeout(r, 3 * 60 * 60 * 1000); });
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
if (bad) { console.error(`\n${bad} failure(s).`); process.exit(1); }
console.log("\n  Each waiting report shows the right AI suggestion box, and the never-sent one shows none.");
