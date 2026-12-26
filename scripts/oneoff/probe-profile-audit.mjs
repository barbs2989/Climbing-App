// The profile audit of 2026-12-25: your own Profile tab, another climber's profile, and Edit profile, signed in as a
// made-up climber. Another climber's profile is opened three times: normally, while their row is still loading, and after
// the read of it failed. Every Supabase call is answered here, so it never touches the database.
// Settings and the notch were added in the second pass: Privacy & safety read, failed and as a guest, the risk default, the
// signed-out view of another climber, and every page's bar under a 47px notch.
//   node scripts/oneoff/probe-profile-audit.mjs [own|edit|ok|slow|fail|privacy|privacyfail|risk|export|guest|notch]...
//   (all when none named; reuses a server already on 5411, so the parts can run side by side against one server)
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { openFromMenu } from "../lib/menu-screens.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-profile-audit.mjs");
const port = 5411, base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const only = process.argv.slice(2).filter(a => !a.startsWith("--")), run = p => !only.length || only.includes(p);
const DIR = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/shots"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const up = await fetch(base).then(r => r.ok).catch(() => false);
const server = up ? { kill() {} } : spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const UID = "00000000-0000-4000-8000-0000000000aa", PAL = "00000000-0000-4000-8000-0000000000bb", b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const mine = { id: UID, name: "Probe Climber", username: "probeclimber", show_name: true, bio: "Weekend trad.", location: "Seattle, WA", availability: ["weekends"], avail_week: ["sat_am", "sat_pm", "sun_am", "sun_pm"], disciplines: ["sport", "trad", "alpine", "mountaineering", "ice", "bouldering"], sport_grade: "5.11a", trad_grade: "5.10a", boulder_grade: "V4", climb_grades: { trad: { role: "lead", follow: "5.10d" }, alpine: { grade: "5.8", role: "lead" } }, level: "Intermediate", climbing_since: 2015, hiking_speed_ft_hr: 1200, skills: ["Rope soloing"], certifications: ["WFR"], cert_expiry: { WFR: "2024-05-01" }, belay_devices: { atc: "Expert" }, resume_public: true, terms_accepted_version: "2026-12-23", terms_accepted_at: "2026-12-23T00:00:00Z", photos: [], created_at: "2026-01-01T00:00:00Z" };
const pal = { ...mine, id: PAL, name: "Sam Rivers", username: "samrivers", bio: "Looking for a rope for the Cascades.", location: "Bellingham, WA", skills: ["Crevasse rescue"], certifications: ["AIARE 1"], cert_expiry: null, photos_public: true };
const route = (id, name, grade, discipline) => ({ id, name, grade, discipline, style: discipline, area_id: "a1", areas: { id: "a1", name: "Index Town Walls", path: "usa/washington/index", area_type: "crag" } });
const ROUTES = [route("r1", "Godzilla", "5.9", "trad"), route("r2", "Princely Ambitions", "5.9", "trad"), route("r3", "Toxic Shock", "5.9", "trad")];
const lg = (id, u, r, tick, d) => ({ id, user_id: u, route_id: r, discipline: "trad", date_climbed: d, created_at: d + "T12:00:00Z", trip_report_visibility: "public", tick_type: tick, stars: 4, cond_tags: [], photos: [], partners: [] });
const REPORT = "00000000-0000-4000-8000-0000000000d1";
const logs = u => [lg("l1" + u, u, "r1", "Lead", "2026-09-12"), lg("l2" + u, u, "r2", "Onsight", "2026-08-02"), lg("l3" + u, u, "r3", "Follow", "2026-07-02")];
let palMode = "ok", ownFails = false, exportFails = false, browser, page;
try {
  for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 1000)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" })).newPage();
  page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 200)); });
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) log("console", m.text().slice(0, 300)); });
  await page.addInitScript(({ key, value }) => { if (sessionStorage.getItem("cm_guest") !== "1") localStorage.setItem(key, value); }, { key: STORAGE_KEY, value: JSON.stringify(session) });
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(body) }).catch(() => {});
  await page.route(/supabase\.co\//, async r => {
    const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
    if (m === "OPTIONS") return json(r, {});
    if (/\/auth\/v1\/user/.test(u)) return json(r, user);
    if (/rpc\/my_profile/.test(u) && ownFails) return json(r, { message: "timeout", code: "57014" }, 500);
    if (/rpc\/my_profile/.test(u)) return json(r, one ? mine : [mine]);
    if (exportFails && /\/rest\/v1\/kudos/.test(u)) return json(r, { message: "timeout", code: "57014" }, 500);
    if (/rpc\/objectives_of_user/.test(u)) return json(r, [{ route_id: "r3" }]);
    if (/\/rest\/v1\/profiles\?/.test(u)) {
      if (m === "PATCH") { Object.assign(mine, q.postDataJSON()); return json(r, one ? mine : [mine]); }
      if (one && u.includes("eq." + PAL)) { if (palMode === "fail") return json(r, { message: "timeout", code: "57014" }, 500); if (palMode === "slow") await new Promise(z => setTimeout(z, 12000)); return json(r, Object.fromEntries(Object.entries(pal).filter(([k]) => u.includes(k)))); }
      const rows = [mine, pal].filter(p => u.includes(p.id)); return json(r, one ? rows[0] || null : rows);
    }
    if (/\/rest\/v1\/connections/.test(u)) return json(r, [{ id: "c1", requester: UID, addressee: PAL, status: "accepted", created_at: "2026-02-01T00:00:00Z", responded_at: "2026-02-02T00:00:00Z" }]);
    if (/\/rest\/v1\/climb_logs/.test(u) && u.includes("eq." + REPORT)) { const row = { ...lg(REPORT, PAL, "r1", "Lead", "2026-09-12"), notes: "Dry and quick.", profiles: { id: PAL, name: "Sam Rivers", username: "samrivers", show_name: true, avatar: "" } }; return json(r, one ? row : [row]); }
    if (/\/rest\/v1\/climb_logs/.test(u) && m === "GET") return json(r, one ? null : u.includes(PAL) ? logs(PAL) : u.includes(UID) ? logs(UID) : []);
    if (/\/rest\/v1\/objectives/.test(u)) return json(r, [{ route_id: "r3", created_at: "2026-02-01T00:00:00Z" }]);
    if (/\/rest\/v1\/user_lists/.test(u)) return json(r, [{ id: "00000000-0000-4000-8000-0000000000c1", user_id: u.includes(PAL) ? PAL : UID, name: "Index warm-ups", description: "", route_ids: ["r1", "r2"], shared: true, created_at: "2026-02-01T00:00:00Z" }]);
    if (/\/rest\/v1\/routes\?/.test(u)) return json(r, one ? ROUTES.find(x => u.includes(x.id)) || null : ROUTES.filter(x => u.includes(x.id)));
    return json(r, one ? null : []);
  });
  const text = sel => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : null; }, sel);
  const shot = n => page.screenshot({ path: `${DIR}/${n}.png` });
  const long = async (n, sel) => { const h = await page.evaluate(s => { const e = document.querySelector(s); return e ? e.scrollHeight : 844; }, sel); await page.setViewportSize({ width: 390, height: Math.min(h + 260, 6000) }); await page.waitForTimeout(500); await shot(n); await page.setViewportSize({ width: 390, height: 844 }); };
  const OWN = "[data-own-profile]", DLG = '[role="dialog"][aria-label="Climber profile"]';
  const tabTo = async (sel, name) => { await page.locator(sel).getByRole("button", { name, exact: true }).first().click(); await page.waitForTimeout(900); };

  const open = async () => { await page.goto(base, { waitUntil: "load", timeout: 120000 }); await page.waitForSelector('[aria-label="Primary"]', { timeout: 90000 }); await page.waitForTimeout(2500); };
  const openOwn = async () => { await open(); await openFromMenu(page, "Profile"); await page.waitForSelector(OWN, { timeout: 60000 }); await page.waitForTimeout(2000); };
  if (run("own")) {
    await openOwn(); await long("own-overview", OWN); const o = await text(OWN); log("--- own overview\n" + o);
    want(/in the last 52 weeks/.test(o), "your own profile draws the climbing-days grid");
    for (const t of ["Skills", "Vouches", "Objectives"]) { await tabTo(OWN, t); await shot("own-" + t); log("--- own " + t + "\n" + (await text(OWN)).slice(-500)); }
    want(/Index warm-ups/.test(await text(OWN)), "your own Objectives tab lists your public list, as others see it");
    await tabTo(OWN, "Overview"); await page.getByRole("button", { name: /climbing résumé/ }).first().click(); await page.waitForTimeout(2000); await shot("resume");
    const r = await text('[role="dialog"][aria-label="Climbing resume"]'); log("--- résumé\n" + r); want(/Ice\s/.test(r) && /Bouldering/.test(r), "the résumé names every discipline"); want(!/solo/i.test(r), "a climb with no partner tagged is not called solo");
  }
  if (run("edit")) {
    await openOwn(); const ed = '[role="dialog"][aria-label="Edit profile"]', gone = async () => (await page.locator(ed).count()) === 0, asks = async () => (await page.getByRole("alertdialog").count()) > 0;
    const openEd = async () => { await page.getByRole("button", { name: "Edit profile", exact: true }).first().click(); await page.locator(ed + " textarea").first().waitFor({ timeout: 60000 }); await page.waitForTimeout(700); };
    const cancel = () => page.locator(ed).getByRole("button", { name: "Cancel", exact: true }).click();
    await openEd(); await shot("edit"); await cancel(); await page.waitForTimeout(500); want(await gone() && !(await asks()), "Cancel with nothing changed just closes");
    await openEd(); await page.locator(ed + " textarea").first().fill("A long new bio"); await cancel(); await page.waitForTimeout(500); await shot("edit-cancel"); want(await asks(), "Cancel with unsaved changes asks first");
    await page.getByRole("button", { name: "Keep editing" }).click(); await page.waitForTimeout(400); want((await page.locator(ed + " textarea").first().inputValue()) === "A long new bio", "Keep editing keeps what was typed");
    await page.goBack().catch(() => {}); await page.waitForTimeout(800); want(await asks(), "the phone's Back button asks too");
    await page.getByRole("button", { name: "Discard", exact: true }).click(); await page.waitForTimeout(600); want(await gone(), "Discard closes the editor");
    await openEd(); await page.goBack().catch(() => {}); await page.waitForTimeout(800); want(await gone(), "Back closes an untouched editor");
    await openEd(); await page.keyboard.press("Escape"); await page.waitForTimeout(600); want(await gone(), "Escape closes an untouched editor");
    // LAST PRACTICED (2026-12-25): a Month and a Year picker per ticked skill, never a blank month field.
    await openEd(); want((await page.locator(ed + ' input[type="month"]').count()) === 0, "no bare month field is left on the page");
    await page.locator(ed).getByRole("button", { name: "Crevasse rescue", exact: true }).click(); await page.waitForTimeout(300);
    const mo = page.locator(ed + ' select[aria-label^="Month last practiced"]').first(), yr = page.locator(ed + ' select[aria-label^="Year last practiced"]').first();
    if (await mo.count()) {
      await mo.scrollIntoViewIfNeeded(); await mo.selectOption("01"); await page.waitForTimeout(300); want(/Pick both a month and a year/.test(await text(ed)), "a month with no year says it will not be saved");
      await yr.selectOption(String(new Date().getFullYear() - 2)); await page.waitForTimeout(300); const t = await text(ed); want(/Practiced \d+ months ago, due a refresher|Practiced 2 years ago, due a refresher/.test(t) && !/Pick both a month/.test(t), "a whole pick reads back as how long ago, and due a refresher after a year");
      await shot("edit-practiced"); await cancel(); await page.waitForTimeout(500); want(await asks(), "a picked month counts as an unsaved change"); await page.getByRole("button", { name: "Discard", exact: true }).click(); await page.waitForTimeout(600);
    } else { log("note  the probe climber has no listed skill, so the pickers were not walked"); await cancel(); await page.waitForTimeout(500); }
  }
  for (const mode of ["ok", "slow", "fail"]) if (run(mode)) {
    palMode = mode; await open();
    await page.evaluate(() => { const b = document.querySelector('[role="banner"] button[aria-label^="Menu"]'); if (b) b.click(); }); await page.waitForTimeout(800);
    await page.getByRole("button", { name: /^Friends/ }).first().click(); await page.waitForTimeout(1500);
    await page.getByText("Sam Rivers").first().click(); await page.waitForSelector(DLG, { timeout: 60000 }); await page.waitForTimeout(mode === "fail" ? 14000 : 2500);
    if (mode === "ok") await long("pal-overview", DLG + " > div"); else await shot("pal-" + mode);
    const o = await text(DLG); log("--- pal " + mode + "\n" + o);
    await tabTo(DLG, "Skills"); const s = await text(DLG); log("--- pal " + mode + " skills\n" + (s || "").slice(-300));
    if (mode !== "ok") want(!/Not shared yet|Location not set|recorded a trail pace|keeps their résumé private/.test(o) && !/None listed/.test(s), "their profile " + (mode === "slow" ? "still loading" : "failed to load") + ": nothing is called unset");
    else want(/Bellingham/.test(o) && /Crevasse rescue/i.test(s) && /AIARE 1/.test(s), "their profile, once read, shows what they entered");
  }
  const PRIV = '[role="dialog"][aria-label="Privacy & safety"]', DATA = '[role="dialog"][aria-label="Your data & account"]';
  const settings = async name => { await page.evaluate(() => document.querySelector('[role="banner"] button[aria-label^="Menu"]').click()); await page.waitForTimeout(600); await page.locator('[role="dialog"][aria-label="Menu"]').getByRole("button", { name: /^Settings/ }).first().click(); await page.waitForTimeout(500); if (name) { await page.locator('[role="dialog"][aria-label="Settings"]').getByRole("button", { name }).click(); await page.waitForSelector(`[role="dialog"][aria-label="${name}"]`, { timeout: 30000 }); await page.waitForTimeout(600); } };
  const asGuest = async () => { await page.evaluate(k => { localStorage.removeItem(k); sessionStorage.setItem("cm_guest", "1"); }, STORAGE_KEY); await open(); };
  const isOn = async label => page.locator(PRIV).getByRole("switch", { name: label }).getAttribute("aria-checked", { timeout: 3000 }).catch(() => null);
  if (run("privacy")) {
    Object.assign(mine, { show_on_ranks: false, mutuals_visible: false, trip_reports_default: "private", requests_from: "nobody" });
    await open(); await settings("Privacy & safety"); await long("privacy", PRIV + " > div");
    want((await isOn("Show me on leaderboards")) === "false" && (await isOn("Show mutual friends")) === "false", "Privacy shows what the account has saved");
    want((await page.locator(PRIV).getByRole("radio", { name: "Just me" }).getAttribute("aria-checked")) === "true", "Privacy shows who can read your trip reports, as saved");
    await page.locator(PRIV).getByRole("switch", { name: "Show me on leaderboards" }).click(); await page.waitForTimeout(500); want(mine.show_on_ranks === true, "a switch writes the account");
    const inv = page.locator(PRIV).getByRole("radiogroup", { name: "Who can invite you to a crew" }); want((await inv.getByRole("radio", { name: "Everyone" }).getAttribute("aria-checked")) === "true", "crew invites start at Everyone"); await inv.getByRole("radio", { name: "My friends" }).click(); await page.waitForTimeout(500); want(mine.crew_invites_from === "friends" && (await inv.getByRole("radio", { name: "My friends" }).getAttribute("aria-checked")) === "true", "who can invite you to a crew writes the account");
    await page.goBack().catch(() => {}); await page.waitForTimeout(600); want((await page.locator(PRIV).count()) === 0 && (await page.locator('[role="dialog"][aria-label="Settings"]').count()) === 1, "Back leaves Privacy for Settings");
  }
  if (run("privacyfail")) {
    Object.assign(mine, { show_on_ranks: false }); ownFails = true; await open(); await settings("Privacy & safety"); await page.waitForTimeout(6000); await shot("privacy-fail"); log("--- privacy, profile read failed\n" + (await text(PRIV)));
    want((await isOn("Show me on leaderboards")) === null, "a failed profile read draws no leaderboard switch (it would claim the default)");
    ownFails = false; await page.locator(PRIV).getByRole("button", { name: "Try again" }).click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(3000); want((await isOn("Show me on leaderboards")) === "false", "Try again brings the saved settings");
  }
  if (run("risk")) {
    await open(); await settings("Your data & account"); await long("data", DATA + " > div"); await page.locator(DATA).getByRole("button", { name: /Conservative/ }).click(); await page.waitForTimeout(400);
    await open(); await settings("Your data & account"); want(await page.locator(DATA).getByRole("button", { name: /Conservative/ }).evaluate(b => b.getAttribute("aria-current") === "true" || b.getAttribute("aria-pressed") === "true"), "the risk tolerance picked in Settings is still picked after a reload");
  }
  if (run("export")) {
    // Export my data (privacy audit, 2026-12-25): one file from every table, and nothing at all when a read fails.
    const REQ = '[role="dialog"][aria-label="Data request"]'; const openReq = async () => { await open(); await settings("Your data & account"); await page.locator(DATA).getByRole("button", { name: "Export my data" }).click(); await page.waitForSelector(REQ, { timeout: 20000 }); };
    await openReq(); await shot("export");
    want(await page.locator(REQ).getByRole("button", { name: "Send request" }).isDisabled(), "asking for something missing needs a word about what");
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.locator(REQ).getByRole("button", { name: "Download my data" }).click()]);
    const file = JSON.parse(readFileSync(await dl.path(), "utf8")); log("--- export", dl.suggestedFilename(), Object.keys(file).join(" "));
    want(file.account.id === UID && file.profile.username === "probeclimber" && file.climb_logs.length === 3 && file.objectives.length === 1, "the file holds the account, the profile, the climbs and the objectives");
    exportFails = true; await openReq(); let got = false; page.once("download", () => { got = true; }); await page.locator(REQ).getByRole("button", { name: "Download my data" }).click(); await page.waitForTimeout(6000); await shot("export-fail");
    want(!got && /nothing was downloaded/.test(await text(REQ)), "one failed read downloads nothing, and says so"); exportFails = false;
  }
  if (run("guest")) {
    await open(); await asGuest(); await settings("Privacy & safety"); await shot("guest-privacy"); const g = await text(PRIV); log("--- guest privacy\n" + g); want(/Sign in/.test(g) && (await isOn("Show me on leaderboards")) === null, "a guest is not handed switches that save nothing");
    await open(); await settings("Your data & account"); await long("guest-data", DATA + " > div"); want(!/demo/i.test(await text(DATA)), "a guest's Settings does not call the app a demo");
    await open(); await page.goto(base + "?report=" + REPORT, { waitUntil: "load" }); await page.waitForTimeout(5000); await shot("guest-report");
    await page.getByText(/Sam Rivers/).first().click({ timeout: 8000 }); await page.waitForSelector(DLG, { timeout: 20000 }); await page.waitForTimeout(2000);
    await long("guest-pal", DLG + " > div"); log("--- guest pal\n" + (await text(DLG))); await tabTo(DLG, "Skills"); const gs = await text(DLG); log("--- guest pal skills\n" + gs);
    want(/Sign in to see this/.test(gs) && !/None listed|Not shared yet/.test(gs), "signed out, their private fields read Sign in to see this");
    await tabTo(DLG, "Objectives"); await shot("guest-objectives"); want(/Sign in to see the climbs/.test(await text(DLG)), "signed out, their objectives ask for a sign-in");
    for (const b of ["+ Friend", "Message", "Invite to crew", "Vouch"]) {
      await page.goto(base + "?report=" + REPORT, { waitUntil: "load" }); await page.getByText(/Sam Rivers/).first().click({ timeout: 30000 }); await page.waitForSelector(DLG, { timeout: 20000 }); await page.waitForTimeout(1200);
      await page.locator(DLG).getByRole("button", { name: b }).first().click(); await page.waitForTimeout(1500); const said = await page.evaluate(() => document.body.innerText); await shot("guest-tap-" + b.replace(/\W/g, ""));
      want(/sign in to|log in to|welcome back|create account|sign up/i.test(said.replace(/Sign in to see (this|home area)/g, "")), "a guest who taps " + b + " is asked to sign in");
    }
  }
  if (run("notch")) {
    const cdp = await page.context().newCDPSession(page); await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 47, bottom: 34 } });
    const clear = async (sel, what) => { const t = await page.evaluate(s => { const e = document.querySelector(s); return e ? Math.min(...[...e.querySelectorAll("button")].map(b => b.getBoundingClientRect()).filter(b => b.width).map(b => b.top)) : null; }, sel); want(t !== null && t >= 47, what + " clears a 47px notch (first button at " + t + ")"); };
    await openOwn(); await page.getByRole("button", { name: "Edit profile", exact: true }).first().click(); await page.waitForTimeout(1500); await clear('[role="dialog"][aria-label="Edit profile"]', "Edit profile"); await shot("notch-edit");
    for (const [n, sel] of [["Privacy & safety", PRIV], ["Notifications", '[role="dialog"][aria-label="Notifications"]'], ["Your data & account", DATA], ["Legal & help", '[role="dialog"][aria-label="Legal & help"]']]) { await open(); await settings(n); await clear(sel, n); }
    await open(); await settings(null); await clear('[role="dialog"][aria-label="Settings"]', "Settings"); await shot("notch-settings");
  }
} catch (e) { bad++; log("ERROR", e.message); if (page) await page.screenshot({ path: DIR + "/error.png" }).catch(() => {}); }
finally { if (browser) await browser.close().catch(() => {}); server.kill(); }
process.exit(bad ? 1 : 0);
