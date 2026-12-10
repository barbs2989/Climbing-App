#!/usr/bin/env node
// VOUCHES END TO END, on two REAL accounts against the live database (0640, owner 2026-12-09).
//
// check:vouch-rules proves 0640's rules in PGlite. This proves the same rules hold in the LIVE project THROUGH THE API
// THE APP USES (PostgREST: the column grants, the read policy, the functions' exposure), and that the screens a climber
// uses reach them: the vouch sheet lists the climb two climbers share and posts a vouch that rests on it, the card on
// the receiver's profile names that climb and its month, and the receiver can hide it without the voucher being told.
// It creates its own two accounts (scripts/lib/ui-fixture.mjs: service key HERE only) and deletes them, and every vouch
// and mark between them, at the end.
//
//   node scripts/oneoff/probe-vouch-rules-e2e.mjs [--out DIR]   (screenshots at 390 px go to DIR, default .vouch-shots)
//
// Hand-run: it writes to production (fixture rows only) and drives a real browser.

import { assertQuietBox } from "../lib/quiet-box.mjs";
assertQuietBox("probe-vouch-rules-e2e");
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NPX, NPX_PRE } from "../lib/npx.mjs";
import { createFixture, sessionForStorage, STORAGE_KEY } from "../lib/ui-fixture.mjs";
import { SUPABASE_URL, anonKey, requireServiceKey, headers } from "../lib/supabase-env.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = path.resolve(ROOT, process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : ".vouch-shots");
fs.mkdirSync(OUT, { recursive: true });
const SVC = requireServiceKey(), ANON = anonKey();
let bad = 0, ran = 0;
const ok = (m) => { ran++; console.log("  ok    " + m); };
const fail = (m) => { ran++; bad++; console.log("  FAIL  " + m); };
const check = (cond, m, detail) => (cond ? ok(m) : fail(m + (detail ? "  -- " + detail : "")));
const appear = (loc, ms = 20000) => loc.waitFor({ state: "visible", timeout: ms }).then(() => true, () => false);

async function signIn(u) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email: u.email, password: u.password }) });
  const b = await r.json();
  if (!b.access_token) throw new Error("sign-in failed for " + u.email);
  return b;
}
// One request as a signed-in climber (or signed out, tok = null), exactly as supabase-js sends it.
const as = (tok) => async (p, init = {}) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${p}`, { ...init, headers: { apikey: ANON, Authorization: "Bearer " + (tok || ANON), "Content-Type": "application/json", ...(init.headers || {}) } });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* not JSON */ }
  return { status: r.status, json: j, text: t };
};
const rpcOf = (req) => (fn, args) => req(`rpc/${fn}`, { method: "POST", body: JSON.stringify(args || {}) });
const svc = async (p, init = {}) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${p}`, { ...init, headers: { ...headers(SVC), "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) } });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* not JSON */ }
  return { status: r.status, json: j };
};
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const claimPort = (start) => new Promise((res, rej) => { let p = start; const one = () => { if (p > start + 40) return rej(new Error("no port")); const s = net.createServer(); s.once("error", () => { p++; one(); }); s.once("listening", () => s.close(() => res(p))); s.listen(p, "127.0.0.1"); }; one(); });
const waitFor = async (url) => { for (let i = 0; i < 90; i++) { try { if ((await fetch(url)).ok) return true; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 1000)); } return false; };
const SAYS = JSON.stringify({ ratings: {}, skills: [], text: "", wouldClimbAgain: true });

