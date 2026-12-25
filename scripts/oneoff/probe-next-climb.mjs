// Home's Your next climb in every state (owner note 2026-12-25: not a box, and is its place the best one?): shots at the
// phone's and the website's width, and what sits above and below it. Every Supabase call is answered here: no database.
//   node scripts/oneoff/probe-next-climb.mjs [shot-prefix] [state-width,state-width...]
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-next-climb.mjs");
const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const DIR = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/shots"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const id = n => "00000000-0000-4000-8000-0000000000" + n, UID = id("aa"), MATE = id("bb"), OTHER = id("cc"), CREW = id("d1"), CREW2 = id("d2");
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const mine = { id: UID, name: "Probe Climber", username: "probeclimber", show_name: true, disciplines: ["trad"], trad_grade: "5.10a", availability: [], avail_week: [], terms_accepted_version: "2026-12-25", terms_accepted_at: "2026-12-25T00:00:00Z", photos: [], created_at: "2026-01-01T00:00:00Z" };
const mate = { id: MATE, name: null, username: "riverwalker", show_name: false, avatar: null, availability: [], avail_week: [] };
const other = { id: OTHER, name: "Probert Hill", username: "probert", show_name: true, avatar: null, disciplines: ["trad"], availability: [], avail_week: [] };
const ymd = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const area = { id: "wa", name: "Index Town Walls", path: "usa.washington.wa", area_type: "crag" };
const ROUTES = [["r1", "Godzilla"], ["r2", "Princely Ambitions"]].map(([i, name]) => ({ id: i, name, grade: "5.9", discipline: "trad", style: "trad", area_id: "wa", areas: area }));
const member = (u, extra) => ({ user_id: u, status: "confirmed", joined_at: "2026-12-01T00:00:00Z", gear_extras: [], gear_claims: [], ...extra });
const crew = (i, r, dates, extra) => ({ id: i, route_id: r, created_by: UID, dates, cap: 4, share_token: i, share_on: true, created_at: "2026-12-01T00:00:00Z", crew_past_state: [], crew_float_filings: [], crew_removal_votes: [], crew_day_acks: [], crew_members: [member(UID, { gear_extras: ["Rope"] }), member(MATE, { gear_claims: ["Rope"] })], ...extra });
const ack = (u, d) => ({ user_id: u, date: d, rank: null });
const agreed = d => ({ agreed_date: d, crew_day_acks: [ack(UID, d), ack(MATE, d)] });
const STATES = {
  locked: { crews: [crew(CREW, "r1", [ymd(5)], agreed(ymd(5))), crew(CREW2, "r2", [ymd(20)])] },
  proposed: { crews: [crew(CREW, "r1", [ymd(5), ymd(6)])] },
  none: { crews: [] },
  target: { crews: [], target: ymd(12) },
  unavailable: { crews: null },
};
const PRE = process.argv[2] || "next", ONLY = /^[a-z]+-\d/.test(process.argv[3] || "") ? process.argv[3].split(",") : null;
let browser, page, S;
const text = () => page.evaluate(() => document.body.innerText);
try {
  for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 500)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 60000 });
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(body) }).catch(() => {});
  for (const [name, width] of [["locked", 390], ["proposed", 390], ["none", 390], ["target", 390], ["unavailable", 390], ["locked", 320], ["target", 320], ["locked", 1280], ["none", 1280]]) {
    if (ONLY && !ONLY.includes(name + "-" + width)) continue;
    S = STATES[name];
    const ctx = await browser.newContext({ viewport: { width, height: width > 900 ? 900 : 1080 }, serviceWorkers: "block" });
    page = await ctx.newPage(); page.setDefaultTimeout(60000); page.setDefaultNavigationTimeout(90000);
    page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 200)); });
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: JSON.stringify(session) });
    await page.route(/supabase\.co\//, r => {
      const q = r.request(), u = decodeURIComponent(q.url()), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
      if (q.method() === "OPTIONS") return json(r, {});
      if (/\/auth\/v1\/user/.test(u)) return json(r, user);
      if (/rpc\/my_profile/.test(u)) return json(r, one ? mine : [mine]);
      if (/\/rest\/v1\/profiles\?/.test(u)) { const rows = [mine, mate, other].filter(p => u.includes(p.id)); return json(r, one ? rows[0] || mine : rows); }
      if (/\/rest\/v1\/crews\?/.test(u)) return S.crews ? json(r, one ? S.crews[0] || null : S.crews) : json(r, { message: "timeout", code: "57014" }, 500);
      if (/objective_target_days/.test(u)) return json(r, S.target ? [{ route_id: "r1", target_day: S.target }] : []);
      if (/\/objectives\?/.test(u)) return json(r, S.target ? [{ route_id: "r1", created_at: "2026-12-01T00:00:00Z" }] : []);
      if (/\/rest\/v1\/areas\?/.test(u)) return json(r, one ? area : [area]);
      if (/\/rest\/v1\/routes\?/.test(u)) return json(r, one ? ROUTES.find(x => u.includes(x.id)) || null : ROUTES.filter(x => u.includes(x.id)));
      return json(r, one ? null : []);
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    const want1 = { locked: "some", proposed: "some" }[name] || name;
    const el = page.locator(`[data-cm-next-climb="${want1}"]`).first();
    const seen = await el.waitFor({ timeout: 60000 }).then(() => true, () => false);
    want(seen, `${name} at ${width}: drawn`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${DIR}/${PRE}-${name}-${width}.png` });
    if (seen) {
      const m = await el.evaluate(n => { const st = getComputedStyle(n), b = n.getBoundingClientRect(); return { top: Math.round(b.top), h: Math.round(b.height), over: n.scrollWidth > n.clientWidth + 1, border: st.borderLeftWidth, bg: st.backgroundImage, small: [...n.querySelectorAll("button")].filter(x => x.getBoundingClientRect().height < 44).length, btns: [...n.querySelectorAll("button")].map(x => x.innerText.trim()) }; });
      log("     ", JSON.stringify(m)); want(!m.over && (width > 900 || !m.small), `${name} at ${width}: fits, and on a phone every button is at least 44px tall`);
      const t = await text(); log("     order:", t.split("\n").map(x => x.trim()).filter(x => /^(good|your next climb|finish setting up|notifications|jump back in|get started|friend activity|your lists)/i.test(x)).join(" > "));
    } else log((await text()).slice(0, 500));
    await ctx.close();
  }
} catch (e) { bad++; log("threw", e.message.slice(0, 400)); }
finally { if (browser) await browser.close().catch(() => {}); server.kill(); }
log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
