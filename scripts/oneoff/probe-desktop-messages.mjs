// MESSAGES ON THE WEBSITE (>=1024px), signed in, with conversations in it: can you tell what is what?
//
// Owner, 2026-12-24: "When you click on messages on desktop the ui is off you can't see what is what".
// No guard walks a desktop inbox that HAS chats (the examples left the app 2026-11-26, and the signed-in
// walk's fixture is a phone). This answers every database request itself (invented climbers, nothing read
// from or written to the project), opens the chat icon's drop-down, the Messages page, a direct chat and a
// crew chat, and measures at each width:
//   - nothing in a row or a header overlaps its neighbour, or is wider than the box it is in;
//   - the list and the open chat do not overlap, and each is wide enough to read;
//   - the chat's composer is on screen.
//
//   node scripts/oneoff/probe-desktop-messages.mjs [--shots DIR] [--width 1024,1440] [--url http://127.0.0.1:5412/Climbing-App/]
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { assertQuietBox } from "../lib/quiet-box.mjs";
import { STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { POLICY_VERSION } from "../../lib/policy.js";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

assertQuietBox("probe-desktop-messages.mjs");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const SHOTS = arg("--shots"); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const WIDTHS = arg("--width") ? arg("--width").split(",").map(Number) : [1024, 1280, 1920];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ME = "00000000-0000-4000-8000-000000000001";
const id = (n) => "00000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const day = (n) => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const PEOPLE = [[ME, "Quinn Walker", "quinnw"], [id(2), "Rowan Ashby", "rowana"], [id(3), "Marisol Etcheverry-Lindqvist", "marisol_climbs_everything"], [id(4), "Teo Park", "teop"], [id(5), "Ines Okafor", "ineso"]]
  .map(([i, name, username]) => ({ id: i, name, username, avatar: null, show_name: true, location: "Bellingham, WA", disciplines: ["alpine"], discoverable: true, onboarded: true, terms_accepted_version: POLICY_VERSION, terms_accepted_at: ago(5) }));
const person = (i) => PEOPLE.find((p) => p.id === i);
const AREA = (name, type) => ({ path: "world.us.wa.test", name, area_type: type, region: null, lat: 48.7, lng: -121.8, parent: null });
const ROUTES = [
  { id: "wa_mount_baker_coleman_deming", name: "Coleman–Deming Glacier", discipline: "mountaineering", grade: "Class 2", area_id: "a1", areas: AREA("Mount Baker", "peak") },
  { id: "wa_forbidden_peak_west_ridge", name: "West Ridge of Forbidden Peak", discipline: "alpine", grade: "5.6", area_id: "a2", areas: AREA("Forbidden Peak", "peak") },
];
const crew = (n, route, dates, who) => ({ id: id(n), route_id: route, area_id: null, created_by: ME, created_at: ago(9000 + n), dates, cap: 4, locked_day: null, meet_time: null, meet_place: null, crew_members: [ME, ...who].map((u) => ({ crew_id: id(n), user_id: u, status: "confirmed", joined_at: ago(8000) })), crew_day_acks: dates.flatMap((d) => [ME, ...who].map((u) => ({ crew_id: id(n), user_id: u, date: d, day: d }))), crew_past_state: [], crew_float_filings: [], crew_removal_votes: [] });
const CREWS = [crew(21, ROUTES[0].id, [day(9)], [id(2), id(3)]), crew(22, ROUTES[1].id, [day(16), day(17)], [id(4)])];
let mid = 100;
const dm = (from, to, min, body, read = true) => ({ id: id(0).slice(0, -3) + ++mid, sender_id: from, recipient_id: to, created_at: ago(min), body, image_url: null, read });
const DMS = [
  dm(id(2), ME, 3000, "Want to get on Baker while the bridges are in?"), dm(ME, id(2), 2990, "Yes. I can do either weekend."), dm(id(2), ME, 2980, "Great. I have two pickets, a 60 m rope and a stove, so we only need one more screw and whatever you want for the summit push. Thinking we leave the car by nine and camp at the Hogsback."), dm(ME, id(2), 2970, "Perfect, I'll bring the screws."), dm(id(2), ME, 12, "See you Saturday at the trailhead!", false),
  dm(ME, id(3), 700, "Were the crevasses open?"), dm(id(3), ME, 600, "A few, but all easy to step around if you stay on the boot track"), dm(id(4), ME, 9000, "Thanks!"), dm(ME, id(5), 20000, "Nice work on that one"),
].sort((a, b) => a.created_at < b.created_at ? 1 : -1);
const CMS = [[21, id(3), 300, "I can drive, room for three plus packs"], [21, ME, 290, "I'm in, thank you"], [21, id(2), 40, "Weather looks good for the weekend"], [22, id(4), 4000, "What time are we meeting?"]]
  .map(([c, u, min, body]) => ({ id: id(0).slice(0, -3) + ++mid, crew_id: id(c), user_id: u, created_at: ago(min), body, image_url: null, user: person(u) })).reverse();
const CONN = [2, 3, 4, 5].map((n) => ({ id: id(60 + n), requester: ME, addressee: id(n), status: "accepted", created_at: ago(50000) }));

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 36000;
const USER = { id: ME, aud: "authenticated", role: "authenticated", email: "quinn@example.invalid", email_confirmed_at: ago(90000), user_metadata: { name: "Quinn Walker" }, app_metadata: {}, created_at: ago(90000) };
const SESSION = { access_token: b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: ME, role: "authenticated", exp }) + ".x", refresh_token: "x", expires_in: 36000, expires_at: exp, token_type: "bearer", user: USER };

