// THE REVIEW DESK'S SYSTEM MAP ON PRETEND DATA: a browser test, and a window the owner can look at.
//
// It opens review.html#system signed in as a pretend admin and answers every read and write on this machine
// (nothing reaches the real database or GitHub), then walks the states the page has to get right:
//   healthy · a problem the team is fixing · a fix waiting for the owner (Approve) · a failing test with no
//   problem open yet · a fix settled today (Take back) · Pause · the manager never ran · the manager went quiet ·
//   the health could not be read (which must NOT read as "nothing is wrong").
//
//   npx vite build --outDir <folder> && npx vite build --config vite.review.config.js --outDir <folder>
//   DIST=<folder> node scripts/oneoff/probe-system-map.mjs            # the test, headless
//   DIST=<folder> node scripts/oneoff/probe-system-map.mjs --shots <dir>   # ...and a picture of each state
//   DIST=<folder> node scripts/oneoff/probe-system-map.mjs --show [state]  # a visible window that stays open
//                                                                           # state: healthy | fixing | waiting | never
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { buildSystemMap } from "../build-system-map.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const argv = process.argv.slice(2), opt = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true; };
const SHOW = opt("--show"), SHOTS = opt("--shots");
// A window for the owner to look at gives no verdict, so --show opens on a busy Mac too; the test itself does not.
const BOX = assertQuietBox("probe-system-map.mjs", SHOW ? { argv: [...process.argv, "--anyway"] } : {});
if (!process.env.DIST) { console.error("Set DIST to a folder holding both builds (see the top of this file)."); process.exit(1); }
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

// ── the pretend admin, and the pretend health ──
const { map: MAP } = buildSystemMap(ROOT);
const label = (id) => MAP.parts.find((p) => p.id === id).label;
const UID = "0a1b2c3d-1111-4222-8333-444455556666";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TOKEN = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 36000, email: "probe@climbmatch-qa.invalid" }) + ".probe";
const SESSION = { access_token: TOKEN, refresh_token: "probe-refresh", expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, token_type: "bearer", user: { id: UID, aud: "authenticated", role: "authenticated", email: "probe@climbmatch-qa.invalid", app_metadata: {}, user_metadata: {} } };
const PROFILE = { id: UID, is_admin: true, is_reviewer: true, name: "Probe Climber", username: "probe", show_name: true, disciplines: ["alpine"] };
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const CREW_READ = Object.keys(MAP.queryKeys).find((k) => MAP.queryKeys[k] === "c_crews"); // a read the crews code really declares
const okChecks = () => MAP.parts.flatMap((p) => ((p.members && p.members.tables) || []).slice(0, 2).map((t) => ({ part: p.id, check_key: "table:" + t, label: "The " + t + " table answers", ok: true, detail: null, checked_at: ago(2), since: ago(600) })));
const INC = (o) => ({ id: "dddddddd-0000-4000-8000-00000000000" + o.n, fingerprint: "probe:" + o.n, part: o.part, agent: MAP.parts.find((p) => p.id === o.part).agent, title: o.title, detail: o.detail, state: o.state, steps: o.steps, owner_reason: o.owner_reason || null, fix_url: o.fix_url || null,
  review_verdict: o.review_verdict || null, review_note: o.review_note || null, attempts: 1, opened_at: ago(50), updated_at: ago(5), resolved_at: o.resolved_at || null, approved_at: null, take_back_at: null, taken_back_at: null });
