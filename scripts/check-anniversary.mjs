#!/usr/bin/env node
import { NPX, NPX_PRE } from "./lib/npx.mjs";
// check:anniversary — the climb-anniversary notification still reaches a screen.
//
// #713 revived this feature. It used to map over MY_CLIMBS, a sample list that was always empty,
// so `_anniv` produced [] and no anniversary could EVER fire; being spread into mergedNotifs
// beside four live sources hid it completely, because the notification list worked. It now
// derives from the user's real `logs`.
//
// Nothing rendered it afterwards, and nothing easily could, because the feature is
// DATE-GATED: `_anniv` only fires for a log whose yearly anchor is within two days of today.
// The seed logbook holds one entry dated 2026-05-24, so on ~360 days of the year this
// renders nothing at all -- and every other guard walks the app on one of those days. A
// feature that is invisible to your guards 98% of the time is a feature that will break
// silently and stay broken for a year.
//
// scripts/anniversary.config.mjs signs the browser in as a probe account whose climb_logs hold
// one ascent dated exactly one year ago today, and this asserts the notification renders. It
// goes through the ACCOUNT, not the seed logbook, because since #2789 a guest's alerts are
// empty by design -- that is what turned this red with the feature intact.
//
//   npm run check:anniversary
//   npm run check:anniversary -- --dump out.json
//
// What a pass means, precisely: with a qualifying log present, the anniversary notification
// is composed and reaches the notifications surface with its text intact. It does NOT prove
// the date arithmetic is right for every calendar case -- the probe sits one year back to the
// day, which is the easy case. It proves the path from `logs` to the screen is not severed,
// which is the failure that actually shipped.

import { settledText } from "./lib/render-settle.mjs";
import { oneYearAgoISO, probeRow, PROBE_UID } from "./anniversary.config.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const argOf = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const DUMP = argOf("--dump");
const PORT = 5310;
const CHROME_ONLY = 90; // the wordmark + nav labels, and nothing else

// The two surfaces that render mergedNotifs: the notifications panel and Home's alerts
// dropdown. Checking both is the point -- #713's defect was invisible precisely because the
// list around it worked, so "some notification surface rendered" is not the question.
const SURFACES = [
  { label: "notifications panel", qs: "?zt=me&z=notifOpen", tabs: ["me", "today", "crew", "logbook"] },
  { label: "Home alerts dropdown", qs: "?zt=today&z=alertsOpen", tabs: ["today"] },
];

// The stable halves of the composed string. The middle names the route, which resolves
// differently on seed vs USE_DB (routeById may not find a seed id in the DB catalog, and the
// text then falls back to "a route") -- asserting on it would make this red for a reason that
// is not this feature's fault. The tail proves the WHOLE string composed, not a truncation.
const HEAD = "1 year ago today you climbed";
const TAIL = "Relive it or log this year’s send.";

const fails = [];
const fail = (where, msg) => fails.push(`${where}: ${msg}`);
const log = (...a) => console.log(...a);

// Browserless self-tests of the pure helpers the scaffold depends on. They run here, in
// the guard CI executes, because they have failure modes that produce a WRONG PROBE rather
// than an error -- and a wrong probe fails the browser assertions below, sending whoever
// reads it hunting for a bug in the anniversary feature that does not exist.
//
// The calendar cases are what a single run cannot cover: the browser half only ever exercises
// whatever today happens to be.
function selfTest() {
  for (const [now, want] of [
    ["2026-01-01T00:30:00", "2025-01-01"],
    ["2026-12-31T23:30:00", "2025-12-31"],
    ["2026-03-01T12:00:00", "2025-03-01"],
    // A leap day one year back does not exist. "2027-02-29T12:00:00" parses to Mar 1, one day
    // off, which the +/-2 day gate still catches -- so this is deliberately NOT special-cased,
    // and this case pins that reasoning rather than leaving it as a comment.
    ["2028-02-29T12:00:00", "2027-02-29"],
  ]) {
    const got = oneYearAgoISO(new Date(now));
    if (got !== want) fail("self-test", `oneYearAgoISO(${now}) returned ${got}, expected ${want} — the injected probe would carry the wrong date`);
  }
  // The probe row must belong to the probe account and carry the date it is given: a row
  // with another user_id is still hydrated, but it no longer describes the account it claims.
  const r = probeRow("2025-10-25");
  if (r.date_climbed !== "2025-10-25" || r.user_id !== PROBE_UID) fail("self-test", "probeRow did not carry the date and the probe uid it was given — the injected row would not belong to the probe account on the probe day");
}
selfTest();
if (fails.length) {
  console.error("\ncheck:anniversary — the scaffold's own helpers are wrong, so the probe would be invalid:\n");
  for (const f of fails) console.error("  " + f);
  console.error("");
  process.exit(1);
}