async function answer(route) {
  const req = route.request(), u = new URL(req.url()), p = u.pathname, one = /vnd\.pgrst\.object/.test(req.headers().accept || "");
  const json = (body, headers) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-expose-headers": "content-range", ...headers }, body: JSON.stringify(body) });
  if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
  if (/\/auth\/v1\/user/.test(p)) return json(USER);
  if (!/\/rest\/v1\//.test(p)) return route.abort();
  const t = p.split("/rest/v1/")[1], q = u.searchParams;
  let rows = [];
  if (t === "rpc/my_profile") return json(one ? PEOPLE[0] : [PEOPLE[0]]);
  if (req.method() === "GET" || req.method() === "HEAD") {
    const inList = (k) => { const v = q.get(k) || ""; return v.startsWith("in.(") ? v.slice(4, -1).replace(/"/g, "").split(",") : v.startsWith("eq.") ? [v.slice(3)] : null; };
    const pick = (all, k) => { const l = inList(k); return l ? all.filter((r) => l.includes(String(r[k]))) : all; };
    if (t === "profiles") rows = pick(PEOPLE, "id");
    else if (t === "routes") rows = pick(ROUTES, "id");
    else if (t === "connections") rows = CONN;
    else if (t === "crews") rows = pick(CREWS, "id");
    else if (t === "messages") { const or = q.get("or") || ""; const o = PEOPLE.slice(1).find((x) => or.includes(x.id)); rows = (o ? DMS.filter((m) => m.sender_id === o.id || m.recipient_id === o.id) : DMS).map((m) => ({ ...m, sender: person(m.sender_id) })); if (q.get("created_at")) rows = []; }
    else if (t === "crews_messages") { rows = q.get("created_at") && req.method() === "GET" ? [] : pick(CMS, "crew_id"); }
  }
  if (one) return rows.length ? json(rows[0]) : route.fulfill({ status: 406, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ code: "PGRST116", details: "0 rows", hint: null, message: "no rows" }) });
  return json(rows, { "content-range": (rows.length ? "0-" + (rows.length - 1) : "*") + "/" + rows.length });
}

let bad = 0, asserted = 0;
const must = (c, m) => { asserted++; console.log(`  ${c ? "ok   " : "FAIL "} ${m}`); if (!c) bad++; };
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

let server = null, browser = null;
try {
  let base = arg("--url");
  if (!base) {
    const port = await freePort(); base = `http://127.0.0.1:${port}/Climbing-App/`;
    server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
    for (let i = 0; i < 90; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await sleep(1000); }
  }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  const ctx = await browser.newContext({ viewport: { width: WIDTHS[0], height: 860 } });
  await ctx.addInitScript(([k, v]) => { localStorage.setItem(k, v); }, [STORAGE_KEY, JSON.stringify(SESSION)]);
  await ctx.route(/\/(rest|auth|storage|functions|realtime)\/v1\//, answer);
  const page = await ctx.newPage(); page.setDefaultTimeout(25000); page.setDefaultNavigationTimeout(120000);
  const errs = []; page.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
  const shot = async (n) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, n + ".png") }); };
  // Every thread row in view: how wide its words are, and whether its count or its ⋯ sits on them.
  const rows = () => page.evaluate(() => [...document.querySelectorAll('button[aria-label^="Options for"]')].map((b) => {
    const row = b.parentElement, open = row.firstElementChild, words = [...open.children].at(-1), r = (e) => e.getBoundingClientRect();
    const next = [...row.children].slice(1).map((e) => r(e).left), name = words.querySelector("span");
    return { who: b.getAttribute("aria-label").slice(12), words: Math.round(r(words).width), name: Math.round(r(name).height), covered: next.some((x) => x < r(words).right - 1), current: row.parentElement.getAttribute("aria-current") === "true" };
  }));
  const rowsRead = async (where) => {
    const rs = await rows(), thin = rs.filter((x) => x.words < 120 || x.covered || x.name > 60);
    must(rs.length === 6, `${where}: all 6 conversations are listed (${rs.length})`);
    must(rs.length && !thin.length, `${where}: every row has room for its words (narrowest ${Math.min(...rs.map((x) => x.words))}px)${thin.length ? " -- " + thin.map((x) => `${x.who}: ${x.words}px${x.covered ? ", covered" : ""}`).join("; ") : ""}`);
    return rs;
  };
  // The open chat against the list beside it, and its composer against the window.
  const chat = async (where, who) => {
    const m = await page.evaluate(() => {
      const r = (e) => e && e.getBoundingClientRect(), list = document.querySelector('button[aria-label^="Options for"]');
      let pane = list; while (pane && getComputedStyle(pane).position !== "fixed") pane = pane.parentElement;
      const main = document.querySelector("#appscroll"), box = [...document.querySelectorAll("#appscroll textarea, #appscroll input")].at(-1);
      return { list: pane && r(pane).right, left: r(main).left, right: r(main).right, w: r(main).width, vw: document.documentElement.clientWidth, foot: r(box) ? r(box).bottom : null, vh: innerHeight };
    });
    must(m.list != null && m.left >= m.list - 2, `${where}: the chat starts right of the list (${Math.round(m.left)} against ${Math.round(m.list)})`);
    must(m.w >= 560 && m.right <= m.vw + 1, `${where}: the chat has ${Math.round(m.w)}px and stays in the window`);
    must(m.foot != null && m.foot <= m.vh, `${where}: the composer is on screen`);
    const on = (await rows()).filter((x) => x.current).map((x) => x.who);
    must(on.length === 1 && on[0].startsWith(who), `${where}: the list marks the open chat (${on.join(", ") || "none"})`);
  };
  // Plain clicks: Playwright refuses one that something else covers, which is part of the question.
  await page.goto(base, { waitUntil: "domcontentloaded" });
  for (const w of WIDTHS) {
    console.log(`\n${w}px`);
    await page.setViewportSize({ width: w, height: 860 });
    await page.waitForSelector('button[aria-label^="Messages"]'); await sleep(800);
    await page.click('button[aria-label^="Messages"]');
    await page.waitForSelector('button[aria-label^="Options for Rowan"]'); await sleep(900);
    await shot(w + "-1-drop"); await rowsRead("drop-down");
    await page.click("text=Open messages"); await sleep(900); await shot(w + "-2-page"); await rowsRead("page");
    const open = async (t) => { await page.locator('button[aria-label^="Options for ' + t + '"]').locator("xpath=preceding-sibling::*[last()]").click(); await sleep(700); };
    await open("Rowan"); await shot(w + "-3-dm"); await chat("direct chat", "Rowan");
    await open("Coleman"); await shot(w + "-4-crew"); await chat("crew chat", "Coleman");
    if (w === WIDTHS.at(-1)) { await page.locator("#appscroll").getByText("Rowan", { exact: true }).first().click(); await sleep(1500); await shot(w + "-5-profile"); await rowsRead("a profile over the chat"); }
  }
  must(!errs.length, "no page error" + (errs.length ? ": " + errs.join(" | ") : ""));
} catch (e) { bad++; console.error("probe stopped:", e && e.message.split("\n").slice(0, 6).join(" ")); } finally {
  /* closing Chrome can hang for a minute on a busy box; the verdicts are already in */ if (browser) await Promise.race([browser.close(), sleep(5000)]); if (server) server.kill();
}
console.log(`\n${asserted} asserted, ${bad} failed`);
process.exit(bad ? 1 : 0);