let fixture = null, server = null, browser = null;
try {
  const port = await claimPort(5291);
  const base = `http://127.0.0.1:${port}/Climbing-App/`;
  server = spawn(NPX, [...NPX_PRE, "vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, VITE_DEMO_AUTOLOGIN: "false" } });
  if (!(await waitFor(base))) throw new Error("dev server never came up");
  browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 180000 });

  console.log("creating two real accounts...");
  fixture = await createFixture((m) => console.log(m));
  const A = fixture.owner, B = fixture.mate, crewId = fixture.crew.id;
  // A crew trip both were on, two days ago: its day has passed in every time zone.
  const day = ymd(new Date(Date.now() - 2 * 86400000));
  const set = await svc(`crews?id=eq.${crewId}`, { method: "PATCH", body: JSON.stringify({ agreed_date: day, dates: [day] }) });
  if (set.status >= 300 || !set.json?.length) throw new Error("could not move the fixture crew's day back");
  const back = await svc(`crew_members?crew_id=eq.${crewId}`, { method: "PATCH", body: JSON.stringify({ joined_at: new Date(Date.now() - 30 * 86400000).toISOString(), confirmed_at: new Date(Date.now() - 30 * 86400000).toISOString() }) });
  if (back.status >= 300 || !back.json?.length) throw new Error("could not backdate the fixture crew's members");
  console.log(`  crew ${crewId.slice(0, 8)}: ${A.name} + ${B.name}, agreed day ${day}\n`);
  const aS = await signIn(A), bS = await signIn(B);
  const a = as(aS.access_token), b = as(bS.access_token), anon = as(null);
  const aRpc = rpcOf(a), bRpc = rpcOf(b), anonRpc = rpcOf(anon);

  // ── 1. the rules, live, through PostgREST ─────────────────────────────────────────────────────────────────────
  const anonTable = await anon("vouches?select=id&limit=1"), anonFn = await anonRpc("vouches_about", { p_user: B.id });
  check(anonTable.status >= 400 && anonFn.status >= 400, "live: signed out reads neither the vouches table nor vouches_about", `table ${anonTable.status}, function ${anonFn.status}`);
  const shared = await aRpc("vouch_climbs_with", { p_user: B.id });
  const trip = (shared.json || []).find((r) => r.kind === "trip" && r.crew_id === crewId);
  check(shared.status < 300 && !!trip, "live: vouch_climbs_with lists the crew trip A and B were both on", shared.text.slice(0, 200));
  const noClimb = await a("vouches?select=id", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ from_id: A.id, to_id: B.id, reason: SAYS }) });
  check(noClimb.status >= 400, "live: a vouch with no climb is refused", `${noClimb.status} ${noClimb.text.slice(0, 120)}`);
  const empty = await a("vouches?select=id", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ from_id: A.id, to_id: B.id, reason: "{}", trip_crew: crewId, trip_date: day }) });
  check(empty.status >= 400, "live: a vouch that says nothing is refused", `${empty.status} ${empty.text.slice(0, 120)}`);
  check(((await aRpc("vouches_given", {})).json || []).length === 0, "live: neither refused vouch was written");

  // ── 2. A's screens: B's profile, the vouch sheet, the post ───────────────────────────────────────────────────────
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 860 }, deviceScaleFactor: 2 });
  await ctxA.addInitScript(({ k, v }) => { try { localStorage.setItem(k, v); } catch { /* storage refused */ } }, { k: STORAGE_KEY, v: JSON.stringify(sessionForStorage(aS)) });
  const pA = await ctxA.newPage(); const errsA = []; pA.on("pageerror", (e) => errsA.push(e.message));
  await pA.goto(base, { waitUntil: "domcontentloaded" }); await pA.waitForTimeout(6000);
  const crewsTab = pA.getByRole("button", { name: /^Crews\b/ }).last();
  if (await crewsTab.count()) { await crewsTab.click(); await pA.waitForTimeout(2500); }
  const findBtn = pA.getByRole("button", { name: /^Find$/ }).first();
  if (await findBtn.count()) { await findBtn.click(); await pA.waitForTimeout(2000); }
  // B is A's FRIEND in the fixture, and Find lists friends under "Friends". (A first version searched B by name and
  // clicked the first "Full profile" on the page: the name search found nobody, the list under it began with a
  // different account, and the probe went looking for B's Vouch button on that climber's profile.) The card is found
  // by B's own name or username, and the profile it opens is checked before anything is tapped on it.
  const friendsBtn = pA.getByRole("button", { name: /^Friends$/ }).first();
  if (await appear(friendsBtn, 15000)) { await friendsBtn.click(); await pA.waitForTimeout(4000); }
  const who = new RegExp(B.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "|" + String(B.username || "~none~").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const cardOfB = pA.locator("div").filter({ hasText: who }).filter({ has: pA.getByRole("button", { name: /Full profile/ }) }).last();
  const openProfile = cardOfB.getByRole("button", { name: /Full profile/ }).first();
  const found = await appear(openProfile, 25000);
  check(found, "A finds B's card under Crews › Find › Friends");
  await pA.screenshot({ path: path.join(OUT, "1-find-b.png") });
  if (found) { await openProfile.click(); await pA.waitForTimeout(3000); }
  const profile = pA.getByRole("dialog").filter({ hasText: who }).last();
  check(await appear(profile, 20000), "...and it is B's profile that opens", (await pA.getByRole("dialog").last().innerText().catch(() => "")).slice(0, 80));
  const vouchBtn = profile.getByRole("button", { name: /^Vouch for / }).first();
  check(await appear(vouchBtn, 20000), "B's profile offers Vouch");
  if (await vouchBtn.count()) { await vouchBtn.click(); }
  const sheet = pA.getByRole("dialog", { name: "Vouch for a climber" });
  await appear(sheet, 20000);
  // The CLIMB list's own radios: the star ratings are radios too, and a bare getByRole("radio") found those while the
  // list was still loading, so "the sheet lists the climb" passed on the stars and the next check read the loading line.
  const radio = sheet.getByRole("radiogroup", { name: "Climb you did together" }).getByRole("radio").first();
  const listed = await appear(radio, 45000);
  check(listed, "the vouch sheet lists the climb A and B share (not the \"climb together first\" explainer)", (await sheet.innerText().catch(() => "")).slice(0, 160));
  check(/Crew trip/.test(await sheet.innerText().catch(() => "")), "...as a crew trip, with its day");
  const post = sheet.getByRole("button", { name: "Post vouch" });
  check(await post.isDisabled().catch(() => false), "Post is disabled until the vouch says something");
  await pA.screenshot({ path: path.join(OUT, "2-vouch-sheet.png") });
  const again = sheet.getByText(/I.d climb with .+ again/).first();
  if (await again.count()) { await again.click(); await pA.waitForTimeout(500); }
  check(!(await post.isDisabled().catch(() => true)), "ticking \"I'd climb with them again\" enables it");
  if (await post.count()) await post.click();
  const toast = pA.getByText(/^Vouch posted for /).first();
  check(await appear(toast, 20000), "the app says \"Vouch posted\" once the write has landed");
  await pA.screenshot({ path: path.join(OUT, "3-posted.png") });
  const given = ((await aRpc("vouches_given", {})).json || [])[0];
  check(given && given.to_id === B.id && given.trip_crew === crewId && given.needs_climb === false, "the post reached the database, resting on the crew trip", JSON.stringify(given || {}).slice(0, 200));
  const V = given && given.id;

  // ── 3. what each climber reads ────────────────────────────────────────────────────────────────────────────────
  const aboutB = ((await aRpc("vouches_about", { p_user: B.id })).json || []).find((r) => r.id === V);
  check(aboutB && /^\d{4}-\d{2}-01/.test(String(aboutB.climb_month)) && aboutB.hidden === false, "vouches_about gives the climb's MONTH (the first of it), never its day", JSON.stringify(aboutB || {}).slice(0, 200));
  const cnt = ((await aRpc("partner_counts", { p_ids: [B.id] })).json || [])[0];
  check(cnt && cnt.vouches === 1, "partner_counts counts it", JSON.stringify(cnt || {}));
  const rcvTable = await b(`vouches?select=id&id=eq.${V}`), ownTable = await a(`vouches?select=id,reason&id=eq.${V}`), peek = await a(`vouches?select=hidden_at,moderation&id=eq.${V}`);
  check(Array.isArray(rcvTable.json) && rcvTable.json.length === 0 && Array.isArray(ownTable.json) && ownTable.json.length === 1 && peek.status >= 400,
    "live: the TABLE gives the vouch to its voucher alone, and not the columns that would say it was hidden", `receiver ${rcvTable.status}/${rcvTable.json?.length}, voucher ${ownTable.status}/${ownTable.json?.length}, hidden_at ${peek.status}`);

  // ── 4. B's screens: the card on their own profile, and Hide ──────────────────────────────────────────────────────
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 860 }, deviceScaleFactor: 2 });
  await ctxB.addInitScript(({ k, v }) => { try { localStorage.setItem(k, v); } catch { /* storage refused */ } }, { k: STORAGE_KEY, v: JSON.stringify(sessionForStorage(bS)) });
  const pB = await ctxB.newPage(); const errsB = []; pB.on("pageerror", (e) => errsB.push(e.message));
  await pB.goto(base, { waitUntil: "domcontentloaded" }); await pB.waitForTimeout(6000);
  const meTab = pB.getByRole("button", { name: /^(Profile|Me)\b/ }).last();
  if (await meTab.count()) { await meTab.click(); await pB.waitForTimeout(3000); }
  const vTab = pB.getByRole("button", { name: /^Vouches/ }).first();
  if (await appear(vTab, 15000)) { await vTab.click(); await pB.waitForTimeout(2500); }
  const card = pB.getByText(/Climbed .* together/).first();
  check(await appear(card, 20000), "B's Profile › Vouches shows the vouch with \"Climbed … together\" and a month", (await card.innerText().catch(() => "")).slice(0, 120));
  await pB.screenshot({ path: path.join(OUT, "4-b-vouches-tab.png") });
  const hide = pB.getByRole("button", { name: /^Hide the vouch from / }).first();
  check(await appear(hide, 10000), "...with Hide from my profile");
  if (await hide.count()) { await hide.click(); await pB.waitForTimeout(3500); }
  const hiddenHdr = pB.getByText(/HIDDEN BY YOU · 1/).first();
  check(await appear(hiddenHdr, 15000), "after Hide, it moves under \"Hidden by you\"");
  await pB.screenshot({ path: path.join(OUT, "5-b-hidden.png") });
  const bSees = ((await bRpc("vouches_about", { p_user: B.id })).json || []).find((r) => r.id === V);
  const aSees = ((await aRpc("vouches_about", { p_user: B.id })).json || []).find((r) => r.id === V);
  const aCount = ((await aRpc("partner_counts", { p_ids: [B.id] })).json || [])[0], bCount = ((await bRpc("partner_counts", { p_ids: [B.id] })).json || [])[0];
  check(bSees && bSees.hidden === true && bCount && bCount.vouches === 0, "the hide reached the database: B reads it hidden, and B's count leaves it out", JSON.stringify({ bSees: bSees && bSees.hidden, bCount }));
  check(aSees && aSees.hidden === false && aCount && aCount.vouches === 1, "the voucher is not told: A still finds their vouch on B's profile, unmarked and counted", JSON.stringify({ aSees: aSees && aSees.hidden, aCount }));
  const aGiven = ((await aRpc("vouches_given", {})).json || [])[0];
  check(aGiven && aGiven.needs_climb === false && aGiven.removed === false && !("hidden" in aGiven), "...and A's own list says nothing about it", JSON.stringify(aGiven || {}).slice(0, 160));

  // ── 5. withdraw and vouch again: the same vouch, still hidden ────────────────────────────────────────────────────
  const del = await a(`vouches?from_id=eq.${A.id}&to_id=eq.${B.id}&select=id`, { method: "DELETE", headers: { Prefer: "return=representation" } });
  const re = await a("vouches?select=id", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ from_id: A.id, to_id: B.id, reason: SAYS, trip_crew: crewId, trip_date: day }) });
  const reId = Array.isArray(re.json) && re.json[0] ? re.json[0].id : null;
  const bAfter = ((await bRpc("vouches_about", { p_user: B.id })).json || []).find((r) => r.id === reId);
  check(del.status < 300 && reId === V && bAfter && bAfter.hidden === true, "live: withdrawn and posted again, it is the same vouch (same id) and still hidden", `delete ${del.status}, re-post ${re.status} id ${reId} (was ${V}), hidden ${bAfter && bAfter.hidden}`);
  check(!errsA.length && !errsB.length, "no page errors on either side", errsA.concat(errsB).slice(0, 2).join(" | "));

  // ── 6. 320 px: the vouch sheet does not run off the edge ─────────────────────────────────────────────────────────
  await pA.setViewportSize({ width: 320, height: 760 });
  const over = await pA.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(over <= 0, "at 320 px B's profile does not run off the right-hand edge", over + " px over");
  await pA.screenshot({ path: path.join(OUT, "6-profile-320.png") });
} catch (e) {
  bad++; console.log("  FAIL  the probe stopped: " + (e && e.message));
} finally {
  if (fixture) {
    const ids = [fixture.owner.id, fixture.mate.id];
    // The vouch and its mark go with either account (cascades); deleted first all the same, so a failed account
    // delete cannot leave a fixture vouch on a profile.
    await svc(`vouches?or=(from_id.in.(${ids}),to_id.in.(${ids}))`, { method: "DELETE" }).catch(() => {});
    await svc(`vouch_marks?or=(from_id.in.(${ids}),to_id.in.(${ids}))`, { method: "DELETE" }).catch(() => {});
    await fixture.cleanup().catch((e) => console.log("  cleanup error: " + e.message));
    const left = await svc(`vouches?or=(from_id.in.(${ids}),to_id.in.(${ids}))&select=id`);
    const marks = await svc(`vouch_marks?or=(from_id.in.(${ids}),to_id.in.(${ids}))&select=from_id`);
    const users = await svc(`profiles?id=in.(${ids})&select=id`);
    const n = (r) => (Array.isArray(r.json) ? r.json.length : "?");
    console.log(`\ncleanup: ${n(left)} vouch(es), ${n(marks)} mark(s) and ${n(users)} profile(s) left (want 0, 0 and 0)`);
    if (n(left) !== 0 || n(marks) !== 0 || n(users) !== 0) bad++;
  }
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
console.log(`\n${bad ? bad + " problem(s)" : "ok"} — ${ran} check(s); screenshots in ${OUT}`);
process.exit(bad ? 1 : 0);