async function waitForServer(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.ok) return true; } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

async function claimPort(start, span = 40) {
  for (let p = start; p < start + span; p++) {
    const free = await new Promise((resolve) => {
      const probe = net.createServer();
      probe.once("error", () => resolve(false));
      probe.once("listening", () => probe.close(() => resolve(true)));
      probe.listen(p, "127.0.0.1");
    });
    if (free) return p;
  }
  return null;
}

const port = await claimPort(PORT);
if (port === null) { console.error(`no free port in ${PORT}-${PORT + 39}`); process.exit(1); }
if (port !== PORT) log(`port ${PORT} is in use by another process — using ${port} instead`);
const base = `http://127.0.0.1:${port}/Climbing-App/`;
log(`starting dev server on ${port}, with a log dated ${oneYearAgoISO()}...`);
const server = spawn(NPX,
  [...NPX_PRE, "vite", "--config", "scripts/anniversary.config.mjs", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
  { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"], detached: true, env: { ...process.env, VITE_DEMO_AUTOLOGIN: "true" } }
);
let died = false;
server.on("exit", () => { died = true; });
let stopped = false;
const stopServer = () => {
  if (stopped) return;
  stopped = true;
  try { process.kill(-server.pid, "SIGTERM"); } catch { try { server.kill(); } catch {} }
};
process.on("exit", stopServer);
process.on("SIGINT", () => { stopServer(); process.exit(130); });
process.on("SIGTERM", () => { stopServer(); process.exit(143); });
process.on("uncaughtException", (e) => { console.error(e); stopServer(); process.exit(1); });
if (!(await waitForServer(base)) || died) {
  console.error(died ? "the dev server exited during startup — port taken, or the scaffold failed to apply" : "dev server never came up");
  stopServer(); process.exit(1);
}
await fetch(base + "ClimbMatch.jsx").catch(() => {});

let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
} catch (e) {
  console.error("could not launch Google Chrome: " + String(e.message).split("\n")[0]);
  console.error("playwright-core downloads no browser of its own — install Chrome, or run this on a runner image that has it.");
  stopServer();
  process.exit(1);
}
const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
page.setDefaultNavigationTimeout(120000);
page.setDefaultTimeout(30000);
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));

