#!/usr/bin/env node
import { NPX, NPX_PRE } from "./lib/npx.mjs";
import { pressDismiss } from "./lib/press-dismiss.mjs";
// Walks the app as a REAL, SIGNED-IN account that already owns things.
//
// Why this exists. The two checks either side of it cannot reach this state:
//
//   check:ui    walks the SEEDED demo, logged out, with VITE_DEMO_AUTOLOGIN forced on.
//               Every id it ever resolves is a seed integer.
//   check:zero  walks a brand-new account with every count zero. Nothing to resolve.
//
// The gap between them is an account whose data is real and whose id is a uuid, and
// that gap has shipped bugs twice, both times with every other guard green:
//
//   #569  the crew roster resolved members against the seed CLIMBERS array, so a real
//         member matched nothing and was dropped by filter(Boolean) -- a crew with
//         people in it rendered "You + 0 climbers", and since the name chips are what
//         open a profile, there was no way to reach a crew-mate at all.
//   #680  group management compared ownerId against the seed id 0, so the owner of a
//         DB-backed group saw no controls at all, and uuid members rendered an empty
//         roster underneath.
//
// Same shape both times: seed-id logic meeting a uuid. It is invisible to a walk whose
// ids are all seeds, and invisible to a walk whose lists are all empty.
//
// #569 also carried a TDZ crash -- a useMemo calling isDbId, declared further down the
// component -- that blanked the crew chat with "Cannot access before initialization".
// check:refs and check:hooks both stayed green: the identifier IS bound, just not yet.
// Only rendering the screen catches it, and only an account with a populated crew
// renders that screen.
//
// It then opens EVERY overlay the app declares with that account signed in. check:zero
// opens the same set at zero, where the failure is a dangling label or a dead end; here
// they have real people behind them, which is where a seed id meeting a uuid surfaces.
// The list is discovered from the source (scripts/lib/overlay-scaffold.mjs), so a modal
// added tomorrow is walked without anyone registering it.
//
// Opening by name reaches some overlays the UI would not currently offer. Before treating
// one as a bug, check the setter's call sites -- an overlay no user can reach is a
// different finding from one that renders wrong.
//
//   npm run check:signed-in
//   npm run check:signed-in -- --dump out.json   # per-screen text, for A/B diffing
//   npm run check:signed-in -- --keep            # leave the fixture accounts behind
//
// Requires the service key (it creates and destroys two real accounts) and USE_DB env.
// Not wired into `npm run build` or CI, for the reasons check:ui and check:zero are not,
// plus one of its own: CI has no service key, and it should not have one.
//
// NOTE ON WHAT THIS DOES NOT PROVE. Setup runs with the service key, which BYPASSES RLS.
// So a row existing here is not evidence any policy would have allowed a user to create
// it. This check answers "does the screen render correctly for a real account", never
// "is the policy right" -- that needs real-JWT probes, which live separately.

import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createFixture, sessionForStorage, STORAGE_KEY } from "./lib/ui-fixture.mjs";
import { durableFixture, durableCredsPresent } from "./lib/durable-fixture.mjs";
import { NEEDS_EXTRA_STATE, assertKnownOverlays } from "./lib/overlay-scaffold.mjs";
import { settledText, looksLikeSpinner } from "./lib/render-settle.mjs";
import { MENU_SCREENS, openFromMenu, tapMenuItem } from "./lib/menu-screens.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const argOf = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const DUMP = argOf("--dump");
const KEEP = argv.includes("--keep");
const PORT = 5270;

const envFile = (f) => { try { return fs.readFileSync(path.join(ROOT, f), "utf8"); } catch { return ""; } };
const envText = envFile(".env") + "\n" + envFile(".env.local");
const envVal = (k) => process.env[k] ?? (envText.match(new RegExp("^\\s*" + k + "\\s*=\\s*(\\S+)", "m")) || [])[1];

// Without DB env the app serves seed data and there is no such thing as a real session,
// so every assertion below would be meaningless. Say so instead of walking a seed app
// and reporting green -- a check that passes when it could not possibly have run is
// worse than no check.
if (!(envVal("VITE_USE_DB") === "true" && envVal("VITE_SUPABASE_URL") && envVal("VITE_SUPABASE_ANON_KEY"))) {
  console.error("check:signed-in needs VITE_USE_DB=true plus Supabase url/anon key — without them there is no signed-in path to walk.");
  process.exit(1);
}

const FORBIDDEN = [
  [/\bNaN\b/, "NaN leaked into copy"],
  [/\[object Object\]/, "an object was used where a string was expected"],
  [/\bundefined\b/, "the literal 'undefined' rendered as text"],
  [/(^|[\s·:>(])null([\s·:<),.]|$)/, "the literal 'null' rendered as text"],
  [/\bInfinity\b/, "Infinity leaked into copy"],
  // The #569 signature, kept verbatim: a populated crew reporting an empty roster.
  [/You \+ 0 climbers/, "a crew with real members rendered an empty roster (the #569 shape)"],
  // Every member of the fixture's crew is a real account, so this caveat is false here by
  // construction. It was shown to any signed-in climber with a crew, describing their
  // actual partners as simulated and pointing at an "Invited" chip that is not on screen.
  [/The demo profiles here are simulated/, "a real account's real crew-mates were described as simulated demo profiles"],
];

const log = (...a) => console.log(...a);
const fails = [];
const fail = (screen, msg) => fails.push(`${screen}: ${msg}`);
// Counts assertions that actually executed. A run that walks nothing must not be able to
// print a clean result -- the failure mode that made an earlier helper script report
// "all checks passed" having run zero of them.
let asserted = 0;

async function waitForServer(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.ok) return true; } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

function claimPort(start, span = 40) {
  return new Promise((resolve, reject) => {
    let p = start;
    const tryOne = () => {
      if (p >= start + span) return reject(new Error("no free port"));
      const s = net.createServer();
      s.once("error", () => { p++; tryOne(); });
      s.once("listening", () => s.close(() => resolve(p)));
      s.listen(p, "127.0.0.1");
    };
    tryOne();
  });
}

let fixture = null;
let server = null;
let browser = null;