const S = (step, min, note) => ({ step, at: ago(min), ...(note ? { note } : {}) });
const STATES = {
  healthy: () => ({ team: { paused: false, paused_at: null, summary: "PROBE-SUMMARY 99 of 99 parts are working.", summary_at: ago(180), heartbeat_at: ago(2) }, checks: okChecks(), incidents: [], errors: [] }),
  fixing: () => ({ team: { paused: false, heartbeat_at: ago(2), summary: null, summary_at: null }, checks: okChecks(), errors: [{ kind: "error", screen: "crew", op: null, message: "PROBE-DEVICE-TEXT", build: "index-x.js", created_at: ago(20) }, { kind: "read", screen: "crew", op: CREW_READ, message: "Read failed", build: "index-x.js", created_at: ago(18) }],
    incidents: [INC({ n: 1, part: "c_crews", state: "cause_found", title: "A crash on Crews and objectives", detail: "PROBE-DETAIL 6 reports from 3 climbers.", steps: [S("noticed", 50), S("assigned", 45, "Screens agent, on opus at high effort"), S("cause_found", 30, "A crew with no days was read as if it had some.")] })] }),
  waiting: () => ({ team: { paused: false, heartbeat_at: ago(1), summary: null, summary_at: null }, checks: okChecks().map((c) => (c.check_key === "table:climb_logs" ? { ...c, ok: false, detail: "HTTP 401: permission denied", since: ago(40) } : c)), errors: [],
    incidents: [INC({ n: 2, part: "t_logs", state: "waiting_owner", title: "Climb logs and ratings: the climb_logs table answers — failing", detail: "PROBE-DB-DETAIL", fix_url: "https://github.com/barbs2989/Climbing-App/pull/1", review_verdict: "agree", review_note: "PROBE-REVIEW-NOTE the policy is restored and nothing else changes.", owner_reason: "PROBE-OWNER-REASON It changes the live database. Approving merges it.",
      steps: [S("noticed", 50), S("assigned", 45), S("cause_found", 40), S("fix_written", 20), S("reviewed", 10)] })] }),
  untracked: () => ({ team: { paused: false, heartbeat_at: ago(1), summary: null, summary_at: null }, checks: okChecks().concat([{ part: "o_weather", check_key: "outside:Open-Meteo", label: "Open-Meteo answers", ok: false, detail: "no answer in 12 s", checked_at: ago(1), since: ago(3) }]), incidents: [], errors: [] }),
  settled: () => ({ team: { paused: false, heartbeat_at: ago(1), summary: null, summary_at: null }, checks: okChecks(), errors: [],
    incidents: [INC({ n: 3, part: "c_logs", state: "fixed", title: "A save is failing on Logs and ratings", detail: "PROBE-SETTLED", fix_url: "https://github.com/barbs2989/Climbing-App/pull/2", review_verdict: "agree", review_note: "Read and agreed.", resolved_at: ago(30),
      steps: [S("noticed", 300), S("assigned", 290), S("cause_found", 280), S("fix_written", 260), S("reviewed", 240), S("checks", 200), S("live", 180), S("fixed", 30)] })] }),
  paused: () => ({ ...STATES.healthy(), team: { paused: true, paused_at: ago(15), heartbeat_at: ago(2), summary: null, summary_at: null } }),
  never: () => ({ team: { paused: false, heartbeat_at: null, summary: null, summary_at: null }, checks: [], incidents: [], errors: [] }),
  stale: () => ({ ...STATES.healthy(), team: { paused: false, heartbeat_at: ago(190), summary: null, summary_at: null } }),
  fail: () => ({ ...STATES.healthy(), failChecks: true }),
};

