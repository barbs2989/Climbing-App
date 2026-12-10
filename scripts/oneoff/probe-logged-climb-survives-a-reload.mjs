import { NPX, NPX_PRE } from "../lib/npx.mjs";
// Log a climb, reload the page, and see whether it is still there.
//
// EVERY BROWSER GUARD IN THIS REPO READS ONE PAGE LOAD. check:ui, check:zero, check:signed-in and
// check:outage all open a screen, wait for the text to stop changing, and assert on it. Not one
// of them performs an ACTION and then asks whether it survived — so the promise the app makes
// when you log a climb ("Logged ✓ — saved to your logbook") is the one thing no guard has tested.
//
// The chain a logged climb has to survive is four hops, in two files, and this repo has already
// had it break twice:
//
//   LogAscent.save()  ->  onSave(e)  ->  setLogs([...logs, e])          (local, instant, visible)
//                                    ->  syncLogToDb(e)  ->  createClimbLog()   (the DB write)
//   reload            ->  useUserLogs(uid)  ->  App's hydration  ->  logs        (the read back)
//
// The local state hop is what makes a failure invisible: the entry appears IMMEDIATELY whether or
// not the write landed, and #1213's blob: URLs are the same shape — it renders, so it looks saved.
// Only a reload separates "in this tab" from "in your account".
//
// WHAT THIS PROBE IS NOT: a claim that the whole log form works. It picks an outcome, presses
// "✓ Log it", answers the How was it? card, waits for the form to save by itself, presses Done,
// and follows THAT entry. Filling every section is a different test.
//
// SINCE 2026-12-09 THE FORM SAVES ONE LOG SEVERAL TIMES IN A VISIT (the tick, then each answer a
// moment after it is given), so the row check below is also the test that those saves reach ONE
// climb_logs row carrying the answers, not a row per save and not a row holding only the tick.
//
// It writes to the live project, so it uses the same per-run fixture as check:signed-in, deletes
// the rows it created, and reports anything teardown could not remove.
//
// NOT WIRED AS A GUARD, deliberately, and that is a known weakness. This repo's own rule is that
// a probe nobody runs is not a verification — but this one WRITES, and wiring a live-writing walk
// into CI needs the concurrency question answered first (the durable CI accounts are shared, so
// two runs would see each other's rows). Promote it once that is settled; the fixture, the delta
// baseline and the teardown are already the shape a guard needs.
//
// WHAT THREE EARLIER VERSIONS GOT WRONG, kept because each was a VACUOUS PASS rather than a
// visible error:
//   - `dbRows.length >= 1` — the fixture seeds its own climb_log, so that was true before the
//     probe clicked anything. It printed "(2 found)" and read as proof. Assert the DELTA.
//   - `window.ROUTES[0].name` — not exposed, so it returned null and the one assertion naming
//     this specific climb skipped ITSELF in silence. The seed is read directly now.
//   - asserting on the LOGBOOK — its default view is objectives, lists, itineraries and condition
//     reports; there is no feed of logged climbs on it at all. That failure looked like a
//     persistence defect and was the probe reading the wrong screen. Dumping the text is what
//     settled it, which is why the dump is still here on failure.

import { assertQuietBox } from "../lib/quiet-box.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createFixture, sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { durableFixture, durableCredsPresent } from "../lib/durable-fixture.mjs";
import { settledText } from "../lib/render-settle.mjs";

// A browser verdict from an oversubscribed box is not evidence in either direction — a miss reads
// as a live defect, a pass can be vacuous because nothing settled. Refuses above 6x cores; --anyway
// runs regardless and stamps the output as not evidence. See scripts/lib/quiet-box.mjs.
assertQuietBox("probe-logged-climb-survives-a-reload.mjs");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PORT = 5310;

const envFile = (f) => { try { return fs.readFileSync(path.join(ROOT, f), "utf8"); } catch { return ""; } };
const envText = envFile(".env") + "\n" + envFile(".env.local");
const envVal = (k) => process.env[k] ?? (envText.match(new RegExp("^\\s*" + k + "\\s*=\\s*(\\S+)", "m")) || [])[1];

