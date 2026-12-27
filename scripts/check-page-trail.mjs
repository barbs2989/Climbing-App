#!/usr/bin/env node
// check:page-trail — closing a popup returns to the page it was opened from (lib/pageTrail.js).
//
// Owner's note, 2026-12-23: "After you x out of vouching for someone it automatically goes to my profile
// page ... it should go back to the page you were already on." A control inside one popup closed it and
// opened the next, so the next one's ✕ landed on the tab underneath.
//
// 1. Walks stepTrail(), the rule itself, through the sequences that matter: a swap comes back, a chain comes
//    back one page at a time, a cover hands its way back on, and any move elsewhere forgets everything.
// 2. Reads the wiring: App hands the hook its popups, a climb's and a chat's Back reopen what they were
//    opened from, and no handler has gone back to closing the page under a sheet that opens OVER it.
//
// 3. Menu > Invite a climber only shares a link, so the Menu stays open under it (owner note, 2026-12-24).
//
// CANNOT SEE: a popup held in a component's own state (App's list is all the hook knows), or whether the
// reopened page is scrolled where it was (it opens at its top).

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { stepTrail, canReopenPage } from "../lib/pageTrail.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (f) => fs.readFileSync(ROOT + f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const fail = [];
const PAGES = new Set(["past", "profile", "group", "notif", "report"]);

// A tiny App: `open` is { name: id }; each call is one render, and what the hook reopens is applied and
// rendered again, as React would.
function app({ ok = () => true } = {}) {
  let prev = null, stack = [], open = {}, where = "crew", revs = {};
  const NAMES = ["past", "profile", "group", "notif", "report", "vouch", "connect", "log"];
  const render = (incoming = null) => {
    const now = { where, ids: {}, values: {}, revs: { ...revs } };
    for (const n of NAMES) { now.ids[n] = open[n] ?? null; now.values[n] = open[n] ?? null; }
    const r = stepTrail({ prev, now, stack, incoming, isPage: (n) => PAGES.has(n), canReopen: (b) => b.rev === revs[b.name] && ok(b) });
    prev = now; stack = r.stack;
    if (r.reopen.length) { for (const b of r.reopen) open[b.name] = b.value; render(); }
  };
  render();
  const api = {
    set(change, to) { for (const k of Object.keys(change)) { if (change[k] == null) delete open[k]; else open[k] = change[k]; } if (to) where = to; render(); return api; },
    rev(n, v) { revs = { ...revs, [n]: v }; return api; },
    get open() { return Object.keys(open).sort().map((k) => k + ":" + open[k]).join(",") || "nothing"; },
  };
  return api;
}
const eq = (what, got, want) => { if (got !== want) fail.push(`${what}: expected ${want}, got ${got}`); };

eq("a page that closed for a sheet comes back", app().set({ past: 1 }).set({ past: null, vouch: 1 }).set({ vouch: null }).open, "past:1");
eq("a popup opened over nothing just closes", app().set({ profile: 1 }).set({ profile: null }).open, "nothing");
eq("a sheet stacked over an open page leaves it open", app().set({ profile: 1 }).set({ vouch: 1 }).set({ vouch: null }).open, "profile:1");
{
  const a = app().set({ notif: 1 }).set({ notif: null, profile: 1 }).set({ profile: null, connect: 1 }).set({ connect: null });
  eq("a chain comes back one page at a time", a.open, "profile:1");
  eq("...and then the first page", a.set({ profile: null }).open, "notif:1");
}
eq("one climber's profile swapped for another's comes back to the first", app().set({ profile: 1 }).set({ profile: 2 }).set({ profile: null }).open, "profile:1");
eq("a cover that opens another cover hands its way back on", app().set({ past: 1 }).set({ past: null, vouch: 1 }).set({ vouch: null, log: 1 }).set({ log: null }).open, "past:1");
eq("moving somewhere else forgets the trail", app().set({ past: 1 }).set({ past: null, profile: 1 }).set({ profile: null }, "routes").open, "nothing");
eq("...and it stays forgotten", app().set({ past: 1 }).set({ past: null, profile: 1 }).set({}, "routes").set({ profile: null }).open, "nothing");
eq("a refused page is skipped for the one before it", (() => { let blocked = false; const a = app({ ok: (b) => !(b.name === "profile" && blocked) }).set({ notif: 1 }).set({ notif: null, profile: 1 }).set({ profile: null, connect: 1 }); blocked = true; return a.set({ connect: null }).open; })(), "notif:1");
eq("a page whose copy is out of date is not reopened", app().rev("report", "a").set({ report: 1 }).set({ report: null, log: 1 }).rev("report", "b").set({ log: null }).open, "nothing");
eq("the same page is still reopened when nothing changed", app().rev("report", "a").set({ report: 1 }).set({ report: null, log: 1 }).set({ log: null }).open, "report:1");