async function load(qs) {
  if (died) {
    console.error("\nthe dev server exited part-way through — nothing after that point was checked.");
    stopServer();
    process.exit(1);
  }
  await page.goto(base + qs, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForFunction(() => window.__overlaysReady === true, null, { timeout: 60000 }).catch(() => {});
  await settledText(page, { min: CHROME_ONLY, timeout: 45000 });
  await page.waitForTimeout(1200);
  return await page.innerText("body").catch(() => "");
}

log("warming the dev server...");
const warm = await load("?zt=today");
// A blank app makes every assertion below fail for the wrong reason, and a reader would
// chase a feature bug that does not exist. index.html's boot placeholder mirrors the real
// nav, so "the nav is present" proves nothing -- only content beyond the shell does.
if (warm.replace(/\s+/g, " ").trim().length <= CHROME_ONLY) {
  console.error(`\nthe app rendered only its shell (${warm.trim().length} chars) — the scaffold did not apply, or`);
  console.error("the bundle failed to compile. Nothing below would be evidence about the anniversary feed.");
  stopServer();
  process.exit(1);
}

const dump = {};
const logsState = {}; // per surface: had the account's climb_logs read answered? "data" | "error" | "pending"
let found = 0;
const pendingOnly = []; // surfaces that failed with their climb_logs read still unanswered
// One pass over a surface's tabs. Returns the text it ended on.
async function readSurface(s) {
  let text = "";
  // Some overlays are scoped to one screen, so opening them from the wrong tab renders
  // nothing and the check would read a bare tab. Take the first tab where the text appears.
  for (const [i, t] of s.tabs.entries()) {
    text = await load(s.qs.replace(/zt=[a-z]+/, "zt=" + t));
    // The signed-in climb_logs fetch can land after the page "settles" on a slow CI runner,
    // so a fixed pause read the panel before `_anniv` had a log to map (red on #3264/#3265/
    // #3267 while the dropdown, read second, passed). Wait for the line itself; a severed
    // path still fails, only later. The first tab gets the long wait -- by then the fetch has
    // either landed or is not coming, so the remaining tabs need only a short one.
    if (!text.includes(HEAD)) {
      // The probe row is prepended only once the account's own climb_logs read has answered
      // (anniversary.config.mjs), and that is a real read of the production database. Wait for
      // IT first: a 20s wait for the line was still red on a slow read (2026-11-14, and several
      // times that week), with a message that blamed the feed.
      if (i === 0) await page.waitForFunction(() => window.__annivLogsQ && window.__annivLogsQ !== "pending", null, { timeout: 60000 }).catch(() => {});
      await page.waitForFunction((h) => document.body.innerText.includes(h), HEAD, { timeout: i === 0 ? 20000 : 3000 }).catch(() => {});
      text = await page.innerText("body").catch(() => text);
    }
    if (text.includes(HEAD)) break;
  }
  // Since #4906 (2026-12-26) a row shows the first clause and a tap unfolds the rest, so tap it and read again.
  if (text.includes(HEAD) && !text.includes(TAIL)) {
    await page.getByText(HEAD).first().click({ timeout: 10000 }).catch(() => {});
    await page.waitForFunction((t) => document.body.innerText.includes(t), TAIL, { timeout: 10000 }).catch(() => {});
    text = await page.innerText("body").catch(() => text);
  }
  return text;
}
for (const s of SURFACES) {
  let text = await readSurface(s);
  logsState[s.label] = await page.evaluate(() => window.__annivLogsQ || "unset").catch(() => "unknown");
  // ONE FRESH TRY WHEN THE READ NEVER ANSWERED. Each surface is a new page load, so each waits on
  // its own read of the production database; on 2026-12-09 the panel's answered and the dropdown's
  // did not inside 80s, twice running, with the feed intact (green locally on the same commit, and
  // on the third attempt). A severed path is not helped by this: its read ANSWERS and the line is
  // still missing, so it is never "pending" and never retried.
  if (!text.includes(HEAD) && logsState[s.label] === "pending") {
    log(`  ${s.label}: the climb_logs read had not answered — loading it once more`);
    text = await readSurface(s);
    logsState[s.label] = await page.evaluate(() => window.__annivLogsQ || "unset").catch(() => "unknown");
  }
  dump[s.label] = text;
  const hasHead = text.includes(HEAD);
  const hasTail = text.includes(TAIL);
  if (hasHead && hasTail) { found++; log(`  ${s.label}: ok — the anniversary notification rendered`); continue; }
  if (hasHead && !hasTail) {
    fail(s.label, `the anniversary line begins but is missing its tail ${JSON.stringify(TAIL)} — the composed string was cut short`);
    continue;
  }
  if (logsState[s.label] === "pending") pendingOnly.push(s.label);
  fail(s.label, `no anniversary notification, with a log dated exactly one year ago today. Expected a line containing ${JSON.stringify(HEAD)}. (The account's climb_logs read was "${logsState[s.label]}" when this was read.)`);
}

if (pageErrors.length) fail("page", `uncaught error(s): ${[...new Set(pageErrors)].join(" | ")}`);

if (DUMP) { fs.writeFileSync(DUMP, JSON.stringify(dump, null, 1)); log(`\nwrote ${DUMP}`); }

await browser.close();
stopServer();

// EVERY failure is a surface whose read never answered (after a second try): that is one failure,
// and it is the database's. It used to need NOTHING to have rendered, so one surface answering and
// the other not was reported as a severed feed (2026-12-09, twice). Said in the words ci-db-inconclusive.mjs knows, so CI asks the database before it
// calls this a finding: a slow project makes the run inconclusive, a healthy one keeps it red (a
// read that hangs against a healthy database is the app's).
if (fails.length && pendingOnly.length === fails.length) {
  console.error(`\ncheck:anniversary FAILED (1): the signed-in query never resolved — the probe account's climb_logs read did not answer within 60s, twice, on ${pendingOnly.join(" and ")}, so the probe row never reached the hydration there.`);
  console.error("Nothing above is evidence about the anniversary feed on that surface. Re-run once the database answers.\n");
  process.exit(1);
}

if (fails.length) {
  console.error(`\ncheck:anniversary: ${fails.length} problem(s):\n`);
  for (const f of fails) console.error("  " + f);
  console.error(`
The browser was signed in as a probe account whose climb_logs held one ascent dated exactly
one year ago today, so \`_anniv\` should have produced a notification. If it did not, the
path climb_logs -> \`logs\` -> \`_anniv\` -> \`mergedNotifs\` -> the screen is severed --
which is what #713 fixed and this exists to hold.

Check that the climb_logs hydration still fills \`logs\`, that \`_anniv\` still maps over
\`logs\` (not a sample list), and that its result is still spread into
\`mergedNotifs\` for a signed-in account. This needs a USE_DB build (VITE_SUPABASE_URL,
VITE_SUPABASE_ANON_KEY, VITE_USE_DB=true): without a backend there is no account to sign in.
`);
  process.exit(1);
}

log(`\ncheck:anniversary: ok — the anniversary notification renders on ${found} of ${SURFACES.length} surfaces that show mergedNotifs.\n`);
process.exit(0);