let server = null, browser = null;
try {
  const port = await claimPort(5390);
  const base = `http://127.0.0.1:${port}/Climbing-App/`;
  server = spawn(NPX, [...NPX_PRE, "vite", "preview", "--outDir", process.env.DIST, "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env } });
  if (!(await waitForServer(base))) { console.error("the preview server never came up"); process.exit(1); }
  browser = await chromium.launch({ channel: "chrome", headless: !SHOW, args: ["--window-size=1500,1000"], timeout: 120000 });
  const page = await browser.newPage({ viewport: SHOW ? null : { width: 1440, height: 1000 } });
  page.setDefaultNavigationTimeout(120000); page.setDefaultTimeout(60000);
  const pageErrors = []; page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));
  await page.addInitScript(({ key, value }) => { try { window.localStorage.setItem(key, value); } catch { /* storage refused */ } }, { key: STORAGE_KEY, value: JSON.stringify(SESSION) });

  let cur = STATES.healthy();
  const rpcs = [];
  await page.route(/api\.github\.com/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.route(/\/(rest|auth|storage|functions|realtime)\/v1\//, async (route) => {
    const req = route.request(), m = req.method(); let url = req.url(); try { url = decodeURIComponent(url); } catch { /* keep the raw url */ }
    if (/\/auth\/v1\/user/.test(url)) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(SESSION.user) });
    if (!/\/rest\/v1\//.test(url)) return route.abort();
    const wantsOne = /vnd\.pgrst\.object/.test(req.headers().accept || "");
    const send = (rows, status = 200) => (wantsOne
      ? (rows.length === 1 ? route.fulfill({ status, contentType: "application/json", body: JSON.stringify(rows[0]) }) : route.fulfill({ status: 406, contentType: "application/json", body: JSON.stringify({ code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" }) }))
      : route.fulfill({ status, contentType: "application/json", headers: { "content-range": rows.length ? `0-${rows.length - 1}/${rows.length}` : "*/0" }, body: JSON.stringify(rows) }));
    const tbl = (url.match(/\/rest\/v1\/([a-z_]+)/) || [])[1] || "";
    const rpc = (url.match(/\/rest\/v1\/rpc\/([a-z_]+)/) || [])[1];
    if (rpc === "my_profile") return send([PROFILE]);
    if (rpc === "approve_system_incident" || rpc === "take_back_system_fix" || rpc === "set_system_team_paused") {
      const b = req.postDataJSON(); rpcs.push({ rpc, b });
      if (rpc === "approve_system_incident") { const i = cur.incidents.find((x) => x.id === b.p_id); if (i) { i.state = "approved"; i.steps.push(S("approved", 0)); } }
      if (rpc === "take_back_system_fix") { const i = cur.incidents.find((x) => x.id === b.p_id); if (i) i.take_back_at = ago(0); }
      if (rpc === "set_system_team_paused") { cur.team.paused = !!b.p_paused; cur.team.paused_at = b.p_paused ? ago(0) : null; }
      return route.fulfill({ status: 204, body: "" });
    }
    if (rpc) return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    if (tbl === "profiles" && m === "GET") return send(/id=eq\./.test(url) || /id=in\./.test(url) ? [PROFILE] : []);
    if (tbl === "system_team") return send(cur.team ? [cur.team] : []);
    if (tbl === "system_checks") return cur.failChecks ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ code: "XX000", message: "PROBE-READ-FAILURE" }) }) : send(cur.checks);
    if (tbl === "system_incidents") return send(cur.incidents);
    if (tbl === "app_errors") return send(cur.errors);
    return send([]);
  });

  const text = () => page.evaluate(() => document.querySelector("main") ? document.querySelector("main").innerText : document.body.innerText);
  const tap = (name) => page.evaluate((name) => { const b = [...document.querySelectorAll("button")].find((e) => (e.textContent || "").trim() === name || (e.getAttribute("aria-label") || "").startsWith(name + ",")); if (!b) return false; b.scrollIntoView({ block: "center" }); b.click(); return true; }, name);
  const partLook = (id) => page.evaluate((lab) => { const b = [...document.querySelectorAll("button[aria-pressed]")].find((e) => (e.getAttribute("aria-label") || "").startsWith(lab + ",")); return b ? b.getAttribute("aria-label") : null; }, label(id));
  const open = async (name) => {
    cur = STATES[name]();
    await page.goto("about:blank");   // the same address with the same #system is not a reload, and the page would keep the last state's data
    await page.goto(base + "review.html#system", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => /How it fits together/.test(document.body.innerText), null, { timeout: 90000 });
    await page.waitForFunction(() => !/Loading the app’s health/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {});
    await sleep(700);
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); }
    return text();
  };

  if (SHOW) {
    await open(typeof SHOW === "string" && STATES[SHOW] ? SHOW : "fixing");
    console.log("The System map is open on pretend data. Nothing in this window reaches the real database. Close the window to end it.");
    await new Promise((r) => { page.on("close", r); browser.on("disconnected", r); setTimeout(r, 3 * 60 * 60 * 1000); });
  } else {
    // healthy
    let t = await open("healthy");
    must(/System map/.test(t) && /How it fits together/.test(t), "the desk has a System map tab and it opens");
    must(new RegExp(MAP.counts.parts + " of " + MAP.counts.parts).test(t) && /Nothing is wrong/.test(t), "healthy: every part is working and the page says nothing is wrong");
    must(/PROBE-SUMMARY/.test(t), "the manager's daily summary is shown");
    const drawn = await page.evaluate(() => document.querySelectorAll("button[aria-pressed]").length);
    must(drawn === MAP.counts.parts, `every part is drawn (${drawn} of ${MAP.counts.parts})`);
    must(/working$/.test((await partLook("c_crews")) || ""), "a healthy part reads as working");
    // tracing a part
    await tap(label("c_crews")); await sleep(400); t = await text();
    must(/IT NEEDS/.test(t) && /NEEDED BY/.test(t) && /WHAT IS TESTED/.test(t) && /Show everything/.test(t), "tapping a part opens its panel: what it needs, what needs it, what is tested");
    must(t.includes(label("t_crews")) && /lib\/db-crews\.js/.test(t), "the panel names the tables part it needs and its own file");
    const faded = await page.evaluate(() => [...document.querySelectorAll("button[aria-pressed]")].filter((b) => getComputedStyle(b).opacity < 0.5).length);
    must(faded > 5 && faded < MAP.counts.parts - 3, `parts outside the traced chain are faded (${faded})`);
    await tap("Show everything"); await sleep(300);
    // pause
    await tap("Pause the team"); await sleep(1500); t = await text();
    must(rpcs.some((r) => r.rpc === "set_system_team_paused" && r.b.p_paused === true) && /Paused/.test(t) && /Resume the team/.test(t), "Pause calls the owner's function and the page then says Paused, with Resume");

    // a problem the team is fixing
    t = await open("fixing");
    must(/The team is fixing this/.test(t) && /A crash on Crews and objectives/.test(t) && /PROBE-DETAIL/.test(t), "fixing: the problem is shown with its detail");
    must(/being fixed$/.test((await partLook("c_crews")) || ""), "the part the problem started on is marked as being fixed");
    must(/affected$/.test((await partLook("s_crews")) || ""), "a screen that needs it is marked affected, not broken");
    must(/working$/.test((await partLook("t_crews")) || ""), "the table beneath it is NOT marked: the fault is not passed downwards");
    must(/Noticed/.test(t) && /Cause found/.test(t) && /Fix written/.test(t) && /Reviewed/.test(t) && /Confirmed fixed/.test(t) && !/Your approval/.test(t), "the steps are drawn, without an approval step when none is needed");
    must(/Screens affected: /.test(t) && t.includes(label("s_crews")), "the card lists the screens affected");
    must(!/PROBE-DEVICE-TEXT/.test(t), "the device's own words are not printed on the page");
    must(new RegExp((MAP.counts.parts - 1) + " of " + MAP.counts.parts).test(t) === false && /PROBLEMS NOW\s*1/.test(t), "one problem is counted");
    await tap(label("c_crews")); await sleep(400); t = await text();
    must(/0 crashes, 1 failed read, 0 failed saves/.test(t), "a failed read is counted on the code that owns that read");
    await tap(label("s_crews")); await sleep(400); t = await text();
    must(/1 crash, 0 failed reads, 0 failed saves/.test(t), "a crash is counted on the screen it happened on");
    must(/Affected\. It needs /.test(t) && /Nothing is wrong with this part itself/.test(t), "an affected part says what it is waiting on, and that it is not itself broken");

    // waiting for the owner
    t = await open("waiting");
    must(/Waiting for you/.test(t) && /PROBE-OWNER-REASON/.test(t) && /Approve and apply/.test(t) && /Read the fix/.test(t), "waiting: the reason, Approve and Read the fix are shown");
    must(/Reviewer agreed/.test(t) && /PROBE-REVIEW-NOTE/.test(t), "the Reviewer's verdict and note are beside it");
    must(/Your approval/.test(t), "the steps show the approval that is waited for");
    must(/needs you$/.test((await partLook("t_logs")) || ""), "the part is marked as needing the owner");
    await tap("Approve and apply"); await sleep(1500); t = await text();
    must(rpcs.some((r) => r.rpc === "approve_system_incident" && r.b.p_id === "dddddddd-0000-4000-8000-000000000002"), "Approve calls the owner's function with that problem's id");
    must(!/Approve and apply/.test(t) && /You approved/.test(t), "after approving, the button is gone and the step reads You approved");

    // a failing test with no problem yet
    t = await open("untracked");
    must(/A test is failing and no problem is open for it yet/.test(t) && t.includes(label("o_weather")) && !/Nothing is wrong/.test(t), "a failing test with no problem open is named, and the page does not say nothing is wrong");

    // settled today, take back
    t = await open("settled");
    must(/Settled in the last day \(1\)/.test(t) && /Nothing is wrong/.test(t), "a fix settled today is listed under Settled, and the app reads as well");
    await page.evaluate(() => { const d = document.querySelector("details"); if (d) d.open = true; }); await sleep(300);
    must(await tap("Take back"), "a settled fix has Take back");
    await sleep(1500); t = await text();
    must(rpcs.some((r) => r.rpc === "take_back_system_fix") && /Take-back asked/.test(t), "Take back calls the owner's function and the card says it was asked");

    // paused, never ran, stale, failed read
    t = await open("paused");
    must(/Paused/.test(t) && /no agent is started/.test(t), "paused: the page says the team is paused and what that means");
    t = await open("never");
    must(/has not run yet/.test(t) && /not a report that all is well/.test(t) && !/Nothing is wrong/.test(t) && /not tested yet/.test(t), "never ran: the page says nothing is tested, and never that nothing is wrong");
    must(/not tested$/.test((await partLook("c_crews")) || ""), "never ran: parts are drawn untested, not green");
    t = await open("stale");
    must(/last ran .* h ago/.test(t) && /may be out of date/.test(t), "a manager that went quiet 3 hours ago is called out");
    t = await open("fail");
    must(/Could not load the app’s health/.test(t) && /PROBE-READ-FAILURE/.test(t) && !/Nothing is wrong/.test(t) && !/of \d+\s/.test(t.split("How it fits together")[0]), "a failed read says so and shows no figures: it never reads as a healthy app");
    must(/How it fits together/.test(t) && /not tested$/.test((await partLook("c_crews")) || ""), "the chart is still drawn after a failed read, untested");

    const emoji = await page.evaluate(() => /\p{Extended_Pictographic}/u.test(document.body.innerText));
    must(!emoji, "no emoji on the page");
    must(pageErrors.length === 0, "no page errors" + (pageErrors.length ? ": " + pageErrors.slice(0, 3).join(" | ") : ""));
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
if (!SHOW) console.log((bad ? `\n${bad} of ${asserted} FAILED.` : `\nSystem map: all ${asserted} checks pass.`) + (BOX.caveat ? "\n" + BOX.caveat : ""));
process.exit(bad ? 1 : 0);