if (!(envVal("VITE_USE_DB") === "true" && envVal("VITE_SUPABASE_URL") && envVal("VITE_SUPABASE_ANON_KEY"))) {
  console.error("needs VITE_USE_DB=true plus Supabase url/anon key — without them nothing is persisted and every assertion below is meaningless.");
  process.exit(1);
}

const log = (...a) => console.log(...a);
let bad = 0, asserted = 0;
const must = (c, m) => { asserted++; console.log(`  ${c ? "ok   " : "FAIL "} ${m}`); if (!c) bad++; };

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

// THE CLIMB IT LOGS: a real catalog climb, opened by its own link and logged from its page's Log
// button, as a climber does. It used to open ?z=logModal on ROUTES[0], the first example climb;
// the examples were removed in #4089, so that payload is empty and the probe stopped before it
// tested anything. An alpine route, so the card asks snow, road, car-to-car and crowds.
const ROUTE_ID = "wa_mount_baker_coleman_deming", ROUTE_NAME = "Deming Glacier";
console.log(`  logs: ${ROUTE_NAME} (${ROUTE_ID})`);

let fixture = null, server = null, browser = null;

try {
  // Server and browser BEFORE any account exists, so a failure at either cannot leave real rows
  // in a production project waiting on a teardown that never runs. check:signed-in's ordering.
  const port = await claimPort(PORT);
  const base = `http://127.0.0.1:${port}/`;
  log(`starting dev server on ${port}...`);
  server = spawn(NPX, [...NPX_PRE, "vite", "--config", "scripts/signed-in.config.mjs", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: ROOT, stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
  let died = false;
  server.on("exit", () => { died = true; });
  if (!(await waitForServer(base)) || died) { console.error("dev server never came up"); process.exit(1); }
  await fetch(base + "ClimbMatch.jsx").catch(() => {});

  try { browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 }); }
  catch { log("chrome slow to start (parallel jobs?) — retrying once"); browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 }); }
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
  // Vite cold-compiles ~1.5MB of JSX on the first request and this box routinely runs several
  // browser jobs at once; the default 30s navigation timeout failed twice in a row on a load
  // average of 100, AFTER the one-module warm below. A timeout here is not a verdict about the
  // app, so give it room rather than reporting a persistence failure that is really a slow build.
  page.setDefaultNavigationTimeout(120000);
  page.setDefaultTimeout(120000);

  fixture = durableCredsPresent() ? await durableFixture(log) : await createFixture(log);

  // THE FIXTURE SEEDS ITS OWN LOG, so "a row exists" is true before this probe clicks anything.
  // An assertion on presence alone passes whether or not the write landed — it was live in the
  // first version and printed "(2 found)" for one seeded row plus one new one. Count first and
  // assert the DELTA.
  const SUPA = envVal("VITE_SUPABASE_URL").replace(/\/$/, "");
  const ANON = envVal("VITE_SUPABASE_ANON_KEY");
  const uid = fixture.session.user.id;
  const asUser = (qs, init = {}) => fetch(`${SUPA}/rest/v1/${qs}`, {
    ...init,
    headers: { apikey: ANON, Authorization: `Bearer ${fixture.session.access_token}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  const logRows = async () => {
    const r = await asUser(`climb_logs?user_id=eq.${uid}&select=id,route_id,tick_type,crowd_level,snow_condition,car_to_car_minutes,cond_tags,partners`);
    return r.ok ? await r.json() : null;
  };
  const baseline = await logRows();
  if (!Array.isArray(baseline)) { console.error("could not read climb_logs before the run — the delta cannot be measured."); process.exit(1); }
  log(`  climb_logs before: ${baseline.length}`);
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));
  await page.addInitScript(({ key, value }) => { try { window.localStorage.setItem(key, value); } catch {} },
    { key: STORAGE_KEY, value: JSON.stringify(sessionForStorage(fixture.session)) });

  // ---- 1. open the log form from the climb's own page ----
  await page.goto(base + "?route=" + ROUTE_ID, { waitUntil: "domcontentloaded" });
  await settledText(page);
  const tap = (label, scope) => page.evaluate(({ label, scope }) => {
    const root = scope ? document.querySelector(scope) : document;
    if (!root) return false;
    const b = [...root.querySelectorAll("button")].find((e) => (e.getAttribute("aria-label") || e.textContent || "").trim() === label);
    if (!b) return false; b.click(); return true;
  }, { label, scope });
  const DLG = '[role="dialog"][aria-label="Log a climb"]';
  const dlgText = () => page.evaluate((q) => { const d = document.querySelector(q); return d ? d.innerText : ""; }, DLG);
  must(await tap("Log this climb"), "the climb's Log button was found and pressed");
  await page.waitForSelector(DLG, { timeout: 60000 }).catch(() => {});
  await settledText(page);
  const before = await dlgText();
  must(/Log it/.test(before), "the log form opened on its first screen");
  if (!/Log it/.test(before)) { console.error("\nthe log form did not open — nothing below was tested."); process.exit(1); }
  must(!/SNOW ON ROUTE|Getting there/.test(before), "the first screen asks only for the tick (no conditions, no sections)");

  // ---- 2. the tick saves first ----
  // THE NETWORK THIS PROBE CONTROLS. Two things a trailhead connection does, and that the form's
  // repeated saves have to survive (both were real defects found in review, 2026-12-09):
  //   slowInsert — the FIRST save (the insert) takes 4 s to come back, so answers given meanwhile
  //                are saved before the log knows its own row. They must update that row, not
  //                create a second one.
  //   failUpdates — a later save cannot reach the account at all. The form must say so, not
  //                 "Saved", and must send it again by itself once the connection is back.
  const net = { slowInsert: true, failUpdates: false, inserts: 0, failed: 0 };
  await page.route("**/rest/v1/climb_logs*", async (route) => {
    const m = route.request().method();
    if (m === "POST") { net.inserts++; if (net.slowInsert) await new Promise((r) => setTimeout(r, 4000)); return route.continue(); }
    if (m === "PATCH" && net.failUpdates) { net.failed++; return route.abort("internetdisconnected"); }
    return route.continue();
  });
  const head = async () => (await dlgText()).slice(0, 220);
  const waitHead = (re, ms) => page.waitForFunction(({ q, src }) => { const d = document.querySelector(q); return !!d && new RegExp(src).test(d.innerText.slice(0, 220)); }, { q: DLG, src: re.source }, { timeout: ms }).catch(() => {});

  must(await tap("Summit", DLG), "an outcome was picked");
  const clicked = await tap("✓ Log it", DLG);
  must(clicked, 'the "✓ Log it" button was found and clicked');
  if (!clicked) { console.error("\ncould not press the save control — nothing below was tested."); process.exit(1); }
  // No settledText here: it waits for the text to stop changing, and the header is ABOUT to change (Saving -> Saved)
  // when the slowed insert returns. The band is drawn by the same render that saved the tick.
  await page.waitForFunction((q) => { const d = document.querySelector(q); return !!d && /Logged: /.test(d.innerText); }, DLG, { timeout: 15000 }).catch(() => {});
  const afterSave = await dlgText();
  // The form's own promise: it stays open and says the climb is logged, in place of a toast.
  must(/Logged: Summit/.test(afterSave), 'the form stayed open and says "Logged: Summit"');
  must(/How was it\?/.test(afterSave), "the How was it? card is offered next");

  // ---- 2b. answers given BEFORE the first save has come back, with no button pressed ----
  must(/Saving/.test(await head()), 'while the first save is out, the form says "Saving", not "Saved"');
  must(await tap("Patchy", DLG), "answered snow on route (the insert is still in flight)");
  must(await tap("Busy", DLG), "answered crowds");
  await waitHead(/\bSaved\b/, 25000);
  must(/\bSaved\b/.test(await head()), 'the form says "Saved" once the account has answered, without a button being pressed');
  net.slowInsert = false;

  // ---- 2b'. a save that cannot reach the account is NOT called saved, and is sent again ----
  net.failUpdates = true;
  await page.fill(DLG + ' input[aria-label="Car-to-car time in hours"]', "9:30").catch(() => {});
  await waitHead(/Not in your account yet/, 15000);
  must(/Not in your account yet/.test(await head()), 'with the connection cut, the form says "Not in your account yet"');
  must(net.failed >= 1, `...and that save really was refused (${net.failed} request(s) cut)`);
  net.failUpdates = false;
  await waitHead(/\bSaved\b/, 25000);
  must(/\bSaved\b/.test(await head()), "with the connection back, the form sends it again by itself and says Saved");
  must(net.inserts === 1, `one insert was sent for this climb, however many saves followed (${net.inserts})`);
  await new Promise((r) => setTimeout(r, 1500));
  // ---- 2b''. a partner tagged and vouched for: the vouch is given when the climber FINISHES, and rests on this log ----
  // Since 0640 a vouch must rest on a climb the two did together, here this log's own row, so it can only be
  // posted once that row exists; and the form gives a vouch on Done, never from a save made in the background.
  const inSection = (sec, re) => page.evaluate(({ q, sec, src }) => {
    const box = document.querySelector(q + " #log-sec-" + sec); if (!box) return "no section " + sec;
    const head = box.querySelector("h3 button"); if (head && head.getAttribute("aria-expanded") !== "true") { head.click(); return "opened"; }
    const b = [...box.querySelectorAll("button")].filter((x) => x !== head).find((x) => new RegExp(src, "i").test(x.textContent || "")); // a friend who hides their name shows as an @handle, in lower case
    if (!b) return "no button matching " + src + " among: " + [...box.querySelectorAll("button")].map((x) => (x.textContent || "").trim().slice(0, 24)).join(" | ");
    b.scrollIntoView({ block: "center" }); b.click(); return "ok";
  }, { q: DLG, sec, src: re.source });
  const vouchesNow = async () => { const r = await asUser(`vouches?from_id=eq.${uid}&select=id,to_id,log_id`); return r.ok ? await r.json() : null; };
  await inSection("climb", /Robin/); await new Promise((r) => setTimeout(r, 400));
  const tagged = await inSection("climb", /Robin/);
  must(tagged === "ok", "tagged the fixture's friend under Climbed with" + (tagged === "ok" ? "" : " (" + tagged + ")"));
  await new Promise((r) => setTimeout(r, 400));
  await inSection("party", /Robin/); await new Promise((r) => setTimeout(r, 600));
  const ticked = await inSection("party", /Robin/);
  must(ticked === "ok", "ticked the vouch for them in Your party" + (ticked === "ok" ? "" : " (" + ticked + ")"));
  // the tag is saved by itself a moment later; the vouch must NOT be
  await waitHead(/\bSaved\b/, 20000);
  await new Promise((r) => setTimeout(r, 3000));
  const vBefore = await vouchesNow();
  must(Array.isArray(vBefore) && vBefore.length === 0, `no vouch was posted by a background save (${Array.isArray(vBefore) ? vBefore.length : "unreadable"})`);

  must(await tap("Done", DLG), "Done was pressed");
  await settledText(page);
  must(!(await page.$(DLG)), "the form closed");

  // ---- 2c. ONE climb on screen, not one per save ----
  // The database can hold one row while the SCREEN holds two: when a save lands, the app re-reads the
  // account's logs and adds any row it does not already hold by id, so a log that had not yet learned
  // its row id would be listed beside its own stored copy until a reload. The row check below cannot
  // see that. Count Completed in THIS tab now, and compare it with the count after the reload.
  const completedCount = async () => {
    await tap("Logbook"); await settledText(page);
    await tap("Completed"); await settledText(page);
    const t = await page.evaluate(() => document.body.innerText);
    const m = t.match(/(\d+) logged climbs?/);
    return m ? Number(m[1]) : null;
  };
  await new Promise((r) => setTimeout(r, 4000)); // long enough for the save's own re-read to come back
  const countSameTab = await completedCount();
  must(countSameTab != null, `Completed states a count in this tab (${countSameTab})`);

  // ---- 3. THE QUESTION: reload, and does Logbook › Completed still show it? ----
  // addInitScript re-applies on navigation, so the session survives; only the ENTRY is in doubt.
  const routeName = ROUTE_NAME;
  await page.goto(base + "?zt=logbook", { waitUntil: "domcontentloaded" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await settledText(page);
  await tap("Completed");
  await settledText(page);
  const afterReload = await page.evaluate(() => document.body.innerText);
  must(afterReload.length > 200, "the logbook rendered after the reload");
  must(afterReload.includes(routeName), `THIS climb ("${routeName}") is in Completed after a reload`);
  const mReload = afterReload.match(/(\d+) logged climbs?/);
  const countReload = mReload ? Number(mReload[1]) : null;
  must(countReload != null && countReload === countSameTab, `Completed counts the same before and after the reload (${countSameTab} then ${countReload}): the climb was not listed twice`);
  if (!afterReload.includes(routeName)) {
    // Say WHERE it looked. A red assertion here is as likely to be the probe reading the wrong
    // surface as a real persistence defect, and the text is what separates the two.
    log("\n  --- logbook text after reload (first 900 chars) ---");
    log(afterReload.slice(0, 900).replace(/\n{2,}/g, "\n"));
    log("  --- end ---\n");
  }

  // ---- 5. and the DATABASE holds the NEW one ----
  // The screen could be right for the wrong reason (state that outlived the navigation), and the
  // fixture's seeded log makes "a row exists" true regardless. Only the delta is evidence.
  const after = await logRows();
  if (!Array.isArray(after)) must(false, "could not read climb_logs back — the row check did not run");
  else {
    const baseIds = new Set(baseline.map((x) => x.id));
    const fresh = after.filter((x) => !baseIds.has(x.id));
    must(fresh.length === 1, `exactly one NEW climb_logs row exists (${baseline.length} -> ${after.length})`);
    if (fresh.length) {
      const f = fresh[0];
      must(f.route_id === ROUTE_ID, `the new row is THIS route (${f.route_id})`);
      must(f.tick_type === "Summit", `it holds the tick (${f.tick_type})`);
      // what was answered AFTER the first save: these reach the row only if the later saves updated it
      must(f.snow_condition === "Patchy", `...and the snow answer given after the tick (${f.snow_condition})`);
      must(f.crowd_level === "Busy", `...and the crowds answer (${f.crowd_level})`);
      must(f.car_to_car_minutes === 570, `...and the one car-to-car total, 9:30 = 570 min (${f.car_to_car_minutes})`);
      must(Array.isArray(f.partners) && f.partners.length === 1, `...and the partner tagged after the tick (${Array.isArray(f.partners) ? f.partners.length : "none"})`);
      // the vouch ticked before Done: posted once, to that partner, resting on THIS log's row
      const vAfter = await vouchesNow();
      must(Array.isArray(vAfter) && vAfter.length === 1, `one vouch was posted when the climber finished (${Array.isArray(vAfter) ? vAfter.length : "unreadable"})`);
      if (Array.isArray(vAfter) && vAfter.length) {
        must(vAfter[0].log_id === f.id, `...resting on this log's row (${vAfter[0].log_id === f.id ? "same id" : vAfter[0].log_id + " vs " + f.id})`);
        must(vAfter[0].to_id === f.partners[0], "...and given to the partner who was tagged");
      }
    }
  }

  must(pageErrors.length === 0, `no uncaught page errors${pageErrors.length ? " — " + pageErrors[0] : ""}`);

  // Remove the rows this probe created. The fixture deletes its OWN seeded rows explicitly rather
  // than trusting FK cascades, and its comment says why; a row created here is not on that list,
  // so it is cleaned up the same way instead of leaning on the account cascade.
  // a vouch rests on a log's row, so it goes first
  await asUser(`vouches?from_id=eq.${uid}`, { method: "DELETE" }).catch(() => null);
  const finalRows = await logRows();
  if (Array.isArray(finalRows) && finalRows.length) {
    const del = await asUser(`climb_logs?user_id=eq.${uid}`, { method: "DELETE" }).catch(() => null);
    log(`  removed ${finalRows.length} log row(s): ${del && del.ok ? "ok" : "FAILED"}`);
  }

  log("");
  if (routeName) log(`  route logged: ${routeName}`);
  log(`  assertions: ${asserted}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
  if (fixture) {
    const leaked = await fixture.cleanup().catch((e) => [`cleanup threw: ${e.message}`]);
    if (leaked && leaked.length) { console.error("\nLEAKED (teardown could not remove):", leaked.join(", ")); bad++; }
    else log("  fixture removed.");
  }
}

if (bad) { console.error(`\n${bad} failure(s).`); process.exit(1); }
console.log("\n  A logged climb survives a reload — the write reached the account, not just the tab.");
