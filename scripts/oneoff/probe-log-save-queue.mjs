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
//   node scripts/oneoff/probe-log-save-queue.mjs [--shot FILE.png]   (--shot: Completed with a climb marked Waiting to send)
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

assertQuietBox("probe-log-save-queue.mjs");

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

const table = [LEGACY];           // climb_logs
const calls = [];                 // every write the app attempted: { m, id, body, at }
const net_ = { slowInsertMs: 0, cutUpdates: false, cutAll: false, loseInsertOnce: false, refuseInserts: false, dupSeen: 0 };
let seq = 1;
const newId = () => "bbbbbbbb-0000-4000-8000-" + String(seq++).padStart(12, "0");

const DLG = '[role="dialog"][aria-label="Log a climb"]';
let server = null, browser = null;
try {
  const port = await claimPort(5350);
  const base = `http://127.0.0.1:${port}/Climbing-App/`;
  server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env } });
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
        if (net_.cutAll) return route.abort("internetdisconnected");
        // the account ANSWERS, and says no (a rule of the database), which is not the same as being unreachable
        if (net_.refuseInserts) return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: "23514", details: null, hint: null, message: 'new row for relation "climb_logs" violates check constraint "probe_rule"' }) });
        if (net_.slowInsertMs) await sleep(net_.slowInsertMs);
        const row = { id: newId(), created_at: new Date().toISOString(), fa_ascent: false, developed: false, ...(Array.isArray(body) ? body[0] : body) };
        // the primary key, as the database enforces it
        if (table.some((r) => r.id === row.id)) { net_.dupSeen++; return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ code: "23505", details: null, hint: null, message: 'duplicate key value violates unique constraint "climb_logs_pkey"' }) }); }
        table.push(row);
        // the request landed and its ANSWER was lost: the row exists, the browser is told the connection dropped
        if (net_.loseInsertOnce) { net_.loseInsertOnce = false; return route.abort("internetdisconnected"); }
        return send([row], 201);
      }
      if (m === "PATCH") {
        const id = idEq && decodeURIComponent(idEq);
        calls.push({ m, id, body, at: Date.now(), cut: net_.cutUpdates });
        if (net_.cutUpdates || net_.cutAll) return route.abort("internetdisconnected");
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
  const openRoute = async (id) => { await page.goto(base + "?route=" + id, { waitUntil: "domcontentloaded" }); await page.waitForSelector('button[aria-label^="Log"]', { timeout: 90000 }).catch(() => {}); await sleep(2000); };
  const writes = (m) => calls.filter((c) => c.m === m);
  const completedCount = async () => {
    await tap("Logbook"); await sleep(1200); await tap("Completed"); await sleep(1500);
    const t = await page.evaluate(() => document.body.innerText);
    const mm = t.match(/(\d+) logged climbs?/); return mm ? Number(mm[1]) : null;
  };

  // ── signed in? ──
  await openRoute("wa_just_enough");
  const bodyText = await page.evaluate(() => document.body.innerText);
  must(!/Sign in to get notifications|View as guest/.test(bodyText), "the app treats the stored session as signed in");
  // a new account is shown the terms once; accept them as a climber would, so nothing sits over the pages below
  await tap("I’m 18 or older — I accept"); await sleep(1200);
  const blocked = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].map((d) => d.getAttribute("aria-label") || d.innerText.slice(0, 40)));
  must(blocked.length === 0, `nothing is open over the climb's page (${blocked.join(" | ") || "no dialogs"})`);

  // ── A. an older stored climb with NO style or outcome: opens, saves nothing by being opened, closes ──
  console.log("\nA. a stored climb with no style or outcome");
  const n0 = await completedCount();
  must(n0 === 1, `Completed lists the stored climb (${n0})`);
  const openedA = (await tap("Edit log")) || (await tap("Add trip report")) || (await tap("Edit report"));
  if (!openedA) console.log("       buttons on screen: " + (await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => (b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 40)).filter(Boolean).slice(0, 60).join(" | "))));
  must(openedA, "opened it from Completed");
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  await sleep(4000); // well past the 1.5 s save-as-you-go delay
  must(calls.length === 0, `opening it sent no write (${calls.length} sent)`);
  must(await tap("Close", DLG), "pressed ✕");
  await sleep(800);
  must(!(await page.$(DLG)), "it CLOSED (it used to refuse: the close went through a save that demanded a tick)");
  must(calls.length === 0, `closing it unchanged sent no write (${calls.length} sent)`);

  // ── B. the first save is slow; answers are given before it returns ──
  console.log("\nB. a slow first save, answers given before it returns");
  await openRoute("wa_mount_baker_coleman_deming");
  net_.slowInsertMs = 4000;
  must(await tap("Log this climb"), "opened the form");
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  await sleep(600);
  must(await tap("Summit", DLG), "picked Summit");
  await sleep(250);
  must(await tap("✓ Log it", DLG), "pressed Log it");
  await page.waitForFunction((q) => { const d = document.querySelector(q); return !!d && /Logged: /.test(d.innerText); }, DLG, { timeout: 15000 }).catch(() => {});
  must(/Saving/.test(await head()), 'while the insert is out the form says "Saving", not "Saved"');
  must(await tap("Patchy", DLG), "answered snow (insert still out)");
  must(await tap("Busy", DLG), "answered crowds (insert still out)");
  await waitHead(/\bSaved\b/, 25000);
  must(/\bSaved\b/.test(await head()), 'it says "Saved" once the account answered');
  net_.slowInsertMs = 0;
  must(writes("POST").length === 1, `ONE insert went out (${writes("POST").length})`);
  const newRow = table.find((r) => r.route_id === "wa_mount_baker_coleman_deming");
  must(!!newRow && table.filter((r) => r.route_id === "wa_mount_baker_coleman_deming").length === 1, "the table holds one row for this climb");
  must(writes("PATCH").length >= 1 && writes("PATCH").every((c) => newRow && c.id === newRow.id), `the later saves UPDATED that row (${writes("PATCH").length} update(s), all to it)`);
  must(!!newRow && newRow.snow_condition === "Patchy" && newRow.crowd_level === "Busy", `the row carries the answers given while the insert was out (${newRow && newRow.snow_condition}, ${newRow && newRow.crowd_level})`);
  must(!!newRow && !("trip_report_visibility" in newRow) , "no save sent a visibility: the stored setting decides it, never this device's copy");

  // ── C. a save that cannot reach the account ──
  console.log("\nC. the connection is cut for an update");
  net_.cutUpdates = true;
  const beforeCut = writes("PATCH").length;
  await page.fill(DLG + ' input[aria-label="Car-to-car time in hours"]', "9:30").catch(() => {});
  await waitHead(/Not in your account yet/, 15000);
  must(/Not in your account yet/.test(await head()), 'the form says "Not in your account yet"');
  must(writes("PATCH").filter((c) => c.cut).length >= 1, "that update really was cut");
  const toasts = await page.evaluate(() => [...document.querySelectorAll('[role="status"],[role="alert"]')].map((x) => (x.textContent || "").trim()).filter((t) => /didn.t (save|reach)/i.test(t)));
  must(toasts.length === 0, `no toast was raised over the form for it (${toasts.length})`);
  net_.cutUpdates = false;
  await waitHead(/\bSaved\b/, 25000);
  must(/\bSaved\b/.test(await head()), "with the connection back it sent the save again by itself");
  must(!!newRow && newRow.car_to_car_minutes === 570, `the row now carries the answer whose save had failed (car_to_car_minutes ${newRow && newRow.car_to_car_minutes})`);
  must(writes("PATCH").length > beforeCut + 1, "a retry went out after the cut one");
  must(await tap("Done", DLG), "pressed Done");
  await sleep(900);
  must(!(await page.$(DLG)), "the form closed");
  must(writes("POST").length === 1, `still one insert after Done (${writes("POST").length})`);

  // ── D. Completed shows the climb once, before and after a reload ──
  console.log("\nD. one climb on screen, not one per save");
  await sleep(2500);
  const n1 = await completedCount();
  must(n1 === 2, `Completed counts 2 in this tab: the stored climb and the new one (${n1})`);
  await page.reload({ waitUntil: "domcontentloaded" });
  await sleep(3000);
  const n2 = await completedCount();
  must(n2 === 2, `...and 2 after a reload (${n2})`);

  // ── E. deleted while its first save is still out ──
  console.log("\nE. deleted before its first save comes back");
  await openRoute("co_mt_belford_mt_belford_falls");
  const postsBefore = writes("POST").length, rowsBefore = table.length;
  net_.slowInsertMs = 5000;
  must(await tap("Log this climb"), "opened the form");
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  await sleep(600);
  must(await tap("Lead", DLG), "picked Lead");
  await sleep(250);
  must(await tap("✓ Log it", DLG), "pressed Log it");
  await page.waitForFunction((q) => { const d = document.querySelector(q); return !!d && /Logged: /.test(d.innerText); }, DLG, { timeout: 15000 }).catch(() => {});
  must(await tap("Thin", DLG), "gave an answer (so a save is queued behind the insert)");
  await sleep(300);
  must(await tap("Delete this log", DLG) || await tap("Delete trip report", DLG), "pressed Delete");
  await sleep(500);
  // the CONFIRMATION's button, not the form's own (they can carry the same words): the last dialog on the page
  const confirmed = await page.evaluate((q) => { const ds = [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].filter((d) => !d.matches(q)); const d = ds[ds.length - 1]; if (!d) return "no confirmation dialog"; const b = [...d.querySelectorAll("button")].find((x) => /^Delete/.test((x.textContent || "").trim())); if (!b) return "no Delete button in: " + d.innerText.slice(0, 80); b.click(); return "ok"; }, DLG);
  must(confirmed === "ok", "confirmed the delete in its own dialog" + (confirmed === "ok" ? "" : " (" + confirmed + ")"));
  await sleep(9000); // the insert returns at 5 s; anything queued behind it would go out after
  net_.slowInsertMs = 0;
  must(writes("POST").length === postsBefore + 1, "its one insert was already on the way");
  must(table.length === rowsBefore, `the row was deleted once its insert landed (table ${rowsBefore} -> ${table.length})`);
  const iceWrites = calls.filter((c) => c.at > 0 && c.m === "PATCH" && !table.some((r) => r.id === c.id) && c.id !== (newRow && newRow.id));
  must(iceWrites.length === 0, `nothing queued behind the insert wrote the deleted log back (${iceWrites.length} update(s) to it)`);
  must(writes("DELETE").length === 1, `one delete went out (${writes("DELETE").length})`);
  const n3 = await completedCount();
  must(n3 === 2, `Completed still counts 2: no ghost of the deleted climb (${n3})`);

  // ── F. no connection at all ──
  console.log("\nF. no connection: the climb waits on the device, across a reload, and sends itself");
  const rowsOf = (rid) => table.filter((r) => r.route_id === rid);
  await openRoute("co_mt_belford_mt_belford_falls");
  net_.cutAll = true;
  must(await tap("Log this climb"), "opened the form");
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  await sleep(600);
  must(await tap("Lead", DLG), "picked Lead");
  await sleep(250);
  must(await tap("✓ Log it", DLG), "pressed Log it");
  await waitHead(/Not in your account yet/, 20000);
  must(/Not in your account yet/.test(await head()), 'the form says "Not in your account yet. Kept on this device"');
  must(await tap("Done", DLG), "pressed Done");
  await sleep(700);
  must(!(await page.$(DLG)), "the form closed");
  must(rowsOf("co_mt_belford_mt_belford_falls").length === 0, "nothing reached the account");
  const nF1 = await completedCount();
  const tF1 = await page.evaluate(() => document.body.innerText);
  { const at = process.argv.indexOf("--shot"); if (at > 0 && process.argv[at + 1]) { await page.evaluate(() => { const el = [...document.querySelectorAll("span")].find((x) => (x.textContent || "").trim() === "Waiting to send"); if (el) el.scrollIntoView({ block: "center" }); }); await sleep(300); await page.screenshot({ path: process.argv[at + 1] }); } }
  must(nF1 === 3 && /Waiting to send/.test(tF1), `Completed lists it, marked Waiting to send (${nF1} climbs)`);
  await page.reload({ waitUntil: "domcontentloaded" });
  await sleep(7000); // past the first send attempt, which is still cut
  const nF2 = await completedCount();
  const tF2 = await page.evaluate(() => document.body.innerText);
  must(nF2 === 3 && /Waiting to send/.test(tF2), `after a RELOAD with no connection it is still listed, still waiting (${nF2} climbs)`);
  must(rowsOf("co_mt_belford_mt_belford_falls").length === 0, "...and still not in the account");
  net_.cutAll = false;
  const tOnline = Date.now();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  for (let i = 0; i < 40 && !rowsOf("co_mt_belford_mt_belford_falls").length; i++) await sleep(500);
  const sent = rowsOf("co_mt_belford_mt_belford_falls");
  must(sent.length === 1 && sent[0].tick_type === "Lead", `when the connection returned it was sent by itself (${sent.length} row, ${sent[0] && sent[0].tick_type})`);
  await sleep(2500);
  const landed = calls.filter((c) => c.m === "POST" && c.at > tOnline).length, afterSend = calls.length;
  must(landed === 1, `...in ONE insert after the connection returned (${landed})`);
  await sleep(2500);
  const nF3 = await completedCount();
  const tF3 = await page.evaluate(() => document.body.innerText);
  must(nF3 === 3 && !/Waiting to send/.test(tF3), `Completed still counts 3 and nothing says Waiting to send (${nF3})`);
  await page.reload({ waitUntil: "domcontentloaded" });
  await sleep(7000);
  must(calls.length === afterSend, `a reload after that sends NOTHING more: no insert, no update (${calls.length - afterSend} request(s))`);

  // ── G. the insert lands, its answer is lost ──
  console.log("\nG. the insert reaches the account but its answer never arrives");
  await openRoute("wa_just_enough");
  const before = rowsOf("wa_just_enough").length;
  net_.loseInsertOnce = true;
  must(await tap("Log this climb") || await tap("Logged. Log this climb again"), "opened the form");
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  await sleep(600);
  must(await tap("Redpoint", DLG), "picked Redpoint");
  await sleep(250);
  must(await tap("✓ Log it", DLG), "pressed Log it");
  await waitHead(/\bSaved\b/, 40000);
  must(/\bSaved\b/.test(await head()), "the form ends on Saved after trying again");
  must(net_.dupSeen >= 1, `the retry asked for the SAME row and the database refused a second one (${net_.dupSeen} refusal(s))`);
  must(rowsOf("wa_just_enough").length === before + 1, `ONE new row for this climb, not two (${before} -> ${rowsOf("wa_just_enough").length})`);
  must(await tap("Done", DLG), "pressed Done");
  await sleep(700);

  // ── H. deleted while it waits ──
  console.log("\nH. a climb deleted while it waits is never sent");
  const confirmDelete = () => page.evaluate((q) => { const ds = [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].filter((d) => !d.matches(q)); const d = ds[ds.length - 1]; if (!d) return "no confirmation dialog"; const b = [...d.querySelectorAll("button")].find((x) => /^Delete/.test((x.textContent || "").trim())); if (!b) return "no Delete button"; b.click(); return "ok"; }, DLG);
  await openRoute("wa_mount_baker_coleman_deming");
  const bakerBefore = rowsOf("wa_mount_baker_coleman_deming").length;
  net_.cutAll = true;
  must(await tap("Log this climb") || await tap("Logged. Log this climb again"), "opened the form");
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  await sleep(600);
  must(await tap("Attempt", DLG), "picked Attempt");
  await sleep(250);
  must(await tap("✓ Log it", DLG), "pressed Log it");
  await waitHead(/Not in your account yet/, 20000);
  must(await tap("Delete this log", DLG) || await tap("Delete trip report", DLG), "pressed Delete");
  await sleep(500);
  must((await confirmDelete()) === "ok", "confirmed the delete");
  await sleep(800);
  net_.cutAll = false;
  const tH = Date.now();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await sleep(7000);
  must(calls.filter((c) => c.m === "POST" && c.at > tH).length === 0, "with the connection back, no insert goes out for it");
  must(rowsOf("wa_mount_baker_coleman_deming").length === bakerBefore, "the account never receives it");
  await page.reload({ waitUntil: "domcontentloaded" });
  await sleep(7000);
  must(calls.filter((c) => c.m === "POST" && c.at > tH).length === 0, "...not after a reload either (it is off the device)");
  const tH2 = await (async () => { await completedCount(); return page.evaluate(() => document.body.innerText); })();
  must(!/Waiting to send/.test(tH2), "nothing in Completed is waiting");

  // ── I. the insert landed, its answer was lost, and the climber deletes it ──
  console.log("\nI. deleted after an insert whose answer was lost");
  await openRoute("wa_mount_baker_coleman_deming");
  net_.loseInsertOnce = true;
  must(await tap("Log this climb") || await tap("Logged. Log this climb again"), "opened the form");
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  await sleep(600);
  must(await tap("Attempt", DLG), "picked Attempt");
  await sleep(250);
  must(await tap("✓ Log it", DLG), "pressed Log it");
  await waitHead(/Not in your account yet/, 20000);
  must(rowsOf("wa_mount_baker_coleman_deming").length === bakerBefore + 1, "the row IS in the account (the answer was lost, not the request)");
  must(await tap("Delete this log", DLG) || await tap("Delete trip report", DLG), "pressed Delete before any retry");
  await sleep(500);
  must((await confirmDelete()) === "ok", "confirmed the delete");
  await sleep(4000);
  must(rowsOf("wa_mount_baker_coleman_deming").length === bakerBefore, `the row it never heard about is deleted too (${bakerBefore + 1} -> ${rowsOf("wa_mount_baker_coleman_deming").length})`);

  // ── J. the account refuses the climb ──
  console.log("\nJ. the account refuses a climb: it is not called waiting, and is not sent for ever");
  await openRoute("co_mt_belford_mt_belford_falls");
  net_.refuseInserts = true;
  must(await tap("Log this climb") || await tap("Logged. Log this climb again"), "opened the form");
  await page.waitForSelector(DLG, { timeout: 30000 }).catch(() => {});
  await sleep(600);
  must(await tap("Lead", DLG), "picked Lead");
  await sleep(250);
  must(await tap("✓ Log it", DLG), "pressed Log it");
  await sleep(3000);
  const hJ = await head();
  must(!/Kept on this device/.test(hJ) && /Not saved yet/.test(hJ), `the form does not claim the device will send it later ("${hJ.split("\n")[2] || ""}")`);
  must(await tap("Done", DLG), "pressed Done");
  await sleep(1200);
  const toastJ = await page.evaluate(() => [...document.querySelectorAll('[role="status"],[role="alert"]')].map((x) => (x.textContent || "").trim()).filter((t) => /could not be saved/i.test(t)).join(" | "));
  must(/could not be saved/.test(toastJ) && /probe_rule/.test(toastJ), `closing says it could not be saved, and why ("${toastJ.slice(0, 110)}")`);
  const tJ = Date.now();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await sleep(6000);
  must(calls.filter((c) => c.m === "POST" && c.at > tJ).length === 0, "it is not sent again in the background (a refusal is not retried)");
  const textJ = await (async () => { await completedCount(); return page.evaluate(() => document.body.innerText); })();
  must(!/Waiting to send/.test(textJ), "Completed does not mark it Waiting to send");
  net_.refuseInserts = false;

  must(pageErrors.length === 0, `no uncaught page errors${pageErrors.length ? " — " + pageErrors[0] : ""}`);
  console.log(`\n  writes seen: ${writes("POST").length} insert(s), ${writes("PATCH").length} update(s), ${writes("DELETE").length} delete(s)`);
  console.log(`  assertions: ${asserted}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
if (bad) { console.error(`\n${bad} failure(s).`); process.exit(1); }
console.log("\n  One log stays one row through a slow save, a cut connection, a reload and a delete.");
