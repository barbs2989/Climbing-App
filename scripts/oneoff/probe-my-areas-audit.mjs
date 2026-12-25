// The audit of 2026-12-25 of saved areas, saved peaks and Listed areas ("my areas"): a slow or failed read is never
// called empty, one removal keeps every other name, List me is honest for a hidden climber and asks before it throws
// details away, and the peak box asks the database for peaks. Every Supabase call is answered here: no database.
//   node scripts/oneoff/probe-my-areas-audit.mjs [saved|listed|hidden]   (all when none named; reuses a server on 5423)
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { tapMenuItem } from "../lib/menu-screens.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-my-areas-audit.mjs");
const port = 5423, base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const only = process.argv.slice(2), run = p => !only.length || only.includes(p);
const DIR = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/shots"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const up = await fetch(base).then(r => r.ok).catch(() => false);
const server = up ? { kill() {} } : spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const UID = "00000000-0000-4000-8000-0000000000aa", b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const mine = { id: UID, name: "Probe Climber", username: "probeclimber", show_name: true, bio: "Weekend trad.", location: "Seattle, WA", availability: ["weekends"], avail_week: ["sat_am", "sat_pm", "sun_am", "sun_pm"], disciplines: ["sport", "trad", "alpine", "mountaineering", "ice", "bouldering"], sport_grade: "5.11a", trad_grade: "5.10a", boulder_grade: "V4", climb_grades: { trad: { role: "lead", follow: "5.10d" }, alpine: { grade: "5.8", role: "lead" } }, level: "Intermediate", climbing_since: 2015, hiking_speed_ft_hr: 1200, skills: ["Rope soloing"], certifications: ["WFR"], cert_expiry: { WFR: "2024-05-01" }, belay_devices: { atc: "Expert" }, resume_public: true, terms_accepted_version: "2026-12-23", terms_accepted_at: "2026-12-23T00:00:00Z", photos: [], created_at: "2026-01-01T00:00:00Z" };
const A = { wall: ["Main Wall", "wall", "usa.washington.index.wall"], index: ["Index", "crag", "usa.washington.index"], smith: ["Smith Rock", "crag", "usa.oregon.smith"], hood: ["Mount Hood", "peak", "usa.oregon.hood"], washington: ["Washington", "state", "usa.washington"], oregon: ["Oregon", "state", "usa.oregon"], usa: ["United States", "country", "usa"] };
const area = id => ({ id, name: A[id][0], area_type: A[id][1], path: A[id][2], route_count: 9, name_search: A[id][0].toLowerCase(), parent_id: A[id][2].split(".").at(-2) || null, parent: A[id][2].includes(".") ? { name: (A[A[id][2].split(".").at(-2)] || [""])[0] } : null });
const pa = (id, x = {}) => ({ id: "p" + id, area_id: id, disciplines: [], free_from: null, free_to: null, note: null, created_at: "2026-02-01T00:00:00Z", areas: { name: A[id][0], area_type: A[id][1], path: A[id][2] }, ...x });
const R1 = { id: "r1", name: "Cooper Spur", grade: "Class 4", discipline: "alpine", style: "alpine", area_id: "hood", areas: { id: "hood", name: "Mount Hood", path: "usa.oregon.hood", area_type: "peak" } };
let saved, listings, wrote, mode = "ok", hold = "", hidden = false, peakAsk = [], browser, page;
const reset = () => { saved = ["index", "smith", "hood"]; listings = [pa("wall"), pa("index", { disciplines: ["trad"], note: "Weekends, have a rack" }), pa("smith")]; wrote = []; mode = "ok"; hold = ""; };
reset();
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 1000)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" })).newPage();
  page.setDefaultTimeout(20000);
  page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 200)); });
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: JSON.stringify(session) });
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(body) }).catch(() => {});
  await page.route(/supabase\.co\//, async r => {
    const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
    if (m === "OPTIONS") return json(r, {});
    if (/\/auth\/v1\/user/.test(u)) return json(r, user);
    const me = { ...mine, discoverable: !hidden };
    if (/rpc\/my_profile/.test(u) || /\/rest\/v1\/profiles\?/.test(u)) return json(r, one ? me : [me]);
    // `hold` names the read that is slow or failing
    if (m === "GET" && hold && new RegExp(hold).test(u)) { while (mode === "slow") await new Promise(z => setTimeout(z, 200)); if (mode === "fail") return json(r, { message: "timeout", code: "57014" }, 500); }
    if (/\/rest\/v1\/saved_areas/.test(u)) { if (m === "DELETE") { saved = saved.filter(s => !u.includes("area_id=eq." + s)); return json(r, null); } return json(r, saved.map(s => ({ area_id: s, created_at: "2026-02-01T00:00:00Z" }))); }
    if (/\/rest\/v1\/partner_areas/.test(u)) { if (m === "DELETE") { wrote.push(u); listings = listings.filter(l => !u.includes("area_id=eq." + l.area_id)); return json(r, null); } if (m === "POST") { wrote.push(q.postDataJSON()); return json(r, [pa(q.postDataJSON().area_id)]); } return json(r, listings); }
    if (/\/rest\/v1\/route_partner_listings/.test(u)) return json(r, [{ route_id: "r1", free_from: null, free_to: null, note: "June", created_at: "2026-02-01T00:00:00Z", routes: { name: "Cooper Spur", grade: "Class 4" } }]);
    if (/\/rest\/v1\/areas\?/.test(u) && !one) {
      if (/name_search/.test(u)) { if (/hood/.test(u)) peakAsk.push(u); return json(r, /hood/.test(u) ? [area("hood")] : []); }
      const ids = (u.match(/[?&]id=in\.\(([^)]*)\)/) || [])[1]; if (ids != null) return json(r, ids.replace(/"/g, "").split(",").filter(i => A[i]).map(area));
      return json(r, []);
    }
    if (/\/rest\/v1\/routes\?/.test(u)) return json(r, one ? (u.includes("r1") ? R1 : null) : u.includes("r1") ? [R1] : []);
    return json(r, one ? null : []);
  });
  const body = () => page.evaluate(() => document.body.innerText), wait = ms => page.waitForTimeout(ms);
  const has = async (re, what, ms = 12000) => { let t = ""; for (let i = 0; i < ms / 250; i++) { t = await body(); if (re.test(t)) break; await wait(250); } want(re.test(t), what); return t; };
  const shot = n => page.screenshot({ path: `${DIR}/${n}.png` });
  const btn = (name, exact = true) => page.getByRole("button", { name, exact }).first();
  const load = async () => { await page.goto(base, { waitUntil: "load", timeout: 180000 }); await page.waitForSelector('[aria-label="Primary"]', { timeout: 120000 }); };
  const openSaved = async () => { await load(); await page.locator('[aria-label="Primary"]').getByRole("button", { name: /Logbook/ }).click(); await btn("Saved").click(); };
  const openListed = async () => { await load(); await wait(1500); await tapMenuItem(page, "Listed areas"); };
  if (run("saved")) {
    hold = "areas\\?select=id,name,area_type,lat"; mode = "slow"; await openSaved(); let t = await has(/Loading your saved places/, "cards slow: Saved areas says it is loading"); want(!/\nSaved area\n/.test(t), "cards slow: no nameless rows");
    mode = "fail"; t = await has(/Couldn’t load your saved places/, "cards failed: Saved areas says so", 20000); await shot("saved-fail");
    mode = "ok"; await btn("Try again").click(); await has(/Smith Rock/, "Try again brings the places back"); await has(/in Oregon/, "each place names its state"); await shot("saved-ok");
    want(!/Mount Hood/.test(await body()), "a peak is not under areas");
    // one removal: the changed list's read is held, the other names must stay
    mode = "slow"; await page.getByRole("button", { name: "Remove Index from Saved" }).evaluate(e => e.click()); await wait(500); t = await body(); want(/Smith Rock/.test(t), "removing one place keeps the other names while the list is read");
    want(/still listed there for partners/.test(t), "unsaving a listed place says the listing stands"); await shot("saved-removed"); mode = "ok";
    await btn("Peaks").click(); await has(/Mount Hood/, "the peak is under Peaks");
    await btn("+ Add a peak").click(); await page.getByLabel("Search for a peak to save").fill("hood"); await wait(2500); want(peakAsk.length && peakAsk.every(u => /area_type=eq\.peak/.test(u)), "the peak box asks for peaks only"); await shot("saved-peak-add");
    // the switch
    reset(); await openSaved(); await has(/Smith Rock/, "saved again"); const sw = n => page.getByRole("switch", { name: "List me in partner search at " + n });
    await sw("Index").click(); await wait(500); want(await page.getByRole("alertdialog").count() === 1 && !wrote.length, "switching off a listing with a note asks first"); await shot("unlist-ask");
    await btn("Keep it").click(); await wait(300); want(!wrote.length && await sw("Index").getAttribute("aria-checked") === "true", "Keep it keeps it");
    await sw("Smith Rock").click(); await wait(800); want(wrote.length === 1 && !(await page.getByRole("alertdialog").count()), "a bare listing switches off in one tap");
  }
  if (run("listed")) {
    reset(); hold = "/partner_areas"; mode = "slow"; await openListed(); let t = await has(/Loading your listed areas/, "slow: Listed areas says it is loading"); want(!/not listed anywhere/.test(t), "slow: not called empty");
    mode = "fail"; t = await has(/Couldn’t load your listed areas/, "failed: Listed areas says so", 20000); want(!/not listed anywhere/.test(t), "failed: not called empty"); await shot("listed-fail");
    mode = "ok"; await btn("Try again").click(); await has(/Listed at 3 areas/i, "Try again brings them back"); await has(/Wall · in Index, Washington/, "a wall says where it is"); await shot("listed-ok");
    await btn("Edit Index").click(); await wait(300); want(await page.getByLabel("Note for partners").inputValue() === "Weekends, have a rack", "the form holds the stored note"); await shot("listed-edit"); await btn("Back").click();
    await page.getByRole("button", { name: /Cooper Spur/ }).first().click(); await wait(2500); want(!/Climbs you’re listed on/i.test(await body()), "a listed climb opens"); await shot("listed-climb"); want(/Cooper Spur/i.test(await body()), "on its own page");
  }
  if (run("hidden")) {
    reset(); hidden = true; await openSaved(); await has(/hidden from partner search, so nobody sees it/, "hidden: Saved says a listing is not shown"); await shot("hidden"); hidden = false;
  }
} catch (e) { bad++; log("ERROR", e.message); if (page) await page.screenshot({ path: DIR + "/error.png" }).catch(() => {}); }
finally { if (browser) await browser.close().catch(() => {}); server.kill(); }
process.exit(bad ? 1 : 0);
