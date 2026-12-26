#!/usr/bin/env node
// EVERY NOTIFICATION, RAISED AND TAPPED, on a real signed-in account (owner note 2026-12-24: "go through all possible
// notifications to make sure they work"). Two throwaway accounts (scripts/lib/ui-fixture.mjs) and the rows that raise each
// kind; then one phone-sized browser opens the bell, taps each row and checks the screen that opens, by its own words.
// check:notif-targets holds the wiring in CI; this proves the screens have something on them.
//
//   node scripts/oneoff/probe-every-notification-opens.mjs [--out DIR] [--only text]
//
// Hand-run: writes fixture rows to production and deletes them. Nothing it writes is public: logs are friends-only or the
// tapping account's own, comments sit on a friends-only report, the group is private.
import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-every-notification-opens");
import { chromium } from "playwright-core";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { createFixture, sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { SUPABASE_URL, requireServiceKey, headers } from "../lib/supabase-env.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const arg = (f) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : null; };
const OUT = path.resolve(ROOT, arg("--out") || ".notif-shots"), ONLY = arg("--only");
fs.mkdirSync(OUT, { recursive: true });
const SVC = requireServiceKey();
let bad = 0, ran = 0;
const check = (c, m, d) => { ran++; if (!c) bad++; console.log((c ? "  ok    " : "  FAIL  ") + m + (!c && d ? "  -- " + String(d).replace(/\s+/g, " ").slice(0, 260) : "")); return c; };
const add = async (table, row) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, { method: "POST", headers: { ...headers(SVC), "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(row) });
  const j = await r.json().catch(() => null);
  if (r.status >= 300) throw new Error(`${table}: ${r.status} ${JSON.stringify(j).slice(0, 220)}`);
  return Array.isArray(j) ? j[0] : j;
};
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const BAKER = "wa_mount_baker_north_ridge", COLEMAN = "wa_mount_baker_coleman_deming", STUART = "wa_mount_stuart_north_ridge", COLCHUCK = "wa_colchuck_peak_colchuck_glacier";
const PORT = 5300 + (process.pid % 600) /* its own: two sessions ran this at once, and the second would have walked the first's build */, base = `http://127.0.0.1:${PORT}/Climbing-App/`;

let fx = null, server = null, browser = null;
try {
  // A production build, served: loads in a second where the dev server took minutes on a busy machine.
  const dist = path.join(OUT, "dist");
  if (!process.argv.includes("--reuse-build")) { const b = spawnSync(NPX, [...NPX_PRE, "vite", "build", "--outDir", dist, "--emptyOutDir"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } }); if (b.status) throw new Error("vite build failed: " + (b.stderr || "").slice(-800)); }
  server = spawn(NPX, [...NPX_PRE, "vite", "preview", "--outDir", dist, "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
  server.on("exit", (code) => { if (code && code !== 143 /* our own stop, at the end */) console.log("  FAIL  the preview server stopped (" + code + "): another process may hold port " + PORT); });
  for (let i = 0; i < 120; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 1000)); }
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  fx = await createFixture((m) => console.log(m));
  const me = fx.owner.id, mate = fx.mate.id, g = fx.group.id;
  const skipped = [];
  const stage = async (what, fn) => { try { return await fn(); } catch (e) { skipped.push(what); check(false, "stage " + what, e.message); return null; } };

  // My logs: a year ago today (anniversary), last week with no write-up, and one long ago others can comment on.
  const yr = new Date(); yr.setFullYear(yr.getFullYear() - 1);
  const anniv = await stage("anniversary log", () => add("climb_logs", { user_id: me, route_id: COLCHUCK, date_climbed: yr.toISOString().slice(0, 10), discipline: "alpine", tick_type: "Summit", stars: 4, notes: "A year ago.", trip_report_visibility: "private" }));
  if (anniv) {
    await stage("kudos", () => add("kudos", { giver: mate, receiver: me, climb_log_id: anniv.id, route_name: "Colchuck Glacier" }));
    await stage("comment on my report", () => add("comments", { target_id: "tr_" + anniv.id, user_id: mate, text: "Fixture comment on your report." }));
  }
  await stage("log with no write-up", () => add("climb_logs", { user_id: me, route_id: COLEMAN, date_climbed: day(-4), discipline: "mountaineering", tick_type: "Summit", stars: 4, trip_report_visibility: "private" }));
  await stage("tag to confirm", () => add("climb_logs", { user_id: mate, route_id: COLEMAN, date_climbed: day(-40), discipline: "mountaineering", tick_type: "Summit", stars: 4, partners: [me], trip_report_visibility: "friends" }));
  // The fixture's main crew climbed yesterday (who showed up, how did it go). A second one had nobody else on it: it must NOT ask.
  const solo = await stage("solo crew", () => add("crews", { created_by: me, route_id: STUART, dates: [day(-1)], agreed_date: day(-1), date_forced: true, cap: 3 }));
  if (solo) await fetch(`${SUPABASE_URL}/rest/v1/crew_members?crew_id=eq.${solo.id}`, { method: "PATCH", headers: { ...headers(SVC), "Content-Type": "application/json" }, body: JSON.stringify({ confirmed_at: new Date(Date.now() - 5 * 864e5).toISOString(), joined_at: new Date(Date.now() - 5 * 864e5).toISOString() }) });
  await stage("report about me", () => add("crew_trip_reports", { crew_id: fx.crew.id, trip_crew: fx.crew.id, reporter_id: mate, about_id: me, trip_date: fx.crew.agreed_date, outcome: "late", updated_at: new Date(Date.now() - 8 * 864e5).toISOString() }));
  const soon = await stage("crew tomorrow", () => add("crews", { created_by: mate, route_id: COLCHUCK, dates: [day(1)], agreed_date: day(1), date_forced: true, cap: 3, meet_place: "Lower lot" }));
  if (soon) await stage("seat me tomorrow", () => add("crew_members", { crew_id: soon.id, user_id: me, status: "confirmed", invited_by: mate }));
  if (soon) for (const u of [me, mate]) await stage("ready for tomorrow", () => add("crew_day_acks", { crew_id: soon.id, user_id: u, date: day(1) }));
  await stage("join request", async () => { const own = await add("crews", { created_by: me, route_id: BAKER, dates: [day(12)], cap: 4 }); return add("crew_members", { crew_id: own.id, user_id: mate, status: "pending", invited_by: null }); });
  await stage("vouch", () => add("vouches", { from_id: mate, to_id: me, reason: JSON.stringify({ text: "Solid on the rope", ratings: {} }), trip_crew: fx.crew.id, trip_date: fx.crew.agreed_date, trip_route_id: BAKER }));
  // A target day that passed on an objective with nothing logged.
  await stage("objective", () => add("objectives", { user_id: me, route_id: STUART }));
  await stage("target day", () => add("objective_target_days", { user_id: me, route_id: STUART, target_day: day(-3) }));
  // Groups: events in mine; an invitation to the mate's, and theirs to mine; a decline with a message.
  const ev = await stage("new event", () => add("group_events", { group_id: g, host: mate, title: "Fixture crag day", event_date: day(6), event_time: "09:00" }));
  if (ev) await stage("event invite", () => add("group_event_invites", { event_id: ev.id, invitee: me, invited_by: mate }));
  const ev2 = await stage("event tomorrow", () => add("group_events", { group_id: g, host: mate, title: "Fixture gym night", event_date: day(1), event_time: "18:00" }));
  if (ev2) { await stage("going", () => add("group_event_rsvps", { event_id: ev2.id, user_id: me })); await stage("event message", () => add("comments", { target_id: "ge_" + ev2.id, user_id: mate, text: "Fixture: bring a rope" })); }
  const g2 = await stage("mate's group", () => add("groups", { created_by: mate, name: "Fixture Belay Club", blurb: "x", disciplines: ["sport"], visibility: "private" }));
  if (g2) await stage("group invite", () => add("group_members", { group_id: g2.id, user_id: me, status: "invited", invited_by: mate }));
  await stage("reported post", () => add("group_reports", { group_id: g, target_kind: "member", reported_user: mate, reporter: mate, reason: "Fixture reason" }));
  const own2 = await stage("my second group", () => add("groups", { created_by: me, name: "Fixture Second Club", blurb: "x", disciplines: ["sport"], visibility: "private" }));
  if (own2) await stage("asks to join it", () => add("group_members", { group_id: own2.id, user_id: mate, status: "pending", invited_by: null }));
  const g3 = await stage("a third group", () => add("groups", { created_by: mate, name: "Fixture Closed Club", blurb: "x", disciplines: ["sport"], visibility: "private" }));
  if (g3) await stage("declined request", () => add("group_join_declines", { group_id: g3.id, user_id: me, message: "Fixture: members only for now", declined_by: mate }));
  // Friend accepted: the fixture's connection, answered today. Joined my crew: the mate, after me.
  await fetch(`${SUPABASE_URL}/rest/v1/connections?requester=eq.${me}&addressee=eq.${mate}`, { method: "PATCH", headers: { ...headers(SVC), "Content-Type": "application/json" }, body: JSON.stringify({ responded_at: new Date().toISOString() }) });
  const mine = await stage("my later crew", () => add("crews", { created_by: me, route_id: COLEMAN, dates: [day(15)], cap: 4 }));
  if (mine) await stage("mate joined it", () => add("crew_members", { crew_id: mine.id, user_id: mate, status: "confirmed", invited_by: me, joined_at: new Date(Date.now() + 60000).toISOString() }));
  await stage("a vouch with no climb", () => add("vouches", { from_id: me, to_id: mate, reason: JSON.stringify({ text: "Fixture vouch", ratings: {} }) }));
  // Climbs nobody else has saved or logged (checked 2026-12-24), so no real climber hears about these.
  await stage("objective a friend climbed", async () => { await add("objectives", { user_id: me, route_id: "wa_spinnaker_peak_s_route" }); return add("climb_logs", { user_id: mate, route_id: "wa_spinnaker_peak_s_route", date_climbed: day(-2), discipline: "mountaineering", tick_type: "Summit", stars: 4, notes: "Fixture friend report", trip_report_visibility: "friends" }); });
  await stage("unsent climb, in season", () => add("climb_logs", { user_id: me, route_id: "wa_fantasy_falls", date_climbed: day(-300), discipline: "ice", tick_type: "Turned around", stars: 3, notes: "x", trip_report_visibility: "private" }));
  await stage("conditions on a climb I logged", () => add("climb_logs", { user_id: mate, route_id: "wa_fantasy_falls", date_climbed: day(-3), discipline: "ice", notes: "Fixture conditions", cond_tags: ["Good ice"], trip_report_visibility: "friends" }));
  await stage("notice, route", () => add("user_notices", { user_id: me, kind: "contribution_approved", title: "Fixture: your route edit is live", link: { route: STUART } }));
  await stage("notice, area", () => add("user_notices", { user_id: me, kind: "contribution_approved", title: "Fixture: your area is live", link: { area: "wa_world_wall" } }));
  await stage("notice, group approved", () => add("user_notices", { user_id: me, kind: "group_approved", title: "You’re in Fixture Alpine Club", body: "Your request to join was approved.", link: { group: g } }));
  await stage("notice, event cancelled", () => add("user_notices", { user_id: me, kind: "group_event_cancelled", title: "Cancelled: Fixture picnic", body: "This event is no longer happening.", link: { group: g, date: day(5) } }));
  await stage("notice, safety report", () => add("user_notices", { user_id: me, kind: "safety_report", title: "Fixture: a safety report is waiting", link: { desk: "reports" } }));
  await stage("notice, plain", () => add("user_notices", { user_id: me, kind: "contribution_warning", title: "Fixture: a plain warning", body: "Two edits were turned down. " + "Please check the facts before sending another one. ".repeat(4) + "END OF NOTICE" }));

  // [what, the row's words, the words of the screen it must open]
  const CASES = [
    ["who showed up", /Who showed up for .*North Ridge/i, /How did it go\?[^]*On time[^]*Didn’t show/],
    ["a report about me", /A crewmate marked you/, /Your side[^]*I was there/],
    ["how did it go", /How did .*North Ridge.* go on/, /My crews|Log |report/i],
    ["upcoming climb", /Upcoming climb tomorrow/, /My crews[^]*Colchuck/],
    ["did you climb it", /Did you climb /, /Log it/],
    ["log without a write-up", /haven’t written it up/, /report/i],
    ["anniversary", /1 year ago/, /Completed[^]*Colchuck/i],
    ["kudos", /gave you kudos/, /Robin|robin_/],
    ["comment on my report", /commented on your trip report/, /Fixture comment on your report/],
    ["vouch", /vouched for you/, /Vouches/],
    ["crew invite", /invited you onto their crew/, /Requests[^]*invite/i],
    ["join request", /asked to join your crew/, /Requests[^]*(Accept|asked)/i],
    ["new event", /New event — Fixture crag day/, /Fixture crag day[^]*(Going|RSVP|I’m going)/i],
    ["event invite", /invited you to Fixture crag day/, /Fixture crag day[^]*(Going|RSVP|I’m going)/i],
    ["event tomorrow", /You’re going — Fixture gym night/, /Fixture gym night[^]*going/i],
    ["event message", /in Fixture gym night: Fixture: bring a rope/, /bring a rope/],
    ["group invite", /invited you to join|You’re invited to join/, /Requests[^]*Fixture Belay Club/i],
    ["reported post", /was reported: Fixture reason/, /Fixture Alpine Club[^]*Fixture reason/],
    ["asked to join my group", /asked to join Fixture Second Club/, /Fixture Second Club[^]*Member requests/i],
    ["declined request", /Fixture: members only for now/, /Fixture: members only for now/],
    ["friend accepted", /accepted your friend request/, /robin_[^]*(Overview|Vouches)/],
    ["joined my crew", /joined your .*crew/, /My crews[^]*Coleman/],
    ["vouch to fix", /isn’t showing/, /Vouches you.ve given[^]*robin_/i],
    ["friend on my objective", /one of your objectives/, /Fixture friend report/],
    ["conditions on a logged climb", /reported conditions on Fantasy Falls/, /Fantasy Falls[^]*Reports/],
    ["back in season", /Back in season/, /Fantasy Falls[^]*Overview/],
    ["route notice", /Fixture: your route edit is live/, /North Ridge[^]*(Overview|Plan)/i],
    ["area notice", /Fixture: your area is live/, /World Wall/],
    ["group approved", /You’re in Fixture Alpine Club/, /Fixture Alpine Club[^]*Members[^]*About/],
    ["event cancelled", /Cancelled: Fixture picnic/, /Fixture Alpine Club[^]*UPCOMING EVENTS/i],
    ["fire alert", /Active fire near /, /Overview[^]*Conditions[^]*Safety/],
    ["safety report", /Fixture: a safety report is waiting/, null],
    ["plain notice", /Fixture: a plain warning/, /END OF NOTICE/],
  ];

  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, serviceWorkers: "block" /* or it answers past the fire feed below */ });
  await ctx.addInitScript(({ k, v }) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, v); } catch {} }, { k: STORAGE_KEY, v: JSON.stringify(sessionForStorage(fx.session)) });
  // One fire, a mile from whichever objective is asked about: the feed is real, so on a day with none nothing would be raised.
  await ctx.route(/services3\.arcgis\.com\/.*[?&]distance=/, (route) => {
    const [lng, lat] = new URL(route.request().url()).searchParams.get("geometry").split(",").map(Number);
    return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [lng, lat + 0.015] }, properties: { IrwinID: "fixture-fire", IncidentName: "FIXTURE", IncidentSize: 800, PercentContained: 5, FireDiscoveryDateTime: Date.now() - 864e5 } }] }) });
  });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(120000);
  const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  const bell = async () => { await pg.goto(base, { waitUntil: "domcontentloaded" }); await pg.locator('button[title="Notifications"]').first().click({ timeout: 180000 }); };
  // What the climber can see: the words of whatever is on top in the middle of the screen, else the page.
  const seen = () => pg.evaluate(() => document.body.innerText);
  const panel = pg.getByRole("dialog", { name: "Notifications" });
  await bell(); await panel.getByText(/Who showed up|New event/).first().waitFor({ timeout: 120000 }).catch(() => {});
  await pg.waitForTimeout(6000);
  console.log("\nTHE BELL\n" + (await panel.innerText()).split("\n").filter((l) => l.length > 12).map((l) => "  · " + l).join("\n") + "\n");
  await pg.screenshot({ path: path.join(OUT, "00-bell.png") });
  check(!/Who showed up for .*Stuart/i.test(await panel.innerText()), "a crew nobody else was on does not ask who showed up");

  // Names arrive after the rows do; a row that never picks them up reads "you climbed a route" for good.
  const VAGUE = /you climbed a route|A climber (joined|asked|invited|gave|vouched|commented)|vouch for a climber|“?undefined/;
  for (let t = 0; t < 60 && VAGUE.test(await panel.innerText()); t++) await pg.waitForTimeout(500);
  check(!VAGUE.test(await panel.innerText()), "every row names its climber and climb once loaded", (await panel.innerText()).split("\n").filter((l) => VAGUE.test(l)).join(" | "));

  /* Since 2026-12-26 a tap UNFOLDS the row; the button inside it goes there. A plain notice has no such button. */
  const goThere = async () => { const b = pg.locator("[data-cm-notif-more] button").filter({ hasText: "›" }).first(); if (await b.waitFor({ timeout: 5000 }).then(() => true, () => false)) await b.click(); };
  let n = 0;
  for (const [what, row, want] of CASES.filter((c) => !ONLY || ONLY.split(",").some((o) => c[0].includes(o)))) {
    n++; const shot = path.join(OUT, String(n).padStart(2, "0") + "-" + what.replace(/\W+/g, "-") + ".png");
    try {
      if (n > 1) await bell();
      const r = panel.getByText(row).first();
      if (!(await r.waitFor({ timeout: 60000 }).then(() => true, () => false))) { check(false, `${what}: the row is in the bell`); await pg.screenshot({ path: shot }); continue; }
      const before = errs.length; const popup = want ? null : ctx.waitForEvent("page", { timeout: 60000 }).catch(() => null); await r.click(); await goThere();
      if (!want) { const w = await popup; await w?.waitForURL(/review\.html#reports/, { timeout: 30000 }).catch(() => {}); check(/review\.html#reports$/.test(w?.url() || ""), `${what}: the tap opens the Review desk in its own window`, w ? w.url() : "no window opened"); await w?.close(); continue; }
      let text = "", hit = false;
      for (let t = 0; t < 60 && !hit; t++) { await pg.waitForTimeout(500); text = await seen(); hit = want.test(text) && (/plain notice|declined request/.test(what) || !(await panel.count())); }
      await pg.waitForTimeout(800); await pg.screenshot({ path: shot });
      check(hit, `${what}: the tap opens it`, text.slice(0, 400));
      if (errs.length > before) check(false, `${what}: no page error`, errs.slice(before).join(" | "));
    } catch (e) { check(false, what, e.message); }
  }

  if (!ONLY || ONLY === "home") {
    // The one the owner tapped, all the way: answer it, and the answer is saved.
    await bell(); await panel.getByText(CASES[0][1]).first().click();
    const late = pg.getByRole("button", { name: /^On time — / }).first(); await late.click(); await pg.waitForTimeout(3000);
    const saved = await (await fetch(`${SUPABASE_URL}/rest/v1/crew_trip_reports?trip_crew=eq.${fx.crew.id}&reporter_id=eq.${me}&select=outcome`, { headers: headers(SVC) })).json();
    check(saved.length === 1 && saved[0].outcome === "on_time", "who showed up: tapping On time saves", JSON.stringify(saved));
    // Home's list and the desktop rail go through the same opener.
    await pg.goto(base, { waitUntil: "domcontentloaded" });
    const homeBtn = pg.getByRole("button", { name: /^Notifications,|^Notifications$/ }).last(); await homeBtn.click();
/* Home draws what waits on you, then the first eight of the rest, newest first: tap whichever known kinds are there. */
    await pg.waitForTimeout(6000);
    const page = await seen(); const there = CASES.filter((c) => c[2] && !/plain notice|declined request/.test(c[0]) && c[1].test(page));
    console.log("  Home shows: " + there.map((c) => c[0]).join(", "));
    check(there.length >= 5, "Home lists notifications", there.length + " known kinds");
    for (const [i, c] of there.entries()) {
      if (i) { await pg.goto(base, { waitUntil: "domcontentloaded" }); await homeBtn.click(); }
      await pg.getByText(c[1]).first().click(); await goThere(); let hit = false, text = "";
      for (let t = 0; t < 60 && !hit; t++) { await pg.waitForTimeout(500); text = await seen(); hit = c[2].test(text) && !(await panel.count()); }
      check(hit, "Home, " + c[0] + ": the tap opens it", text.slice(0, 300));
    }
  }
  check(!errs.length, "no page errors on the whole walk", errs.slice(0, 3).join(" | "));
} catch (e) { bad++; console.log("  FAIL  the probe stopped: " + (e && e.stack || e)); }
finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (fx) {
    const users = [fx.owner.id, fx.mate.id];
    for (const t of ["crews", "groups"]) await fetch(`${SUPABASE_URL}/rest/v1/${t}?created_by=in.(${users})`, { method: "DELETE", headers: headers(SVC) }).catch(() => {});
    const left = await fx.cleanup().catch((e) => [e.message]);
    check(!left.length, "the fixture accounts are gone", left.join(", "));
  }
}
console.log(bad ? `\n${bad} of ${ran} failed` : `\nok — ${ran} checks`); process.exit(bad ? 1 : 0);
