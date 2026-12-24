#!/usr/bin/env node
// Drives the real app in Chrome at phone width: closing a popup must show the page it was opened from.
// check:page-trail proves the rule; this proves the screens. Seed people and climbs only, no database.
//   node scripts/oneoff/verify-page-trail.mjs [shots-dir]
import { createServer } from "vite";
import { chromium } from "playwright-core";
import base from "../../vite.config.js";

const ANCHOR = "  const prevUidRef=useRef(uid);";
const EXPOSE = "if(typeof window!=='undefined')window.__t={tab,CLIMBERS,ROUTES,goTab:function(x){goTab(x);},openRoute:function(x){openRoute(x);},openDm:function(x){openDm(x);},goSpecial:function(n){return goSpecial(n);},setTab,setMeTab,setGivenVouches,setCreatedGroups,setOpenGroupId,setProfileModal,setMutualModal,setReport,setNotifOpen,setPastExpand,setFriendsOpen,setGiveVouchWith,setConnectModal,setReportUser,setAboutOpen,setFeedbackOpen};";
const shots = process.argv[2] || null;
const server = await createServer({
  ...base, configFile: false, logLevel: "error", define: { ...(base.define || {}), "import.meta.env.VITE_USE_DB": '"false"', "import.meta.env.VITE_DEMO_AUTOLOGIN": '"true"' },
  server: { host: "127.0.0.1", port: 5391 },
  plugins: [{ name: "expose", enforce: "pre", transform(code, id) {
    if (!id.endsWith("/ClimbMatch.jsx")) return null;
    if (code.split(ANCHOR).length !== 2) throw new Error("anchor lost");
    return code.replace(ANCHOR, ANCHOR + EXPOSE);
  } }, ...(base.plugins || [])],
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.setDefaultTimeout(15000);
const errs = []; page.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
let bad = 0;
const top = () => page.evaluate(() => {
  const el = document.elementFromPoint(195, 400), d = el && el.closest('[role="dialog"]');
  return d ? d.getAttribute("aria-label") : "tab:" + window.__t.tab;
});
const is = async (what, want) => {
  let got; for (let i = 0; i < 20; i++) { await page.waitForTimeout(150); got = await top(); if (want.test(got)) break; }
  const ok = want.test(got); if (!ok) bad++;
  console.log((ok ? "  ok    " : "  FAIL  ") + what + " -> " + got);
  if (shots) await page.screenshot({ path: shots + "/" + what.replace(/\W+/g, "-").slice(0, 60) + ".png" });
};
const run = (f, a) => page.evaluate(f, a);
const close = (label, name = /^(close|back)/i) => page.getByRole("dialog", { name: label }).last().getByRole("button", { name }).first().click();
const fresh = async () => {
  await page.goto("http://127.0.0.1:5391/Climbing-App/", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => { if (/This screen hit a bug/.test(document.body.innerText)) throw new Error(document.body.innerText); return true; });
  await page.waitForFunction(() => window.__t && document.querySelector("#appscroll"), null, { timeout: 25000 });
  await page.waitForTimeout(1200);
};
const step = async (name, f) => { console.log(name); try { await fresh(); await f(); } catch (e) { bad++; console.log("  FAIL  " + String(e.message).split("\n")[0]); if (shots) await page.screenshot({ path: shots + "/error-" + name.replace(/\W+/g, "-").slice(0, 50) + ".png" }); } };
const vouched = () => run(() => { const c = window.__t.CLIMBERS[0]; window.__t.setGivenVouches([{ _targetId: c.id, targetName: c.name, route: "A climb", date: "2026-11-01", ratings: {}, skills: [], text: "Solid." }]); });

await step("the reported case: Vouches you've given, Edit, x", async () => {
  await vouched(); await run(() => { window.__t.goTab("me"); }); await page.waitForTimeout(400); await run(() => window.__t.setMeTab("vouches"));
  await page.getByRole("button", { name: /Vouches you.ve given/ }).click(); await is("the list opens", /Vouches you.ve given/);
  await page.getByRole("button", { name: /^Edit your vouch/ }).click(); await is("the sheet opens over it", /Edit your vouch/);
  await close(/Edit your vouch/); await is("x returns to the list", /Vouches you.ve given/);
  await close(/Vouches you.ve given/); await is("Back returns to Profile", /^tab:me/);
});
await step("the same list from an alert on Home", async () => {
  await vouched(); await run(() => window.__t.goSpecial({ vouchfix: true })); await is("the list opens", /Vouches you.ve given/);
  await page.getByRole("button", { name: /^Edit your vouch/ }).click(); await close(/Edit your vouch/); await is("x returns to the list again", /Vouches you.ve given/);
  await close(/Vouches you.ve given/); await is("Back returns to Home", /^tab:today/);
});
await step("Notifications, a profile, Report, and back out", async () => {
  await run(() => window.__t.setNotifOpen(true)); await is("notifications open", /Notifications/);
  await run(() => { window.__t.setNotifOpen(false); window.__t.setProfileModal(window.__t.CLIMBERS[0]); }); await is("the profile replaces it", /Climber profile/);
  await run(() => { window.__t.setProfileModal(null); window.__t.setReportUser(window.__t.CLIMBERS[0]); }); await is("the report form replaces that", /Report climber/);
  await close(/Report climber/); await is("x returns to the profile", /Climber profile/);
  await close(/Climber profile/); await is("x returns to notifications", /Notifications/);
  await close(/Notifications/); await is("x returns to where they began", /^tab:today/);
});
await step("a climb opened from a profile", async () => {
  await run(() => window.__t.setProfileModal(window.__t.CLIMBERS[0])); await is("profile open for the climb", /Climber profile/);
  await run(() => { const r = window.__t.ROUTES[0]; window.__t.setProfileModal(null); window.__t.openRoute(r); }); await is("the climb opens", /^tab:routes/);
  await page.getByRole("button", { name: /^Back/ }).first().click(); await is("the climb's Back returns to the profile", /Climber profile/);
  await close(/Climber profile/); await is("and then to Home", /^tab:today/);
});
await step("a chat opened from a profile that came from Friends", async () => {
  await run(() => window.__t.setFriendsOpen(true)); await is("friends open", /Friends/);
  await run(() => { window.__t.setFriendsOpen(false); window.__t.setProfileModal(window.__t.CLIMBERS[0]); }); await is("a friend's profile", /Climber profile/);
  await run(() => window.__t.openDm(window.__t.CLIMBERS[0])); await is("the chat opens", /^tab:crew/);
  await page.getByRole("button", { name: /^Back/ }).first().click(); await is("the chat's Back returns to that profile", /Climber profile/);
  await close(/Climber profile/); await is("and x returns to Friends", /Friends/);
});
await step("a group, a member, their climb", async () => {
  await run(() => { const t = window.__t; t.setCreatedGroups([{ id: "g_probe", name: "Probe group", members: 1, desc: "", tags: [], ownerId: 0 }]); t.setTab("groups"); t.setOpenGroupId("g_probe"); }); await is("the group opens", /Probe group/);
  await run(() => window.__t.setProfileModal(window.__t.CLIMBERS[0])); await is("a member's profile", /Climber profile/);
  await close(/Climber profile/); await is("x returns to the group", /Probe group/);
  await run(() => window.__t.setProfileModal(window.__t.CLIMBERS[0])); await is("the profile again", /Climber profile/);
  await run(() => { const r = window.__t.ROUTES[0]; window.__t.setProfileModal(null); window.__t.openRoute(r); }); await is("the climb is not under the group", /^tab:routes/);
});
await step("About us, Send feedback", async () => {
  await run(() => window.__t.setAboutOpen(true)); await is("about opens", /About us/);
  await page.getByRole("button", { name: "Send feedback" }).click(); await is("feedback opens", /Feedback/);
  await close(/Feedback/); await is("x returns to About us", /About us/);
});
await step("leaving on purpose reopens nothing", async () => {
  await run(() => window.__t.setNotifOpen(true)); await is("notifications open first", /Notifications/);
  await run(() => { window.__t.setNotifOpen(false); window.__t.setProfileModal(window.__t.CLIMBERS[0]); }); await is("then a profile", /Climber profile/);
  await run(() => { window.__t.setProfileModal(null); window.__t.goTab("logbook"); }); await is("the Logbook, with nothing over it", /^tab:logbook/);
});
if (errs.length) { bad++; console.log("page errors:", [...new Set(errs)]); }
await browser.close(); await server.close();
console.log(bad ? bad + " step(s) failed" : "every ✕ and Back returned to the page it came from");
process.exit(bad ? 1 : 0);
