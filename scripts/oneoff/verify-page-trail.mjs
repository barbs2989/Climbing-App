#!/usr/bin/env node
// Drives the real app in Chrome at phone width: closing a popup must show the page it was opened from.
// check:page-trail proves the rule; this proves the screens. One made-up climber and the built-in climbs, no database.
//   node scripts/oneoff/verify-page-trail.mjs [shots-dir]
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { build, preview } from "vite";
import { chromium } from "playwright-core";
import base from "../../vite.config.js";

const ANCHOR = "  const prevUidRef=useRef(uid);";
const EXPOSE = "if(typeof window!=='undefined')window.__t={tab,ROUTES,goTab:function(x){goTab(x);},openRoute:function(x){openRoute(x);},openDm:function(x){openDm(x);},goSpecial:function(n){return goSpecial(n);},setTab,setMeTab,setGivenVouches,setCreatedGroups,setOpenGroupId,setProfileModal,setMutualModal,setReport,setNotifOpen,setPastExpand,setFriendsOpen,setGiveVouchWith,setConnectModal,setReportUser,setAboutOpen,setFeedbackOpen};";
const shots = process.argv[2] || null;
// A build, not the dev server: hundreds of unbundled modules took longer to load than the walk itself.
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "page-trail-"));
const config = {
  ...base, configFile: false, logLevel: "error", define: { ...(base.define || {}), "import.meta.env.VITE_USE_DB": '"false"', "import.meta.env.VITE_DEMO_AUTOLOGIN": '"true"' },
  build: { ...(base.build || {}), outDir, emptyOutDir: true, minify: false, sourcemap: false, reportCompressedSize: false },
  preview: { host: "127.0.0.1", port: 5391, strictPort: true },
  plugins: [{ name: "expose", enforce: "pre", transform(code, id) {
    if (!id.endsWith("/ClimbMatch.jsx")) return null;
    if (code.split(ANCHOR).length !== 2) throw new Error("anchor lost");
    return code.replace(ANCHOR, ANCHOR + EXPOSE);
  } }, ...(base.plugins || [])],
};
await build(config);
const server = await preview(config);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errs = [];
let bad = 0;
// One page per scenario, three at a time (a reload races the app's own history step back).
const jobs = [], only = (process.argv[3] || "").toLowerCase(); // [shots-dir] [part of a name]
const step = (name, f) => { if (name.toLowerCase().includes(only)) jobs.push([name, f]); };
const kit = (page, say) => {
const top = () => page.evaluate(() => {
  const el = document.elementFromPoint(195, 400), d = el && el.closest('[role="dialog"]');
  return d ? d.getAttribute("aria-label") : "tab:" + window.__t.tab;
});
const is = async (what, want) => {
  let got; for (let i = 0; i < 20; i++) { await page.waitForTimeout(150); got = await top(); if (want.test(got)) break; }
  const ok = want.test(got); if (!ok) bad++;
  say((ok ? "  ok    " : "  FAIL  ") + what + " -> " + got);
  if (shots) await page.screenshot({ path: shots + "/" + what.replace(/\W+/g, "-").slice(0, 60) + ".png" });
};
const run = (f, a) => page.evaluate(f, a);
const close = (label, name = /^(close|back)/i) => page.getByRole("dialog", { name: label }).last().getByRole("button", { name }).first().click();
const fresh = async () => {
  await page.goto("http://127.0.0.1:5391/Climbing-App/", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => window.__t && document.querySelector("#appscroll"), null, { timeout: 25000 });
  await page.waitForTimeout(700);
  await page.evaluate(() => { window.__who = { id: 9001, name: "Robin Probe", avatar: "", objectiveIds: [], disciplines: ["trad"], vouches: [], badges: [], activity: [], photos: [] }; });
};
const vouched = () => run(() => { const c = window.__who; window.__t.setGivenVouches([{ _targetId: c.id, targetName: c.name, route: "A climb", date: "2026-11-01", ratings: {}, skills: [], text: "Solid." }]); });

  return { page, is, run, close, fresh, vouched };
};