// The REAL reopen rule, with the page already closed (value null), as App has it when the question is asked. The stub
// above keeps a closed page's rev; App cannot, and a rev read off the open page never matched (2026-12-26: a trip
// report was not reopened after the profile opened from it was closed).
{ const logsNow = ["log"], report = { _idx: 0 }, other = { id: "r9" };
  const pages = (logs) => ({ report: { value: null, rev: (v) => (v._idx != null ? logs : null) } });
  eq("a closed page is reopened by the real rule (your own report)", String(canReopenPage(pages(logsNow), { name: "report", value: report, rev: logsNow })), "true");
  eq("a closed page is reopened by the real rule (someone else's report)", String(canReopenPage(pages(logsNow), { name: "report", value: other, rev: null })), "true");
  eq("...and not once its copy is out of date", String(canReopenPage(pages(["log", "edited"]), { name: "report", value: report, rev: logsNow })), "false"); }

const A = read("ClimbMatch.jsx");
const need = (src, re, why) => { if (!re.test(src)) fail.push(why); };
need(A, /report:\{value:report,set:setReport,rev:function\(v\)/, "the trip report's rev is no longer worked out from the stored report, so a closed report is never reopened");
need(A, /pageTrail=usePageTrail\(\{where:\[/, "ClimbMatch.jsx no longer calls usePageTrail");
for (const n of ["group", "event", "calendar", "friends", "pastCrews", "sharedList", "contributions", "manageAreas", "myAreas", "conditions", "about", "vouchesGiven", "notifications", "profile", "resume", "mutual", "report"])
  need(A, new RegExp(`[{,]${n}:\\{value:`), `usePageTrail no longer knows the "${n}" popup, so closing what it opens lands on the tab underneath`);
need(A, /_routePages\.current\.push\(pageTrail\.snapshot\(\)\)/, "openRoute no longer remembers the popup a climb was opened from");
need(A, /const _pages=_routePages\.current\.pop\(\)[\s\S]{0,900}pageTrail\.reopen\(_pages\)/, "a climb's Back no longer reopens the popup it was opened from");
need(A, /setMsgBackOverlay\(opts\.fromInbox\?null:_pages\)/, "openDm no longer remembers the popup a chat was opened from");
need(read("src/components/DirectChatScreen.tsx"), /setTab\(msgBack\);reopenPages\(msgBackOverlay\)/, "a chat's Back no longer reopens the popup it was opened from");
// The case that was reported: these sheets draw OVER the page, so the page must not be closed first.
for (const [f, re] of [
  ["src/components/MeTab.tsx", /setVouchesGivenOpen\(false\);(?:setGiveVouchWith|openAppeal)\(/],
  ["src/components/CrewListView.tsx", /setPastExpand\(false\);\s*setGiveVouchWith\(/],
  ["src/components/TopoSection.tsx", /setViewerIdx\(null\);(?:openContentReport|openAppeal|setDrawFor)\(/],
  ["src/components/GroupMembersTab.tsx", /setOpenGroupId\(null\)/],
]) if (re.test(read(f))) fail.push(`${f} closes the page before opening a sheet that draws over it, so ✕ on the sheet does not return to it`);

// A Menu sign closes the Menu before it acts; one that opens no page must not, or you land on the tab underneath.
need(read("src/components/AppMenu.tsx"), /"Invite a climber",open\.inviteClimber,0,true\]/, "Menu > Invite a climber no longer keeps the Menu open, so it lands on the tab underneath");
need(read("src/components/MenuSignposts.tsx"), /onClick=\{t\[4\] \? t\[2\] : go\(t\[2\]\)\}/, "MenuSignposts no longer leaves the Menu open for a sign marked to stay");

if (fail.length) { console.error("check:page-trail FAILED:\n" + fail.map((f) => "  - " + f).join("\n")); process.exit(1); }
console.log("check:page-trail OK — 12 sequences return to the page they started from; a climb's and a chat's Back reopen it too");
