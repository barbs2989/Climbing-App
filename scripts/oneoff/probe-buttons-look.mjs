// The busiest screens for buttons, photographed for the 2026-12-25 button review (owner: "many places in the app we just
// have a lot of buttons... we need the buttons but it doesn't look clean. make it on brand"): My crews with a card's
// steps open, Requests with a friend request, a crew invite and a join request waiting, and a route page.
// Every Supabase call is answered here: no database.   node scripts/oneoff/probe-buttons-look.mjs [prefix] [shot,shot]
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-buttons-look.mjs");
const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}/Climbing-App/`, log = console.log;
const DIR = (process.env.CLAUDE_JOB_DIR ? process.env.CLAUDE_JOB_DIR + "/tmp" : "/tmp") + "/shots"; mkdirSync(DIR, { recursive: true });
let bad = 0; const want = (ok, what) => { if (!ok) bad++; log(ok ? "ok   " : "FAIL ", what); };
const server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
const id = n => "00000000-0000-4000-8000-0000000000" + n, UID = id("aa"), MATE = id("bb"), OTHER = id("cc"), CREW = id("d1"), CREW2 = id("d2");
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "probe@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, role: "authenticated", exp }) + ".x", refresh_token: "x", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const mine = { id: UID, name: "Probe Climber", username: "probeclimber", show_name: true, disciplines: ["trad"], trad_grade: "5.10a", availability: [], avail_week: [], terms_accepted_version: "2026-12-25", terms_accepted_at: "2026-12-23T00:00:00Z", photos: [], created_at: "2026-01-01T00:00:00Z" };
const mate = { id: MATE, name: null, username: "riverwalker", show_name: false, avatar: null, availability: [], avail_week: [] };
const other = { id: OTHER, name: "Probert Hill", username: "probert", show_name: true, avatar: null, disciplines: ["trad"], availability: [], avail_week: [] };
const ymd = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const area = { id: "wa", name: "Index Town Walls", path: "usa.washington.wa", area_type: "crag" };
const ROUTES = [["r1", "Godzilla"], ["r2", "Princely Ambitions"]].map(([i, name]) => ({ id: i, name, grade: "5.9", discipline: "trad", style: "trad", area_id: "wa", areas: area }));
const member = (u, extra) => ({ user_id: u, status: "confirmed", joined_at: "2026-12-01T00:00:00Z", gear_extras: [], gear_claims: [], ...extra });
const crew = (i, r, dates, extra) => ({ id: i, route_id: r, created_by: UID, dates, cap: 4, share_token: i, share_on: true, created_at: "2026-12-01T00:00:00Z", crew_past_state: [], crew_float_filings: [], crew_removal_votes: [], crew_day_acks: [], crew_members: [member(UID, { gear_extras: ["Rope"] }), member(MATE, { gear_claims: ["Rope"] })], ...extra });
const ack = (u, d) => ({ user_id: u, date: d, rank: null });
const REQ = id("ee"), CREW3 = id("d3");
const asker = { id: REQ, name: "Dana Whitfield", username: "danaw", show_name: true, avatar: null, location: "Leavenworth, WA", disciplines: ["trad", "alpine"], trad_grade: "5.9", availability: [], avail_week: [] };
const CREWS = [
  crew(CREW, "r1", [ymd(5), ymd(6)], { crew_day_acks: [ack(UID, ymd(5))], crew_members: [member(UID, { gear_extras: ["Rope"] }), member(MATE, { gear_claims: ["Rope"] }), member(REQ, { status: "pending", note: "I have a 70m rope and a double rack." })] }),
  crew(CREW2, "r2", [ymd(12)], { agreed_date: ymd(12), crew_day_acks: [ack(UID, ymd(12)), ack(MATE, ymd(12))] }),
  crew(CREW3, "r2", [ymd(20)], { created_by: OTHER, crew_members: [member(OTHER), member(UID, { status: "invited" })] }),
];
const CONNS = [{ id: id("f1"), requester: REQ, addressee: UID, status: "pending", note: "We met at Index last month.", created_at: "2026-12-20T00:00:00Z", responded_at: null }, { id: id("f2"), requester: UID, addressee: MATE, status: "accepted", note: null, created_at: "2026-11-01T00:00:00Z", responded_at: "2026-11-02T00:00:00Z" }];
const ROUTE1 = { ...ROUTES[0], pitches: 3, length_ft: 300, lat: 47.82, lng: -121.57, description: "A steep corner to a finger crack, then a wide finish.", approach: "Ten minutes from the parking lot on a good trail.", descent: "Rappel the route with one 70m rope.", gear: "Doubles to 3 inches.", stars: 3.6, star_votes: 41 };
const PRE = process.argv[2] || "now", ONLY = process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3].split(",") : null;
let browser, page;
const text = () => page.evaluate(() => document.body.innerText);
const until = async (re, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (re.test(await text())) return true; await page.waitForTimeout(250); } return false; };
// A PROPOSED LOOK, drawn on the real screen (LOOK=a|b): the page is rendered by the app, then the buttons named here are
// restyled in the browser, so an option can be photographed before any screen's code is rewritten for it.
//   a: one solid button, every other action plain text        b: one solid button, every other action a thin outline
const LOOK = process.env.LOOK || "";
const restyle = () => page.evaluate(look => {
  const T = { text: "#f1ede6", sub: "#c9c1b5", blue: "#62aee8", border: "#514a41" };
  const set = (b, st) => Object.entries(st).forEach(([k, v]) => b.style.setProperty(k, v, "important"));
  const label = b => (b.innerText || b.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
  const QUIET = /^(Decline|Not now|Crew chat|Add a topo photo|Contribute|Draw approach|Wrong place\?.*)$/i, LINK = /^(Crew|Profile|Edit|View profile ›?)$/i;
  for (const b of document.querySelectorAll("button")) {
    let fixed = false; for (let n = b.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === "fixed") { fixed = true; break; }
    if (fixed) continue; /* the tab bar and the top bar are not part of this */
    const l = label(b), bg = getComputedStyle(b).backgroundColor, solid = /^rgb\((180, 83, 9|132, 185, 114)\)/.test(bg);
    const quiet = QUIET.test(l), link = LINK.test(l);
    if (solid && !quiet) { set(b, { "border-radius": "8px", "min-height": "44px", "font-size": "13px", "font-weight": "700" }); continue; }
    if (!quiet && !link) continue;
    const muted = /^(Decline|Not now)$/i.test(l);
    if (look === "a" || link) set(b, { background: "none", border: "none", "box-shadow": "none", color: muted ? T.sub : T.blue, padding: "0 6px", "min-height": "44px", flex: "0 0 auto", width: "auto", "font-size": "13px", "font-weight": "700" });
    else set(b, { background: "transparent", border: "1px solid " + T.border, "box-shadow": "none", color: T.text, "border-radius": "8px", "min-height": "44px", "font-size": "13px", "font-weight": "600" });
    b.querySelectorAll("svg").forEach(v => { v.style.color = look === "a" || link ? (muted ? T.sub : T.blue) : T.text; v.style.stroke = "currentColor"; });
  }
  for (const b of document.querySelectorAll('button[aria-label*="hare"]')) if (/^rgb\((3|4|5)\d, 1[0-4]\d, 2[0-5]\d\)/.test(getComputedStyle(b).backgroundColor)) { set(b, { background: "none", border: "none", "box-shadow": "none", color: T.sub }); b.querySelectorAll("svg").forEach(v => { v.style.color = T.sub; v.style.stroke = "currentColor"; }); }
}, LOOK);
// CHIPS AND SWITCHES (LOOK=ca|cb): whatever shows "on" as a navy fill is redrawn. ca: a switch between views becomes words
// with an orange underline and a chip gets an orange edge; cb: everything keeps its shape and "on" is an orange edge.
const rechip = () => page.evaluate(look => {
  const NAVY = /^rgb\((24, 38, 46|34, 52, 63)\)$/, T = { text: "#f1ede6", muted: "#a69d90", orange: "#ff8a3d" };
  const set = (b, st) => Object.entries(st).forEach(([k, v]) => b.style.setProperty(k, v, "important"));
  const label = b => (b.innerText || "").replace(/\s+/g, " ").trim();
  const isOn = b => { const st = getComputedStyle(b); if (st.backgroundColor === "rgb(28, 39, 23)" && st.borderTopColor === "rgb(132, 185, 114)" && st.borderTopLeftRadius === "20px") return true; /* a chip that is on in green */ return NAVY.test(st.backgroundColor) && (st.borderTopColor === "rgb(98, 174, 232)" || ["aria-pressed", "aria-checked", "aria-selected"].some(a => b.getAttribute(a) === "true")); };
  const seen = new Set();
  for (const b of [...document.querySelectorAll("button")].filter(isOn)) {
    let fixed = false; for (let n = b.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === "fixed") { fixed = true; break; }
    if (fixed) continue;
    const group = [...b.parentElement.children].filter(n => n.tagName === "BUTTON");
    const views = group.length >= 2 && group.length <= 3 && group.every(n => /^(Mine|Find|Your groups|Events|Discover)\b/.test(label(n)));
    if (look === "ca" && views) { if (seen.has(b.parentElement)) continue; seen.add(b.parentElement); set(b.parentElement, { gap: "24px", "justify-content": "flex-start" });
      for (const n of group) { const on = n === b; set(n, { background: "none", border: "none", "border-bottom": "2px solid " + (on ? T.orange : "transparent"), "border-radius": "0", "box-shadow": "none", color: on ? T.text : T.muted, padding: "0 2px", "min-height": "44px", flex: "0 0 auto", width: "auto", "font-family": '"Barlow Condensed","Arial Narrow",sans-serif', "font-size": "18px", "font-weight": "600", "letter-spacing": "0.7px", "text-transform": "uppercase" }); n.querySelectorAll("svg").forEach(v => { v.style.display = "none"; }); }
    } else { set(b, { background: "transparent", "border-color": T.orange, color: T.text, "box-shadow": "none" }); b.querySelectorAll("svg").forEach(v => { v.style.color = T.orange; v.style.stroke = "currentColor"; }); }
  }
}, LOOK);
// ONE RULE FOR "ON" (LOOK=da|db), for the chips and tab bars mockup. A tab bar is a row of buttons where one carries
// aria-current; a chip is anything else that is on (aria-pressed/checked/selected, or a navy or green "on" fill).
// da: tabs become words with an orange underline, an on chip is an orange edge on nothing. db: tabs keep their boxes
// with an orange edge, an on chip is a solid light fill with dark text.
const reon = () => page.evaluate(look => {
  const T = { text: "#f1ede6", muted: "#a69d90", orange: "#ff8a3d", dark: "#12110f" };
  const set = (b, st) => Object.entries(st).forEach(([k, v]) => b.style.setProperty(k, v, "important"));
  const inBar = b => { for (let n = b; n && n !== document.body; n = n.parentElement) if (n.tagName === "NAV") return true; return false; };
  const fillOn = b => { const st = getComputedStyle(b); return /^rgb\((24, 38, 46|28, 39, 23)\)$/.test(st.backgroundColor) && /^rgb\((98, 174, 232|132, 185, 114|61, 90, 107)\)$/.test(st.borderTopColor) && parseFloat(st.borderTopLeftRadius) >= 16; };
  const all = [...document.querySelectorAll("button")].filter(b => !inBar(b) && b.getBoundingClientRect().width > 0);
  const done = new Set();
  for (const b of all.filter(x => x.getAttribute("aria-current") === "true")) {
    const group = [...b.parentElement.children].filter(n => n.tagName === "BUTTON"); if (group.length < 2 || done.has(b.parentElement)) continue; done.add(b.parentElement); group.forEach(n => done.add(n));
    const big = group.length <= 4 && !b.closest("[data-cm-route-tabs]") && parseFloat(getComputedStyle(b).borderTopLeftRadius) < 16;
    if (look === "da") { set(b.parentElement, { gap: group.length > 4 ? "16px" : "20px", "justify-content": "flex-start", background: "none" });
      for (const n of group) { const on = n === b; set(n, { background: "none", border: "none", "border-bottom": "2px solid " + (on ? T.orange : "transparent"), "border-radius": "0", "box-shadow": "none", color: on ? T.text : T.muted, padding: "0 2px", "min-height": "44px", flex: "0 0 auto", width: "auto", "flex-direction": "row" }); if (big) set(n, { "font-family": '"Barlow Condensed","Arial Narrow",sans-serif', "font-size": group.length > 3 ? "17px" : "18px", "font-weight": "600", "letter-spacing": "0.7px", "text-transform": "uppercase" }); else set(n, { "font-size": "14px", "font-weight": on ? "700" : "600" }); n.querySelectorAll("svg").forEach(v => { v.style.display = "none"; }); }
    } else { set(b, { background: "transparent", "border-color": T.orange, color: T.text, "box-shadow": "none" }); b.querySelectorAll("svg").forEach(v => { v.style.color = T.orange; }); }
  }
  for (const b of all.filter(x => !done.has(x) && (["aria-pressed", "aria-checked", "aria-selected"].some(a => x.getAttribute(a) === "true") || fillOn(x)))) {
    if (b.getAttribute("role") === "switch") continue;
    if (look === "da") { set(b, { background: "transparent", "border-color": T.orange, color: T.text, "box-shadow": "none" }); b.querySelectorAll("svg").forEach(v => { v.style.color = T.orange; }); }
    else { set(b, { background: T.text, "border-color": T.text, color: T.dark, "box-shadow": "none" }); b.querySelectorAll("svg").forEach(v => { v.style.color = T.dark; }); b.querySelectorAll("span").forEach(v => { v.style.setProperty("color", T.dark, "important"); }); }
  }
}, LOOK);
// HEADINGS, NAVY BOXES AND THE SHARE SQUARE (LOOK=ha|hb). Both: a navy info box becomes a plain card, a solid blue icon
// square becomes an outline, and a bold white section line becomes the display face. ha: the small capital labels inside
// cards go quiet (muted, no orange or blue). hb: they all become orange, so blue ones stop being a second colour.
const rehead = () => page.evaluate(look => {
  const T = { text: "#f1ede6", muted: "#a69d90", orange: "#ff8a3d", card: "#221f1b", edge: "#514a41" };
  const set = (b, st) => Object.entries(st).forEach(([k, v]) => b.style.setProperty(k, v, "important"));
  const rgb = c => (c.match(/[\d.]+/g) || []).map(Number);
  const navy = c => { const [r, g, b, a] = rgb(c); return a !== 0 && r < 60 && b >= r + 8 && b > g && b < 110; };
  const blue = c => { const [r, g, b, a] = rgb(c); return a !== 0 && b > 150 && b >= r + 40; };
  const warm = c => { const [r, g, b] = rgb(c); return r > 200 && g > 120 && g < 200 && b < 110; };
  for (const n of document.querySelectorAll("div,span,button,h1,h2,h3")) {
    if (n.closest("nav")) continue;
    const st = getComputedStyle(n), own = [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()), box = n.getBoundingClientRect();
    if (navy(st.backgroundColor) && box.width > 80 && !(n.tagName === "BUTTON" && n.getAttribute("aria-current"))) set(n, { background: n.tagName === "BUTTON" ? "transparent" : T.card, "border-color": T.edge });
    if (n.tagName === "BUTTON" && blue(st.backgroundColor) && box.width < 60) { set(n, { background: "transparent", border: "1px solid " + T.edge, color: T.text }); n.querySelectorAll("svg").forEach(v => { v.style.color = T.text; }); }
    if (!own || n.tagName === "BUTTON" || n.closest("button")) continue;
    const size = parseFloat(st.fontSize), caps = st.textTransform === "uppercase", col = st.color;
    if (caps && size <= 13 && (blue(col) || warm(col))) set(n, { color: look === "ha" ? T.muted : T.orange, "letter-spacing": "0.8px" });
    else if (!caps && size <= 15 && parseInt(st.fontWeight) >= 700 && blue(col) && box.width > 100) set(n, { color: T.text });
    else if (!caps && size >= 14 && size <= 17 && parseInt(st.fontWeight) >= 700 && /^Your (crews|groups)|^Groups to join|^Upcoming/i.test((n.innerText || "").trim())) set(n, { "font-family": '"Barlow Condensed","Arial Narrow",sans-serif', "font-size": "18px", "font-weight": "600", "letter-spacing": "0.7px", "text-transform": "uppercase", color: T.text });
  }
}, LOOK);
// THE WEBSITE'S RIGHT-HAND PANEL (LOOK=ra|rb). ra: its boxes become open sections with a rule between. rb: the same,
// and Coming up is left out, since Home's Your next climb already says it.
const rerail = () => page.evaluate(look => {
  const set = (b, st) => Object.entries(st).forEach(([k, v]) => b.style.setProperty(k, v, "important"));
  const aside = document.querySelector('aside[aria-label="Highlights"]'); if (!aside) return;
  [...aside.children].forEach((sec, i) => { set(sec, { background: "none", border: "none", "border-radius": "0", padding: "0 0 16px", "border-bottom": "1px solid #433e37" }); if (look === "rb" && sec.querySelector("#rail-upcoming")) set(sec, { display: "none" }); });
}, LOOK);
// BOXES INSIDE BOXES (LOOK=na|nb). A box is a div with an edge or a fill and rounded corners, wide enough to hold text.
// na: a box that sits inside another box loses its edge and fill. nb: the outer box goes instead, leaving a rule under it.
const renest = () => page.evaluate(look => {
  const set = (b, st) => Object.entries(st).forEach(([k, v]) => b.style.setProperty(k, v, "important"));
  const clear = c => !c || c === "transparent" || /rgba\(.*, 0\)$/.test(c);
  const isBox = el => { if (!/^(DIV|SECTION|ARTICLE|LI)$/.test(el.tagName)) return false; if (el.closest("button,a,nav,header,footer,aside,[role=dialog]")) return false;
    const r = el.getBoundingClientRect(); if (r.width < 200 || r.height < 40) return false; const cs = getComputedStyle(el);
    if (cs.position === "fixed" || cs.position === "sticky") return false; if (parseFloat(cs.borderTopLeftRadius) < 6) return false;
    const edged = ["Top", "Left", "Right", "Bottom"].every(k => parseFloat(cs["border" + k + "Width"]) >= 1 && !clear(cs["border" + k + "Color"]));
    return edged || !clear(cs.backgroundColor) || cs.backgroundImage !== "none"; };
  const boxes = [...document.querySelectorAll("div,section,article,li")].filter(isBox);
  const inner = boxes.filter(b => boxes.some(o => o !== b && o.contains(b)));
  const outer = boxes.filter(b => !inner.includes(b) && boxes.some(i => i !== b && b.contains(i)));
  if (look === "na") inner.forEach(b => set(b, { background: "none", "background-image": "none", border: "none", "border-radius": "0", "padding-left": "0", "padding-right": "0", "box-shadow": "none" }));
  else outer.forEach(b => set(b, { background: "none", border: "none", "border-bottom": "1px solid #433e37", "border-radius": "0", "padding-left": "0", "padding-right": "0", "box-shadow": "none" }));
}, LOOK);
const shot = async name => { await page.waitForTimeout(1200); if (LOOK === "a" || LOOK === "b") { await restyle(); await page.waitForTimeout(300); } if (LOOK === "ca" || LOOK === "cb") { await rechip(); await page.waitForTimeout(300); } if (LOOK === "da" || LOOK === "db") { await reon(); await page.waitForTimeout(300); } if (LOOK === "ha" || LOOK === "hb") { await rehead(); await page.waitForTimeout(300); } if (LOOK === "ra" || LOOK === "rb") { await rerail(); await page.waitForTimeout(300); } if (LOOK === "na" || LOOK === "nb") { await renest(); await page.waitForTimeout(300); } const vp = page.viewportSize(); const h = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)); if (h > vp.height) { await page.setViewportSize({ width: vp.width, height: Math.min(h + 90, 6000) }); await page.waitForTimeout(700); } await page.screenshot({ path: `${DIR}/${PRE}-${name}.png` }); await page.setViewportSize(vp); log("shot ", name); };
const census = async name => { const m = await page.evaluate(() => { const bs = [...document.querySelectorAll("main button, [role=dialog] button, #root button")].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; }); const kind = b => { const s = getComputedStyle(b), bg = s.backgroundColor, bd = parseFloat(s.borderTopWidth) > 0 && s.borderTopColor !== "rgba(0, 0, 0, 0)"; const solid = bg !== "rgba(0, 0, 0, 0)" && !/^rgb\((1[0-9]|2[0-9]|3[0-9]), /.test(bg) && !/^rgba?\(5[01], 4[0-9]/.test(bg); return solid ? "solid " + bg : bd ? "outlined" : bg !== "rgba(0, 0, 0, 0)" ? "filled-dark" : "text"; }; const c = {}; bs.forEach(b => { const k = kind(b); c[k] = (c[k] || 0) + 1; }); const radii = {}; bs.forEach(b => { const r = getComputedStyle(b).borderTopLeftRadius; radii[r] = (radii[r] || 0) + 1; }); return { buttons: bs.length, kinds: c, radii }; }); log("     ", name, JSON.stringify(m)); };
try {
  for (let i = 0; i < 120; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 500)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 60000 });
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(body) }).catch(() => {});
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: width > 900 ? 1000 : 844 }, serviceWorkers: "block" });
    page = await ctx.newPage(); page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(180000);
    page.on("pageerror", e => { bad++; log("pageerror", e.message.slice(0, 200)); });
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: STORAGE_KEY, value: JSON.stringify(session) });
    await page.route(/supabase\.co\//, r => {
      const q = r.request(), u = decodeURIComponent(q.url()), one = /vnd\.pgrst\.object/.test(q.headers().accept || "");
      if (q.method() === "OPTIONS") return json(r, {});
      if (q.method() !== "GET" && !/\/rpc\//.test(u)) return json(r, one ? {} : [{}]);
      if (/\/auth\/v1\/user/.test(u)) return json(r, user);
      if (/rpc\/my_profile/.test(u)) return json(r, one ? mine : [mine]);
      if (/\/rest\/v1\/profiles\?/.test(u)) { const rows = [mine, mate, other, asker].filter(p => u.includes(p.id)); return json(r, one ? rows[0] || mine : rows); }
      if (/\/rest\/v1\/connections\?/.test(u)) return json(r, CONNS);
      if (/\/rest\/v1\/crews\?/.test(u)) return json(r, one ? CREWS[0] : CREWS);
      if (/\/rest\/v1\/areas\?/.test(u)) return json(r, one ? area : [area]);
      if (/\/rest\/v1\/routes\?/.test(u)) return json(r, one ? ROUTE1 : [ROUTE1, ROUTES[1]].filter(x => u.includes(x.id)));
      return json(r, one ? null : []);
    });
    const go = async q => { await page.goto(base + q, { waitUntil: "domcontentloaded" }); await page.getByRole("button", { name: "Crews", exact: true }).last().waitFor({ timeout: 120000 }); };
    const doing = n => !ONLY || ONLY.includes(n) || ONLY.includes(n + "-" + width);
    if (doing("crews")) {
      await go(""); const tab = page.getByRole("button", { name: "Crews", exact: true }).last();
      for (let i = 0; i < 8; i++) { await tab.click(); const m = page.getByRole("button", { name: /^Mine/ }); await m.first().waitFor(); await m.first().click(); if (await until(/Godzilla/, 6000)) break; }
      want(await until(/Godzilla/), `crews at ${width}: drawn`); await shot("crews-" + width); await census("crews-" + width);
      const c = page.locator(`[id="crewcard-db_${CREW}"]`);
      for (const step of ["crew", "day", "gear"]) { const b = c.locator(`[data-crew-step="${step}"]`); if (await b.count()) { await b.first().click().catch(() => {}); await page.waitForTimeout(900); await shot(`crew-${step}-${width}`); await census(`crew-${step}-${width}`); } else log("no step", step); }
    }
    if (doing("requests")) {
      await go(""); await page.getByRole("button", { name: /menu/i }).last().click(); await page.getByRole("button", { name: /^Requests/ }).first().click();
      want(await until(/Dana/), `requests at ${width}: drawn`); await shot("requests-" + width); await census("requests-" + width);
    }
    for (const [n, label, re] of [["friends", /^Friends/, /riverwalker|Find more friends/], ["groups", /^Groups/, /Create group|Start a group|Discover/]]) if (doing(n)) {
      await go(""); await page.getByRole("button", { name: /menu/i }).last().click(); await page.getByRole("button", { name: label }).first().click();
      want(await until(re), `${n} at ${width}: drawn`); await shot(n + "-" + width); await census(n + "-" + width);
    }
    if (doing("discover")) {
      await go(""); await page.getByRole("button", { name: /menu/i }).last().click(); await page.getByRole("button", { name: /^Groups/ }).first().click(); await until(/Create group/);
      await page.getByRole("button", { name: /^Discover/ }).first().click().catch(e => log("no Discover", e.message.slice(0, 80)));
      want(await until(/Sort|Within|Every place|near/i), `discover at ${width}: drawn`); await shot("discover-" + width);
    }
    if (doing("editprofile")) {
      await go(""); await page.getByRole("button", { name: "Profile", exact: true }).last().click(); await page.getByRole("button", { name: /Edit profile/ }).first().click({ timeout: 60000 }).catch(e => log("no Edit profile", e.message.slice(0, 80)));
      want(await until(/Climbing since|Disciplines/i), `editprofile at ${width}: drawn`); await page.evaluate(() => { const n = [...document.querySelectorAll("div,span")].filter(x => /^climbing since$/i.test((x.innerText || "").trim())).pop(); if (n) n.scrollIntoView({ block: "start" }); }); await page.waitForTimeout(500); await shot("editprofile-" + width);
    }
    if (doing("home")) { await go(""); want(await until(/Your next climb|Good (morning|afternoon|evening)/i), `home at ${width}: drawn`); await page.waitForTimeout(2500); await shot("home-" + width); }
    if (doing("logbook")) {
      await go(""); await page.getByRole("button", { name: "Logbook", exact: true }).last().click();
      want(await until(/Objectives/), `logbook at ${width}: drawn`); await shot("logbook-" + width);
      await page.getByRole("button", { name: /^Saved/ }).first().click().catch(e => log("no Saved", e.message.slice(0, 80))); await until(/Itineraries/); await shot("saved-" + width);
    }
    if (doing("route")) {
      await go("?route=r1"); want(await until(/Godzilla/) && await until(/Log|Save/, 60000), `route at ${width}: drawn`); for (let i = 0; i < 120 && /Loading climb/.test(await text()); i++) await page.waitForTimeout(500); await shot("route-" + width); await census("route-" + width);
      const find = page.locator("[data-cm-route-tabs] button", { hasText: /^Find/ }); if (await find.count()) { await find.first().click(); await page.waitForTimeout(1500); await shot("route-find-" + width); await census("route-find-" + width); }
      for (const [re, nm] of [[/^Plan/, "plan"], [/^Conditions/, "cond"], [/^Safet/, "safety"]]) { const t = page.locator("[data-cm-route-tabs] button", { hasText: re }); if (await t.count()) { await t.first().click(); await page.waitForTimeout(2500); await shot("route-" + nm + "-" + width); } }
    }
    await ctx.close();
  }
} catch (e) { bad++; log("threw", e.message.slice(0, 400)); }
finally { if (browser) await browser.close().catch(() => {}); server.kill(); }
log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