step("the reported case: Vouches you've given, Edit, x", async ({ page, is, run, close, vouched }) => {
  await vouched(); await run(() => { window.__t.goTab("me"); }); await page.waitForTimeout(400); await run(() => window.__t.setMeTab("vouches"));
  await page.getByRole("button", { name: /Vouches you.ve given/ }).click(); await is("the list opens", /Vouches you.ve given/);
  await page.getByRole("button", { name: /^Edit your vouch/ }).click(); await is("the sheet opens over it", /Edit your vouch/);
  await close(/Edit your vouch/); await is("x returns to the list", /Vouches you.ve given/);
  await close(/Vouches you.ve given/); await is("Back returns to Profile", /^tab:me/);
});
for (const how of ["copied", "share sheet"]) step("Menu, Invite a climber, " + how, async ({ page, is, run, close }) => {
  await run((how) => {
    window.__sent = [];
    Object.defineProperty(navigator, "share", { configurable: true, value: how === "copied" ? undefined : (d) => { window.__sent.push(d.text); return Promise.resolve(); } });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (t) => { window.__sent.push(t); return Promise.resolve(); } } });
    window.__t.goTab("me");
  }, how);
  await page.locator('button[aria-label^="Menu"]').first().click(); await is("the Menu opens over Profile, " + how, /^Menu$/);
  await page.getByRole("button", { name: "Invite a climber" }).click(); await page.waitForTimeout(600);
  await is("Invite keeps the Menu, " + how, /^Menu$/);
  await is("the link went out once, " + how + (await run(() => window.__sent.length === 1 && /https?:/.test(window.__sent[0])) ? "" : " NOT SENT"), /^Menu$/);
  if (!(await run(() => window.__sent.length === 1))) throw new Error("invite link not sent exactly once");
  if (how === "copied" && !(await page.getByText(/^Copied/).first().isVisible())) throw new Error("no Copied message over the Menu");
  await page.getByRole("button", { name: "Groups", exact: true }).last().click(); await is("another sign still closes the Menu, " + how, /^tab:groups/);
});
step("the same list from an alert on Home", async ({ page, is, run, close, vouched }) => {
  await vouched(); await run(() => window.__t.goSpecial({ vouchfix: true })); await is("the list opens", /Vouches you.ve given/);
  await page.getByRole("button", { name: /^Edit your vouch/ }).click(); await close(/Edit your vouch/); await is("x returns to the list again", /Vouches you.ve given/);
  await close(/Vouches you.ve given/); await is("Back returns to Home", /^tab:today/);
});
step("Notifications, a profile, Report, and back out", async ({ page, is, run, close, vouched }) => {
  await run(() => window.__t.setNotifOpen(true)); await is("notifications open", /Notifications/);
  await run(() => { window.__t.setNotifOpen(false); window.__t.setProfileModal(window.__who); }); await is("the profile replaces it", /Climber profile/);
  await run(() => { window.__t.setProfileModal(null); window.__t.setReportUser(window.__who); }); await is("the report form replaces that", /Report climber/);
  await close(/Report climber/); await is("x returns to the profile", /Climber profile/);
  await close(/Climber profile/); await is("x returns to notifications", /Notifications/);
  await close(/Notifications/); await is("x returns to where they began", /^tab:today/);
});
step("a climb opened from a profile", async ({ page, is, run, close, vouched }) => {
  await run(() => window.__t.setProfileModal(window.__who)); await is("profile open for the climb", /Climber profile/);
  await run(() => { const r = window.__t.ROUTES[0]; window.__t.setProfileModal(null); window.__t.openRoute(r); }); await is("the climb opens", /^tab:routes/);
  await page.getByRole("button", { name: /^Back/ }).first().click(); await is("the climb's Back returns to the profile", /Climber profile/);
  await close(/Climber profile/); await is("and then to Home", /^tab:today/);
});
step("a chat opened from a profile that came from Friends", async ({ page, is, run, close, vouched }) => {
  await run(() => window.__t.setFriendsOpen(true)); await is("friends open", /Friends/);
  await run(() => { window.__t.setFriendsOpen(false); window.__t.setProfileModal(window.__who); }); await is("a friend's profile", /Climber profile/);
  await run(() => window.__t.openDm(window.__who)); await is("the chat opens", /^tab:crew/);
  await page.getByRole("button", { name: /^Back/ }).first().click(); await is("the chat's Back returns to that profile", /Climber profile/);
  await close(/Climber profile/); await is("and x returns to Friends", /Friends/);
});
step("a group, a member, their climb", async ({ page, is, run, close, vouched }) => {
  await run(() => { const t = window.__t; t.setCreatedGroups([{ id: "g_probe", name: "Probe group", members: 1, desc: "", tags: [], ownerId: 0 }]); t.setTab("groups"); t.setOpenGroupId("g_probe"); }); await is("the group opens", /Probe group/);
  await run(() => window.__t.setProfileModal(window.__who)); await is("a member's profile", /Climber profile/);
  await close(/Climber profile/); await is("x returns to the group", /Probe group/);
  await run(() => window.__t.setProfileModal(window.__who)); await is("the profile again", /Climber profile/);
  await run(() => { const r = window.__t.ROUTES[0]; window.__t.setProfileModal(null); window.__t.openRoute(r); }); await is("the climb is not under the group", /^tab:routes/);
});
step("About us, Send feedback", async ({ page, is, run, close, vouched }) => {
  await run(() => window.__t.setAboutOpen(true)); await is("about opens", /About us/);
  await page.getByRole("button", { name: "Send feedback" }).click(); await is("feedback opens", /Feedback/);
  await close(/Feedback/); await is("x returns to About us", /About us/);
});
step("leaving on purpose reopens nothing", async ({ page, is, run, close, vouched }) => {
  await run(() => window.__t.setNotifOpen(true)); await is("notifications open first", /Notifications/);
  await run(() => { window.__t.setNotifOpen(false); window.__t.setProfileModal(window.__who); }); await is("then a profile", /Climber profile/);
  await run(() => { window.__t.setProfileModal(null); window.__t.goTab("logbook"); }); await is("the Logbook, with nothing over it", /^tab:logbook/);
});

const one = async ([name, f]) => {
  const out = [name], say = (l) => out.push(l);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
  const k = kit(page, say);
  try { await k.fresh(); await f(k); } catch (e) { bad++; say("  FAIL  " + String(e.message).split("\n")[0]); if (shots) await page.screenshot({ path: shots + "/error-" + name.replace(/\W+/g, "-").slice(0, 50) + ".png" }).catch(() => {}); }
  await page.close();
  console.log(out.join("\n"));
};
await one(jobs.shift()); // alone first: it warms the dev server
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); }));
if (errs.length) { bad++; console.log("page errors:", [...new Set(errs)]); }
await browser.close(); await new Promise((r) => { server.httpServer.close(r); server.httpServer.closeAllConnections?.(); });
fs.rmSync(outDir, { recursive: true, force: true });
console.log(bad ? bad + " step(s) failed" : "every ✕ and Back returned to the page it came from");
process.exit(bad ? 1 : 0);