try {
  // Order matters. The dev server and the browser are the two steps that actually fail
  // here (port contention, and a Chrome launch that timed out at 180s under load from
  // parallel jobs). Do both BEFORE creating any accounts, so a failure at either one
  // cannot leave real rows in a production project waiting on a teardown that never runs.
  const port = await claimPort(PORT);
  if (port !== PORT) log(`port ${PORT} is in use — using ${port} instead`);
  const base = `http://127.0.0.1:${port}/Climbing-App/`;
  log(`starting dev server on ${port}...`);
  // Deliberately NOT setting VITE_DEMO_AUTOLOGIN. check:ui forces it on to get past the
  // gate; leaving it off means realAuthGate (USE_DB && !DEMO_AUTOLOGIN) is live, so the
  // injected session has to satisfy the same gate a production user does. If the session
  // were not accepted, the walk would find a login form and fail rather than quietly
  // walking a demo.
  // The signed-in config adds ONLY a ?z=<overlayName> opener. It does not touch identity —
  // that is the whole difference from zero-state.config.mjs, which rewrites three anchors to
  // force a brand-new account. Here the session is real and uid comes from it, which is the
  // point: an overlay rendering real crew-mates is what nothing has ever walked.
  server = spawn(NPX, [...NPX_PRE, "vite", "--config", "scripts/signed-in.config.mjs", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: ROOT, stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
  let died = false;
  server.on("exit", () => { died = true; });
  if (!(await waitForServer(base)) || died) {
    console.error(died ? "the dev server exited during startup — port taken, or vite failed to boot" : "dev server never came up");
    process.exit(1);
  }
  await fetch(base + "ClimbMatch.jsx").catch(() => {});

  // One retry: this repo routinely runs several browser-driving checks at once, and a
  // cold launch under that load has exceeded the default timeout.
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
  } catch {
    log("chrome did not start within 120s (parallel jobs?) — retrying once");
    browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });
  }
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });

  // Two ways to get a signed-in account, and which one is available says where we are.
  //
  // LOCALLY: create a pair per run with the service key and destroy them after, so nothing
  // is left in the production project.
  //
  // IN CI: sign in to two DURABLE accounts with the anon key. CI must never hold the service
  // key, and that is why this guard sat outside CI for so long — ~40 merged commits with no
  // run, because "hand-run" means "not run" on a loaded machine. The privileged work happened
  // once, locally (scripts/oneoff/create-ci-test-accounts.mjs and seed-ci-test-fixture.mjs);
  // all CI does is exchange a password for a session, which is what a browser does.
  //
  // The durable pair is marked discoverable=false so it cannot appear in partner browse, and
  // durable-fixture re-checks that on every run rather than trusting the day it was set.
  if (durableCredsPresent()) {
    log("signing in to the durable CI accounts...");
    fixture = await durableFixture(log);
  } else {
    log("creating fixture accounts...");
    fixture = await createFixture(log);
  }
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));

  // Hand supabase-js a live session before the app's first script runs. addInitScript
  // re-applies on every navigation, so a reload mid-walk stays signed in.
  await page.addInitScript(
    ({ key, value }) => { try { window.localStorage.setItem(key, value); } catch {} },
    { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(fixture.session)) },
  );

  const screens = {};
  const tap = async (text, i = 0) => {
    // Profile is not on the bar: it opens from the Menu (scripts/lib/menu-screens.mjs).
    if (MENU_SCREENS[text]) return openFromMenu(page, text);
    const hit = await page.evaluate(({ t, idx }) => {
      const els = [...document.querySelectorAll('button,[role="button"],a,select,summary')]
        .filter((e) => (e.textContent || "").trim() === t)
        // The primary nav is a BOTTOM tab bar, so it is LAST in DOM order. A tab label
        // ("Partners") also names in-page controls; put the nav first so a tab tap means the tab.
        .sort((a, b) => Number(!!b.closest('[aria-label="Primary"]')) - Number(!!a.closest('[aria-label="Primary"]')));
      if (!els[idx]) return false;
      els[idx].click();
      return true;
    }, { t: text, idx: i });
    if (hit) { await page.waitForTimeout(1600); return true; }
    const els = await page.$$(`text="${text}"`);
    if (!els[i]) return false;
    await els[i].click({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1600);
    return true;
  };

  // Click the most specific element whose visible text is this label, optionally followed
  // by a count badge ("Groups1" is one sub-tab, not a leaf reading "Groups").
  //
  // Deliberately NOT leaf-only. A leaf-only matcher missed both controls this check exists
  // to reach: the Groups sub-tab wraps a badge, and "Crew chat" sits beside a "▸" sibling.
  // Smallest matching text wins, which is the innermost element that still contains the
  // whole label -- clicking an outer wrapper is what makes a live control read as dead.
  //
  // Coordinate clicks are wrong here regardless: most of these sit below the fold on a
  // 390x900 viewport, so a coordinate click lands on whatever happens to be there.
  const clickText = (text) => page.evaluate((t) => {
    const esc = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`^${esc}\\s*\\d*$`);
    const cands = [...document.querySelectorAll('button,[role="button"],a,summary,div,span,b')]
      .filter((e) => re.test((e.textContent || "").trim()));
    if (!cands.length) return false;
    // A TIE GOES TO THE CONTROL. The crew card's footer wraps its "Crew chat" button in a div of
    // the same text, and the div comes first: clicking it presses nothing, so the chat never opened
    // and the walk measured the crew list as the chat (2026-11-18). tapByText learned this in #1420.
    const ctl = (e) => (e.tagName === "BUTTON" || e.tagName === "A" || e.getAttribute("role") === "button" ? 1 : 0);
    cands.sort((a, b) => ((a.textContent || "").length - (b.textContent || "").length) || (ctl(b) - ctl(a)));
    cands[0].scrollIntoView({ block: "center" });
    cands[0].click();
    return true;
  }, text);

  // Click the first leaf whose text CONTAINS this fragment. Used only for rows whose
  // label carries live data (a crew names its route and date), where an exact match
  // would be brittle for reasons that have nothing to do with the bug being hunted.
  const clickContaining = (frag) => page.evaluate((f) => {
    const el = [...document.querySelectorAll("div,span,button,b,a")]
      .find((e) => e.children.length === 0 && (e.textContent || "").includes(f));
    if (!el) return false;
    el.scrollIntoView({ block: "center" });
    el.click();
    return true;
  }, frag);

  // A tab on a group page, by its WHOLE label, inside that group's own dialog (aria-label is the
  // group's name). Returns false when the tab is not there.
  const tapGroupTab = (groupName, label) => page.evaluate(([n, l]) => {
    const dlg = [...document.querySelectorAll('[role="dialog"]')].find((d) => d.getAttribute("aria-label") === n);
    const b = dlg && [...dlg.querySelectorAll("button")].find((x) => (x.textContent || "").trim() === l);
    if (!b) return false;
    b.click();
    return true;
  }, [groupName, label]);

  async function capture(name, opts = {}) {
    pageErrors.length = 0;
    // Read the screen once it stops changing. The literal spinner list this used to poll
    // covered 2 of the app's 13 spinners, and nothing at all waited for a screen that was
    // merely slow — which is how `inboxOpen` was captured at 48 chars on one run and 117
    // on the next, passing both. See scripts/lib/render-settle.mjs.
    const text = await settledText(page, { min: 30, timeout: 60000 });
    screens[name] = text;
    asserted++;
    const min = opts.min ?? 400;
    // Distinguish "still fetching" from "rendered nothing". Both end up short, but only
    // one of them is a bug, and reporting a slow query as a blank screen sends the reader
    // looking for a render fault that is not there.
    if (looksLikeSpinner(text)) {
      fail(name, "still showing a loading state after 60s — the signed-in query never resolved");
    } else if (text.length < min) {
      fail(name, `rendered only ${text.length} chars (min ${min}) — blank or broken screen`);
    }
    for (const [re, why] of FORBIDDEN) { const m = text.match(re); if (m) fail(name, `${why} — found ${JSON.stringify(m[0])}`); }
    for (const e of pageErrors) fail(name, `uncaught page error: ${e}`);
    log(`  ${name}: ${text.length} chars${opts.tab ? " (on " + opts.tab + ")" : ""}`);
    return text;
  }

  async function waitForApp(timeoutMs) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const up = await page.evaluate(() =>
        [...document.querySelectorAll('button,[role="button"]')].some((e) => (e.textContent || "").trim() === "Home")
      ).catch(() => false);
      if (up) return true;
      await page.waitForTimeout(1000);
    }
    return false;
  }

  const reset = async () => {
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 180000 });
    if (!(await waitForApp(90000))) return false;
    await page.waitForTimeout(2500);
    return true;
  };

  if (!(await reset())) {
    console.error("the app never rendered its nav bar — the injected session was not accepted, so nothing below ran");
    process.exit(1);
  }

  // Prove we are actually signed in AS THE FIXTURE before asserting anything else. If the
  // session were ignored the app would fall back to the login form or a demo identity, and
  // every screen below would be a green result about the wrong account.
  const whoami = await page.evaluate((k) => {
    try { return JSON.parse(window.localStorage.getItem(k) || "null")?.user?.id ?? null; } catch { return null; }
  }, STORAGE_KEY);
  asserted++;
  if (whoami !== fixture.owner.id) {
    console.error(`signed in as ${whoami ?? "nobody"}, expected the fixture owner ${fixture.owner.id} — aborting rather than reporting on the wrong account`);
    process.exit(1);
  }
  log(`signed in as the fixture owner (${fixture.owner.id.slice(0, 8)}), real auth gate live`);

  log("main tabs:");
  for (const tab of ["Home", "Climbs", "Crews", "Find", "Logbook", "Ranks", "Profile", "Groups"]) {
    if (!(await tap(tab))) { fail(tab, "tab is not reachable"); continue; }
    // GROUPS HAS A LOWER FLOOR, AND A HEADING INSTEAD (2026-12-03). The default 400 was being met
    // by content this account does not own: the "RECOMMENDED FOR YOU" example groups, and the
    // group of the outage job running beside this one. Once the example groups stopped coming
    // back, the complete screen for an account in ONE group (its group, and "No posts in your
    // groups yet") measured 346 characters and failed as "blank or broken" (run 47034511289).
    // The floor now sits under that, and the screen must say YOUR GROUPS, which is what proves
    // the account's own group list rendered.
    // Since the 2026-12-02 redesign (#4206) the list is headed "All your groups · N", drawn as ALL YOUR
    // GROUPS · N; the old YOUR GROUPS · N spelling is still accepted.
    // HOME takes the same 300 floor, as in check:ui: on 2026-12-03 it measured 386 with every section drawn
    // (greeting, Notifications · 10 new, FIND, JUMP BACK IN, the list prompt, PINNED STATES) once the fixture
    // crew's day had passed and COMING UP fell away (run 47039292239). Short is not blank; 300 catches a blank one.
    const text = await capture(tab, tab === "Groups" || tab === "Home" ? { min: 300 } : {});
    if (tab === "Groups") {
      asserted++;
      if (!/^(?:ALL )?YOUR GROUPS · \d+$/m.test(text || "")) fail("Groups", "the ALL YOUR GROUPS · N heading is absent for an account that owns a group");
    }
  }

  // --- The crew roster: #569's ground. ------------------------------------------------
  // The fixture crew has a second CONFIRMED member whose id is a uuid. If member
  // resolution regresses to seed-only, that member vanishes and the roster reports
  // itself empty -- caught by the FORBIDDEN entry above, and by naming the mate here.
  log("crew with a real second member:");
  await reset();
  await tap("Crews");
  /* WAIT FOR THE ROSTER, NOT JUST THE CARD. The crew row paints from one query and its members from a
     second, and under a busy database (the 57014 storm of 2026-10-08, 14:50-15:10) the second landed
     after this capture: "North Ridge" was listed but "CI" was not named and the chat would not open,
     which read as the #569 regression. Same shape as the Group wait below. Waiting cannot mask a real
     defect: the assertions are unchanged, so a roster that never renders still fails, just 15s later. */
  /* THE COMPACT CARD NAMES ITS CREW (2026-11-14, "guided, not gated"): there is no "View plan" any
     more -- each card shows who is in ("You, Robin") under the cover and carries the Crew chat button
     itself, while the full roster lives in the Crew step's sheet. So nothing is opened here: opening a
     sheet would put a dialog over the card the chat click below reads. The assertions are unchanged. */
  await page.waitForFunction(() => [...document.querySelectorAll('[id^="crewcard-"]')].some((c) => (c.innerText || "").includes("North Ridge")), null, { timeout: 15000 }).catch(() => {});
  const mateWait = fixture.mate.name.split(" ")[0].toLowerCase();
  await page.waitForFunction(
    (m) => document.body.innerText.toLowerCase().includes(m),
    mateWait,
    { timeout: 15000 },
  ).catch(() => {});
  // The crew card renders expanded inline on this tab -- there is no separate detail
  // screen to open. Clicking the route name here does NOT drill into the crew, it
  // navigates to the ROUTE, which is how the first draft of this check "failed" on a
  // perfectly good roster.
  /* The AREA crew's name arrives from a THIRD query (the area card, keyed off the invites read), so wait for
     it the way the roster is waited for; the assertion below is unchanged, so a name that never renders
     still fails, just 15s later. */
  await page.waitForFunction(
    (n) => document.body.innerText.includes(n),
    fixture.areaCrew.areaName,
    { timeout: 15000 },
  ).catch(() => {});
  const crewText = await capture("Crew:detail");
  asserted++;
  if (!crewText.includes("North Ridge")) {
    fail("Crew:detail", "the fixture's crew is not listed — the signed-in crew query returned nothing");
  }
  // THE AREA CREW (0302). The fixture also seats the owner in a crag SESSION at World Wall, a crew
  // with no route, so it renders as a crew CARD here. The card must name the crag -- before
  // crewPlace() every reader resolved crew.routeId, and an area crew would have been declared "no
  // longer available" at best and printed "undefined" at worst.
  asserted++;
  if (!crewText.includes(fixture.areaCrew.areaName)) {
    const crewLines = crewText.split("\n").filter((l) => /crew|session|no longer available|Loading/i.test(l)).slice(0, 8).join(" | ");
    fail("Crew:detail", `the fixture's AREA crew at ${JSON.stringify(fixture.areaCrew.areaName)} is not named on the Crew tab — an area crew's card resolves to nothing (the 0302 shape of #569). Crew lines seen: ${crewLines || "(none)"}`);
  }
  asserted++;
  if (/\bundefined\b/.test(crewText)) {
    fail("Crew:detail", "the Crew tab prints the word undefined — a crew's place resolved against the wrong store");
  }
  asserted++;
  // First name only, deliberately: the app renders members through pubFirst/pubName, so
  // asserting the full name would fail on correct output. What matters is that the uuid
  // member resolves to a PERSON at all -- in #569 it resolved to nothing and the card
  // said "You + 0 climbers".
  const mateFirst = fixture.mate.name.split(" ")[0];
  if (!crewText.toLowerCase().includes(mateFirst.toLowerCase())) {
    fail("Crew:detail", `the crew's other member ${JSON.stringify(mateFirst)} is not named on the roster — uuid members are being dropped (the #569 shape)`);
  }
  // The chat is where #569's TDZ crash fired. Opening it is the assertion: capture()
  // fails on any uncaught page error, and a component that throws during render leaves a
  // near-empty screen, which the floor above catches.
  let chatOpened = false;
  let chatText = "";
  // THE FIXTURE'S OWN CREW, BY ITS CARD. This used to press the FIRST "Crew chat" on the tab. The CI
  // accounts are shared, so another job's World Wall crew could be first, and mid-teardown it holds
  // only the owner: the header read "Just you so far" and this walk failed on a crew it never made
  // (run 48378558768, green re-run alone). The assertions below are unchanged; they are now about
  // the crew the fixture seated two climbers in. The text search stays as the fallback for a
  // fixture that hands back no id, or whose card carries no button.
  // The app names a database crew "db_" + its row id (ClimbMatch.jsx, where a crews row becomes a
  // crew), so the card is #crewcard-db_<uuid>. Asking for #crewcard-<uuid> found nothing and this
  // fell back to the first button every time (run 48441409415); the bare id stays as a second try.
  const ownChat = fixture.crew?.id ? await page.evaluate((id) => {
    const card = document.getElementById("crewcard-db_" + id) || document.getElementById("crewcard-" + id);
    if (!card) return "no-card";
    const btn = [...card.querySelectorAll('button,[role="button"],a')].find((e) => /^Crew chat\s*\d*$/.test((e.textContent || "").trim()));
    if (!btn) return "no-button";
    btn.scrollIntoView({ block: "center" });
    btn.click();
    return "opened";
  }, fixture.crew.id) : "no-id";
  if (ownChat === "opened") { chatOpened = true; chatText = await capture("Crew:chat", { min: 200 }); log("  opened the chat from the fixture's own crew card"); }
  else {
    if (ownChat === "no-card") log("  the fixture's own crew card is not on the tab — falling back to the first Crew chat on it");
    if (ownChat === "no-button") log("  the fixture's own crew card carried no Crew chat button — falling back to the first one on the tab");
    for (const label of ["Crew chat", "Chat", "Messages"]) {
      if (await clickText(label)) { chatOpened = true; chatText = await capture("Crew:chat", { min: 200 }); break; }
    }
  }
  asserted++;
  if (!chatOpened) fail("Crew:chat", "could not open the crew chat — the screen that blanked in #569 went unwalked");

  // The chat header says "You + N climbers" over a chip row that renders a "You" chip and then
  // every member. The hydration guarantees a climberId 0 entry for the signed-in climber
  // (`mid(u) = u===uid ? 0 : u`, and a 0 row is prepended when absent), so a naive N counts YOU
  // as one of the others -- the header claims one more person than is in the crew, and your own
  // handle appears as a chip beside "You". Assert the header against the fixture, whose crew is
  // exactly you plus the mate, and against the chips, so a future off-by-one in either fails.
  if (chatOpened) {
    asserted++;
    const head = /You \+ (\d+) climbers?/.exec(chatText);
    if (!head) {
      fail("Crew:chat", "the \"You + N climbers\" header is not on screen — it was renamed, so the crew size was never checked");
    } else if (Number(head[1]) !== 1) {
      fail("Crew:chat", `the header reads ${JSON.stringify(head[0])} for a crew of you plus one other — "You" is being added to a count that already includes you`);
    }
    // The chip row beside it renders a "You" chip and then the SAME array, so a wrong count and
    // your own handle appearing as a second chip are one defect, not two -- the count is the half
    // that can be asserted without predicting whether pubFirst renders a handle or a first name
    // (it differs between the local and CI fixtures, and an assertion that cannot fire only
    // certifies).
    asserted++;
    if (!/\bYou\b/.test(chatText)) {
      fail("Crew:chat", "the chat does not name the signed-in climber at all — the \"You\" chip is gone, so the header's count has nothing to be relative to");
    }
  }

  // --- Group management: #680's ground. -----------------------------------------------
  // The fixture OWNS this group, so the owner controls must render, and the uuid member
  // must appear on the roster. Before #680 both were false and the screen looked fine.
  log("a group the signed-in account owns:");
  await reset();
  // Groups is a screen of its own, opened from the Menu's "Groups" tile (it used to be a Crew
  // sub-tab whose label carried a count, "Groups1"). It opens on Your groups, which lists a row
  // per group you are in -- so this run's group is one tap away by name.
  const toGroups = await tapMenuItem(page, "Groups");
  asserted++;
  if (!toGroups) fail("Group:detail", "could not find the Groups tile in the Menu");
  await page.waitForTimeout(2000);
  // THIS run's group, by name, not a constant. In CI the accounts are durable and shared, so
  // a hardcoded name meant every concurrent run opened the same group and asserted on state
  // the others were mutating — the #969 red that passed on re-run of the same SHA. The
  // fixture now names its group per run; matching that name is what makes the assertion about
  // this run's data. Falls back to the literal only if a fixture predates the field.
  const groupName = fixture.group?.name || "Fixture Alpine Club";
  // Wait for the NAME, not for two seconds. The list is a read of the live database; on
  // 2026-11-24 it answered after the fixed wait above, the tap found nothing, and the walk
  // reported "not listed for its own owner" over a Groups screen that listed it a moment later.
  // The assertion is unchanged: a group that never renders still fails, 15s later.
  await page.waitForFunction((n) => document.body.innerText.includes(n), groupName, { timeout: 15000 }).catch(() => {});
  if (await clickContaining(groupName)) {
    /* AND a second, independent gap that per-run groups do not close. `isCreator` in
       ClimbMatch.jsx reads `cl._db ? (!!uid && cl.ownerId === uid) : ...`, and `isMod` is
       `isCreator || ...`. `ownerId` is fixed data no concurrent run can change — but `uid` is
       the SIGNED-IN USER, and it resolves asynchronously after every reset() reload. The
       session is in localStorage immediately (which is all the whoami check above proves)
       while useSession() -> DB_UID lands later, so `!!uid` can still be false on a screen that
       has otherwise settled. That is why #969 lost `+ Mod` AND `Make private/public` together
       while `Owner` — a property of the member ROW, needing no identity — still rendered.

       Waiting here cannot mask a real defect: the assertions below are unchanged, so a control
       that genuinely never renders still fails, with the same message, just later. */
    // The group page is TABS (Events · Discussion · Members · About for a member, who lands on
    // Events or the Discussion since 2026-12-02), so the roster is one tap away: on Members, which renders it for a member and
    // only a count for anyone else. The tap is scoped to THIS group's dialog and matches the tab's
    // whole label -- a page-wide "contains" would also match "2 members" in the header.
    asserted++;
    if (!(await tapGroupTab(groupName, "Members"))) {
      fail("Group:detail", "the group page has no Members tab — the roster below cannot be reached, so nothing about it was checked");
    }
    await page.waitForFunction(
      () => /[+\u2212-]\s?Mod\b/.test(document.body.innerText),
      undefined,
      { timeout: 15000 },
    ).catch(() => {});
    const g = await capture("Group:detail");
    asserted++;
    // Case-insensitive: the crew card renders a first name ("Robin") while the group
    // roster renders a handle ("@robinbelay"). What matters is that a uuid member resolves
    // to a person at all -- in #680 it resolved to nothing and the roster was empty.
    if (!g.toLowerCase().includes(mateFirst.toLowerCase())) {
      fail("Group:detail", `the group's other member ${JSON.stringify(mateFirst)} is not on the roster — uuid members are being dropped (the #680 shape)`);
    }
    asserted++;
    // The fixture group has exactly two members. Every count on this screen must agree
    // with the roster under it: the header count added 1 for "me" whenever it could not
    // find the seed id 0 in the list, so a DB group always over-counted by one.
    // SCOPED TO THE ROSTER HEADING, because the capture is not only the detail view.
    //
    // This used to scan the WHOLE screen for /(\d+) members/ and require every match to be 2. The
    // Group:detail capture also contains the browse list underneath it — "EXPLORE BY AREA", then a
    // CARD for each group, each rendering "Based in X · N members". So any OTHER group with a
    // different member count failed this assertion, on app code that was never wrong.
    //
    // That is the whole of the intermittency recorded in memory as
    // group-member-count-intermittent-reads-1: it failed 2/2 in CI, where the durable accounts
    // accumulate groups, and 1/6 locally, where each run makes its own — the asymmetry an unscoped
    // read over a browse list predicts exactly. Confirmed from a --dump: three matches on that
    // screen, only two of which belong to the detail view.
    //
    // "MEMBERS · N" is the roster heading and appears only in the detail view. The header count
    // beside the group name is the SAME expression in the app, so asserting the heading covers
    // both; a bare "N members" cannot be attributed to a particular group and is not asserted.
    const memHead = /MEMBERS · (\d+)/i.exec(g);
    if (!memHead) {
      fail("Group:detail", "the MEMBERS · N roster heading is not on screen — the detail view did not render, so its member count was never checked");
    } else if (Number(memHead[1]) !== 2) {
      fail("Group:detail", `the roster heading reads ${JSON.stringify(memHead[0])} for a 2-member group — the count disagrees with the members the fixture created`);
    }
    asserted++;
    // The account that created this group is its owner, and must be told so. modIds
    // contains the owner, so a moderator-first test labelled the creator "Moderator".
    if (!/\bOwner\b/.test(g)) {
      fail("Group:detail", "the creator of this group is not labelled Owner anywhere on its roster");
    }
    asserted++;
    // The two management affordances #680 turned on, asserted SEPARATELY because they are
    // gated differently -- and conflating them made this check useless. A first draft
    // tested /Mod\b|Remove|Visibility|Public|Private/, which matches the words "Public
    // group" in the visibility *label*; that label renders for everyone, so reverting the
    // isCreator fix left the assertion green. Injection testing is the only reason that
    // was found: a guard that cannot fail is not a guard.
    //
    // "+ Mod" / "− Mod" is gated on isCreator -- owner only.
    if (!/[+−-]\s?Mod\b/.test(g)) {
      fail("Group:detail", "the per-member '+ Mod' control is absent for the group's OWNER — the isCreator check is not uuid-aware (the #680 shape)");
    }
    asserted++;
    // The visibility toggle is gated on isMod, a different question. Its LABEL ("Public
    // group") renders regardless, so match the button verb instead. It lives on the About tab,
    // beside the privacy it changes.
    if (!(await tapGroupTab(groupName, "About"))) {
      fail("Group:about", "the group page has no About tab — the visibility toggle cannot be reached, so it was never checked");
    }
    await page.waitForFunction(() => /Make (private|public)/.test(document.body.innerText), undefined, { timeout: 15000 }).catch(() => {});
    const ga = await capture("Group:about");
    if (!/Make (private|public)/.test(ga)) {
      fail("Group:about", "the visibility toggle is absent for a manager of this group — the isMod check is not uuid-aware");
    }
  } else {
    fail("Group:detail", "could not open the group the fixture owns — it is not listed for its own owner");
  }

  // --- Friends, and the Profile's Activity tab. ---------------------------------------
  //
  // Three sections need a friend or a logged climb to render at all: "PEOPLE YOU'VE CLIMBED WITH"
  // and "FRIENDS' RECENT ACTIVITY" on Friends, and the Year in Climbing banner on Activity.
  // check:ui used to assert them on the seeded demo. #4089 removed the seed, check:ui's climber
  // became a guest with nothing, and those sections were rendered by no walk at all -- the hole
  // #713 closed, open again. This account has a friend and a climb, so they belong here.
  //   WHAT THIS ACCOUNT REALLY SHOWS was read from a CI run first (47027361254, 2026-12-03), since
  // its credentials exist only there: one friend ("See all friends (1)", one row), one logged climb,
  // and the Year in Climbing banner. Those are asserted. The two Friends sections were NOT on its
  // screen then, and correctly so:
  //   * "PEOPLE YOU'VE CLIMBED WITH" lists past partners who are NOT yet friends ("N to add"). The
  //     account's only partner was already its friend.
  //   * "FRIENDS' RECENT ACTIVITY" needs a FRIEND's logged climb. The mate had logged none.
  // Since 2026-12-09 both fixtures supply that data (the mate logs a climb shared with friends; the
  // owner's log names a third climber who is nobody's friend), so both sections are asserted, each
  // with the count beside its heading: one update, one climber to add.
  log("\nfriends and the profile's activity tab:");
  await reset();
  {
    const opened = await tapMenuItem(page, "Friends");
    asserted++;
    if (!opened) fail("Crew:Friends", "could not find the Friends tile in the Menu");
    else {
      await page.waitForFunction(() => /Your climbing partners/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {});
      // Both sections arrive on reads of their own (the friend's logs; the past partner's profile),
      // after the friends list has drawn. Waiting cannot hide a missing one: the assertions below are
      // unchanged, so a section that never renders still fails, 20 seconds later.
      await page.waitForFunction(() => /PEOPLE YOU’VE CLIMBED WITH/i.test(document.body.innerText) && /FRIENDS’ RECENT ACTIVITY/i.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {});
      const ft = await capture("Crew:Friends", { min: 200 });
      const lines = ft.split("\n").map((l) => l.trim());
      asserted++;
      // An account WITH a friend must not be told it has none (a failed or dropped connections read
      // would draw exactly this line).
      if (/No friends yet/.test(ft)) fail("Crew:Friends", "an account that has a friend is told \"No friends yet\" — its connections did not reach the screen");
      asserted++;
      // The count and the list under it, on a real account: one "Message" button per friend row,
      // between the count link and "Find more friends". The list draws at most five.
      const seeAll = /See all friends \((\d+)\)/.exec(ft);
      if (!seeAll || Number(seeAll[1]) < 1) fail("Crew:Friends", "the \"See all friends (N)\" link is absent or counts zero for an account that has a friend");
      else {
        const from = lines.findIndex((l) => /^See all friends \(\d+\)/.test(l));
        const to = lines.findIndex((l, i) => i > from && /^Find more friends/.test(l));
        const rows = lines.slice(from + 1, to < 0 ? undefined : to).filter((l) => l === "Message").length;
        const want = Math.min(Number(seeAll[1]), 5);
        if (rows !== want) fail("Crew:Friends", `the link says ${seeAll[1]} friend(s) but ${rows} row(s) are listed under it (expected ${want})`);
      }
      // Each heading, and the count printed beside it. The count is the line straight after the
      // heading, and it is what says the section drew THIS account's data: one past partner who is
      // not a friend, one climb logged by the one friend.
      for (const [head, count, needs] of [
        ["PEOPLE YOU’VE CLIMBED WITH", /^1 to add$/, "the owner's logged climb names a partner who is not a friend (the past-partner profile; see the fixture's log above)"],
        ["FRIENDS’ RECENT ACTIVITY", /^1 update$/, "the friend has one logged climb shared with friends"],
      ]) {
        asserted++;
        const at = lines.indexOf(head);
        if (at < 0) fail("Crew:Friends", `the section ${JSON.stringify(head)} is absent — ${needs}, and the screen did not draw it`);
        else if (!count.test(lines[at + 1] || "")) fail("Crew:Friends", `${JSON.stringify(head)} is followed by ${JSON.stringify(lines[at + 1] || "")}, expected a line matching ${count} — ${needs}`);
      }
    }
  }
  await reset();
  {
    // Your Profile tab IS your public profile since the redesign (2026-12-02): no Activity tab; the Year
    // in Climbing banner sits in Overview's evidence section, which is where the tab opens.
    const onProfile = await tap("Profile");
    asserted++;
    if (!onProfile) fail("Profile", "the Menu's profile card is not present");
    else {
      await page.waitForFunction(() => /Year in Climbing/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {});
      const at = await capture("Profile", { min: 300 });
      const lines = at.split("\n").map((l) => l.trim());
      asserted++;
      // The banner needs a logged climb; this account has one. check:ui asserted it on the seeded
      // demo until #4089, and its guest can no longer show it.
      if (!lines.some((l) => /^Your \d{4} Year in Climbing$/.test(l))) fail("Profile", "the Year in Climbing banner is absent for an account with a logged climb");
      asserted++;
      if (!lines.some((l) => /^What your match % can read$/i.test(l))) fail("Profile", "the \"What your match % can read\" card is absent — this is not your own Profile tab");
    }
  }

  // --- Every overlay, as an account that owns things. --------------------------------
  //
  // check:zero opens all of these at zero, where the bug is a dangling label or a dead end
  // (#674 put the word "undefined" into a text message that way). This walks the same set
  // with REAL people behind them, which nothing has done: the overlays that render other
  // climbers -- share cards, rosters, invites, vouches -- are exactly where a seed id
  // meeting a uuid shows up, and that is the family behind #569, #680 and #701.
  log("\noverlays, signed in and populated:");
  const overlays = await page.evaluate(() => window.__overlays || []);
  asserted++;
  if (!overlays.length) {
    fail("scaffold", "no overlay states were discovered — the opener did not run, so NONE of the overlays below were actually checked");
  } else {
    log(`  ${overlays.length} overlay states discovered`);
  }
  // A baseline of the same tab with NO overlay. Several of these are full-screen
  // takeovers that REPLACE the nav, so "did the nav appear" is not a usable readiness
  // test -- it reported guideAppOpen and inboxOpen as "never rendered" when they had
  // rendered fine. Comparing against this baseline asks the question that actually
  // matters: did opening the overlay change the screen at all?
  // No single tab hosts every overlay. Several are rendered inside one tab's subtree and
  // simply do not exist elsewhere: alertsOpen and unfinishedOpen live on Home, crewAllOpen
  // on Crew, areaTreeOpen on Climbs. Opening those from the Profile tab leaves the screen
  // untouched, which reads as "the overlay is dead" when the truth is it was never mounted.
  //
  // So try each tab and take the first where opening the overlay actually CHANGES the
  // screen. Failing only when no tab works is what makes "changed nothing" mean something.
  // Compare lines with their DIGITS MASKED, and that is what turned a permanent failure into
  // a 1-in-3 flake for a month. The test is "did opening this add a line the tab did not
  // already have", so any line that moves on its own answers YES without an overlay being
  // involved -- a relative timestamp rolling from "In 2 days" to "In 1 day", an unread badge,
  // the ASPECT & SUN clock. `inboxOpen` was reported OPENED at "1610 chars (on me)" on runs
  // where the Inbox could not render at all: 1610 is the plain Profile tab, credited to the
  // overlay because one number had changed since the baseline. So two runs of the same commit
  // disagreed, the failures read as flaky, and the REAL defect underneath (#890 left the
  // Calendar's JSX fragment unclosed, so the Inbox early return became fragment TEXT and the
  // screen was unreachable) was dismissed twice as CI noise.
  // The cost is a line that differs ONLY by a number no longer proving a mount. A false pass
  // certifies a modal nobody looked at, which is strictly worse than asking for a second
  // distinguishing line -- and `render-settle` already masks digits for exactly this reason.
  const lineKey = (l) => l.trim().replace(/\d+/g, "#");
  const TABS = ["me", "today", "crew", "routes", "logbook", "discover", "ranks", "groups"];
  const baselines = {};
  for (const t of TABS) {
    await page.goto(`${base}?zt=${t}`, { waitUntil: "domcontentloaded", timeout: 180000 });
    await page.waitForFunction(() => window.__overlaysReady === true, null, { timeout: 60000 }).catch(() => {});
    // Same settle as the overlay pass below, and it has to be: a baseline captured while
    // the tab was still filling in is missing lines, so the diff below would credit the
    // overlay with content that was always going to arrive.
    const baseText = await settledText(page, { min: 30, timeout: 45000 });
    baselines[t] = new Set(baseText.split("\n").map(lineKey));
  }

  assertKnownOverlays(overlays, fail);
  let pressedOut = 0;
  for (const name of overlays) {
    if (NEEDS_EXTRA_STATE[name]) {
      log(`  ${name}: skipped — ${NEEDS_EXTRA_STATE[name]}`);
      continue;
    }
    let opened = null, empty = null, threw = null, sawText = "";
    for (const t of TABS) {
      await page.goto(`${base}?zt=${t}&z=${name}`, { waitUntil: "domcontentloaded", timeout: 180000 });
      await page.waitForFunction(() => window.__overlaysReady === true, null, { timeout: 60000 }).catch(() => {});
      // Settle on the text no longer changing. The old gate broke out of its wait the
      // moment the body passed 40 characters, which on an overlay that renders a header
      // first means it stopped waiting before the body arrived.
      const openedText = await settledText(page, { min: 30, timeout: 45000 });
      // Ask the opener what it did — and ask AFTER settling, not before. `__overlaysReady`
      // is set synchronously by the effect, but the opener itself fires on a 1200ms timer,
      // so reading straight after waitForFunction sees the state before any payload has been
      // evaluated. That reported eventInvite (whose payload is empty here, because `events`
      // is not DB-backed and sits behind the old sample-content switch) as a modal that mounted nothing.
      // check:zero and check:overlay-scroll settle 3400ms and 2200ms first, which is why
      // only this guard tripped on it.
      const d = await page.evaluate((n) => ({
        np: (window.__overlayNoPayload || {})[n], er: (window.__overlayOpenErrors || {})[n],
      }), name);
      if (d.er) { threw = d.er; break; }
      if (d.np) { empty = d.np; break; }
      // "Did it ADD a line", not "is the whole screen different". Whole-screen equality
      // trips on anything that moves on its own -- a clock, a relative timestamp -- and
      // would report an overlay as opened when nothing opened at all.
      const lines = openedText.split("\n").map(lineKey);
      if (lines.some((l) => l && !baselines[t].has(l))) { opened = { tab: t }; break; }
      // Keep the closest look at the screen, for the failure message below. "It added
      // nothing" is only actionable if it also says what WAS there.
      if (!sawText || openedText.length > sawText.length) sawText = openedText;
    }
    if (threw) {
      asserted++;
      fail(`modal:${name}`, `the opener threw while building its payload: ${threw}`);
      continue;
    }
    if (empty) {
      // Not asserted: this account has nothing to open it about, which is a fact about the
      // fixture, not about the modal. Counting it would overstate what was verified.
      log(`  ${name}: skipped — payload resolved empty for this account: ${empty}`);
      continue;
    }
    asserted++;
    if (!opened) {
      // Print what WAS on screen. Without it this message cannot distinguish "the opener
      // never ran", "the app never mounted" (the boot shell mirrors the nav, so a blank app
      // reads as nav-present) and "the state flipped but the screen ignores it" — three
      // faults needing three different repairs, and the third is what #890 actually was.
      const head = sawText.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 6).join(" | ");
      fail(`modal:${name}`,
        `added nothing on any of ${TABS.length} tabs — it never rendered, so it is unverified. ` +
        `The screen it settled on was ${sawText.trim().length} chars: ${JSON.stringify(head)}. ` +
        `If that is the ordinary tab, the state flipped and nothing reads it; if it is the nav alone, the app never mounted.`);
      continue;
    }
    // The floor is deliberately low: a takeover like the guide dashboard legitimately
    // renders two honest lines ("You haven't applied to guide yet."). The real signal is
    // the forbidden-text and page-error checks inside capture(), which is what caught
    // #674's "undefined" and the friends row here.
    await capture(`modal:${name}`, { min: 30, tab: opened.tab });
    // ...and its way out WORKS (scripts/lib/press-dismiss.mjs). This account opens the pop-ups the demo cannot (a
    // profile, a vouch, a crew invite, a recap), so this is the only walk that presses their ✕ / ← Back.
    const pd = await pressDismiss(page);
    if (pd) { asserted++; pressedOut++; if (!pd.did) fail(`modal:${name}`, `pressing "${pd.ctl}" did NOTHING: the pop-up is still open, showing the same thing, with nothing opened over it`); }
  }
  log(`  ways out pressed: ${pressedOut}`);

  // The TRIP RECAP asks you to mark who showed, and its own copy says no-shows lower reliability
  // and feed the trust score. It built its roster as a hardcoded "You" row concatenated with EVERY
  // crew member -- and `members` always carries a climberId 0 row for the signed-in climber -- so a
  // two-person crew listed three, the third being you under your own display name. Both rows
  // carried `cid: 0`, so they keyed the same entry in `recapMarks` and marking one flipped the
  // other. Same shape as the crew chat (#1269), on a screen where the duplicate is actionable.
  //
  // Asserted on the text the sweep above already captured, so it costs no extra walk. The owner's
  // display name is what `crewMemberById(0)` resolves to, so its presence IS the duplicate.
  {
    // SCOPE THE READ TO THE MODAL. `capture()` records the whole SCREEN, and this overlay opens
    // over the Profile tab, which legitimately shows the account holder's own name — so an
    // unscoped search for it fails on a working fix. (I made exactly this mistake writing this
    // assertion, and it is the third time today: a fixed window or a whole-screen read is not a
    // section.) The modal runs from its title to its submit button.
    //
    // SINCE #3838 THE RECAP IS TripRecapSheet ("How did it go?"), and it has NO "You" row: you say how
    // the trip went for each CREWMATE. The sheet above ("Trip recap" ... "Confirm attendance") is gone,
    // and this assertion went red on 2026-11-24 looking for its submit button. What it protected is
    // restated for the new sheet: the signed-in climber must never be a row they can mark, and when
    // the sheet lists crewmates the other member must be one of them.
    //   The sheet is portalled to document.body, so it is the END of the captured text: it runs from
    // its title to its "Done" button.
    const _whole = screens["modal:recapId"];
    const _a = _whole === undefined ? -1 : _whole.lastIndexOf("How did it go?");
    const _b = _a < 0 ? -1 : _whole.lastIndexOf("Done");
    const recap = (_a >= 0 && _b > _a) ? _whole.slice(_a, _b) : undefined;
    if (_whole === undefined) {
      log("  recap roster: not checked — modal:recapId was skipped or never opened");
    } else if (recap === undefined) {
      asserted++;
      fail("modal:recapId", "could not find the recap between its title \"How did it go?\" and its \"Done\" button — it was renamed, so the roster was NOT checked");
    } else {
      asserted++;
      if (/Loading your crew|Couldn’t load this trip/.test(recap)) {
        fail("modal:recapId", "the recap never loaded its crew — it reads " + JSON.stringify(recap.slice(0, 160)));
      } else if (recap.includes(fixture.owner.name)) {
        fail("modal:recapId", `the signed-in climber ${JSON.stringify(fixture.owner.name)} is a row on their own recap — nobody reports on themselves`);
      }
      // The ROSTER renders only for a crew with an AGREED day. The fixture's main crew has one
      // (fixtureTripDay(): locked to yesterday), and the scaffold opens the recap on the crew
      // with a locked day, so the roster is REQUIRED here: the sheet's own "needs an agreed day"
      // note now means the lock or the read of it broke.
      asserted++;
      if (/We called it off, or didn’t go/.test(recap)) {
        // …and the OTHER member must be on it, under the name the app gives them (pubNameRow: the
        // handle when they have one). "Nobody else was on this crew." is the #569 shape here.
        const mateFirst = fixture.mate.name.split(" ")[0];
        const low = recap.toLowerCase();
        if (/Nobody else was on this crew/.test(recap) || !(low.includes(mateFirst.toLowerCase()) || (fixture.mate.username && low.includes(fixture.mate.username.toLowerCase())))) {
          fail("modal:recapId", `the crew's other member ${JSON.stringify(fixture.mate.username || mateFirst)} is not on the recap roster — it reads ${JSON.stringify(recap.slice(0, 200))}`);
        }
      } else if (/needs an agreed day/.test(recap)) {
        fail("modal:recapId", "the recap says the crew has no agreed day, but the fixture's main crew is locked to yesterday — the lock, the scaffold's choice of crew, or crew_recap's read of it broke");
      } else {
        fail("modal:recapId", "the recap shows neither its roster nor its no-agreed-day note — it reads " + JSON.stringify(recap.slice(0, 160)));
      }
    }
  }

  if (DUMP) {
    fs.writeFileSync(DUMP, JSON.stringify(screens, null, 2));
    log(`\nwrote ${DUMP} (${Object.keys(screens).length} screens)`);
  }

  // A walk that asserted almost nothing must not read as a pass. Every count below is a
  // floor for work that definitely happened above, so this trips on a silent early exit.
  const MIN_ASSERTS = 40;
  // Print the findings whatever else is true. An earlier version returned early on
  // INCONCLUSIVE and swallowed the failure list, so a run that knew exactly what was wrong
  // ("no overlay states were discovered") reported only that too few assertions ran --
  // technically a failure, but it told the reader nothing about the cause.
  if (fails.length) {
    console.error(`\ncheck:signed-in FAILED (${fails.length}):`);
    for (const f of fails) console.error("  - " + f);
    process.exitCode = 1;
  }
  if (asserted < MIN_ASSERTS) {
    console.error(`\nINCONCLUSIVE: only ${asserted} assertions ran (expected at least ${MIN_ASSERTS}). The walk exited early; treat this as a failure, not a pass.`);
    process.exitCode = 1;
  } else if (!fails.length) {
    log(`\nAll ${Object.keys(screens).length} screens OK, ${asserted} assertions.`);
  }
} catch (e) {
  // An exception here means the walk did not finish, which is a failure. Reporting it as
  // anything else is how a harness comes to certify a run it never made.
  console.error("\ncheck:signed-in ERRORED — the walk did not complete, so nothing is verified:");
  console.error(e?.stack || String(e));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (fixture) {
    if (KEEP) {
      log(`\n--keep: fixture left behind — owner ${fixture.owner.email}, mate ${fixture.mate.email}`);
    } else {
      const leaked = await fixture.cleanup().catch((e) => [`cleanup threw: ${e.message}`]);
      if (leaked.length) {
        console.error(`\nFIXTURE NOT FULLY REMOVED: ${leaked.join(", ")} — delete these by hand; a leftover profile shows up in partner search for real users.`);
        process.exitCode = 1;
      } else {
        // Say which thing actually happened. In durable mode nothing was created, so
        // "accounts removed" would be a small lie about the one property that makes a
        // permanent pair acceptable — and the next person reading a CI log would believe
        // teardown ran when there was nothing to tear down.
        // Say what actually happened. In durable mode the ACCOUNTS persist but this run's
        // GROUP does not, and claiming "nothing was created" would be false the moment the
        // fixture started making one — the kind of small lie that makes a log untrustworthy.
        log(durableCredsPresent()
          ? "durable CI accounts kept; this run's own group removed."
          : "fixture accounts removed.");
      }
    }
  }
}
