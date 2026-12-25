// What APPROVING a trip-plan edit does (owner, 2026-12-25), run by hand: node scripts/oneoff/verify-itinerary-approval.mjs
// No live row is written. Two steps, the first feeding the second:
//   1. THE DATABASE, locally: every migration replayed into PGlite (as check:trip-reports does); a climber sends a trip-plan
//      edit on Eldorado's East Ridge, the owner approves it, then takes the approval back.
//   2. THE PAGE: the live app (BASE_URL=<address> for another) opened signed out, with the approved row from step 1 added to
//      its contributions answer in this browser only. An approval does not write `routes.itinerary` (it is not in
//      _route_field_column); the page lays the approved edit over the stored plan, so this is where it shows.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { PGlite } from "@electric-sql/pglite";
import { ltree } from "@electric-sql/pglite/contrib/ltree";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";
import { withStoredPlanParts } from "../../lib/itineraryShape.js";

const EL = "wa_eldorado_peak_east_ridge", DIR = "research-data/itinerary-versions-2026-12-24/", SHOTS = process.env.SHOT_DIR;
let bad = 0, n = 0;
const must = (c, m) => { n++; console.log(`  ${c ? "ok   " : "FAIL "} ${m}`); if (!c) bad++; };
const canon = (v) => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x);
const plan = JSON.parse(fs.readFileSync(DIR + "rollback-itineraries.json", "utf8"))[EL];
const versions = JSON.parse(fs.readFileSync(DIR + "plans.json", "utf8")).find((p) => p.id === EL).versions;
const stored = { ...plan, versions }, TITLE = "TEST approved summit day";
// What the edit sheet sends (SuggestFix): the days, plus the stored parts it has no box for.
const edit = withStoredPlanParts({ days: plan.days.map((d, i) => (i === 1 ? { ...d, title: TITLE, hours: 6 } : d)) }, stored);

console.log("1. the database (local copy)");
const src = fs.readFileSync("scripts/check-migration-replay.mjs", "utf8"), at = src.indexOf("await db.exec(`");
const db = new PGlite({ extensions: { ltree, pg_trgm, pgcrypto, uuid_ossp } });
await db.exec(src.slice(at + 15, src.indexOf("`);", at)));
await db.exec("alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant all on functions to anon, authenticated, service_role; alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;");
const M = "supabase/migrations";
for (const f of fs.readdirSync(M).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) { try { await db.exec("begin"); await db.exec(fs.readFileSync(path.join(M, f), "utf8")); await db.exec("commit"); } catch (e) { console.error(f + " did not replay: " + e.message); process.exit(1); } }
const CLIMBER = "00000000-0000-4000-8000-0000000000a1", OWNER = "00000000-0000-4000-8000-0000000000b2";
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${CLIMBER}','a@example.test','{"name":"Avery"}'),('${OWNER}','b@example.test','{"name":"Blake"}');
  set session_replication_role = replica; -- in-memory copy only: prevent_self_admin lets only an admin make an admin
  update profiles set is_admin = true where id = '${OWNER}';
  set session_replication_role = default;
  insert into areas (id, name, parent_id, path) values ('wa','Washington',null,'wa'),('eld','Eldorado Peak','wa','wa.eld');`);
await db.query("insert into routes (id, area_id, name, grade, itinerary) values ($1,'eld','East Ridge (Inspiration Glacier)','Class 2',$2)", [EL, JSON.stringify(stored)]);
const as = async (uid, sql, p = []) => { try { await db.exec("begin"); await db.query("select set_config('request.jwt.claim.sub',$1,true), set_config('request.jwt.claim.role','authenticated',true)", [uid]); await db.exec("set local role authenticated"); const r = await db.query(sql, p); await db.exec("commit"); return { rows: r.rows }; } catch (e) { await db.exec("rollback").catch(() => {}); return { error: e.message, rows: [] }; } };
const one = async (sql, p = []) => (await db.query(sql, p)).rows[0];
const isAdmin = (await one("select is_admin from profiles where id = $1", [OWNER])).is_admin; must(isAdmin, "the reviewer is an admin");
const sent = await as(CLIMBER, "insert into contributions (route_id, kind, field, value, contributor) values ($1,'field','itinerary',$2,$3) returning id, status", [EL, JSON.stringify(edit), CLIMBER]);
const id = sent.rows[0] && sent.rows[0].id;
must(id && sent.rows[0].status === "pending", "a climber's edit is accepted and waits" + (sent.error ? ": " + sent.error : ""));
const self = await as(CLIMBER, "select approve_field_contribution($1)", [id]);
must(!!self.error && (await one("select status from contributions where id=$1", [id])).status === "pending", "the climber cannot approve it (" + self.error + ")");
const ok = await as(OWNER, "select approve_field_contribution($1)", [id]);
const row = await one("select * from contributions where id=$1", [id]);
must(!ok.error && row.status === "approved" && row.reviewed_by === OWNER, "the owner approves it" + (ok.error ? ": " + ok.error : ""));
must(canon(row.value) === canon(edit), "the approved row still holds every day and every version");
must(canon((await one("select itinerary from routes where id=$1", [EL])).itinerary) === canon(stored), "the climb's stored plan is not overwritten");
must((await one("select level from route_field_confidence where route_id=$1 and field='itinerary'", [EL]))?.level === "high", "the trip plan is now locked as checked");
const note = await one("select title, body from user_notices where user_id=$1 and kind='contribution_approved'", [CLIMBER]).catch((e) => ({ err: e.message }));
must(/edit is live/i.test(JSON.stringify(note)), "the climber is told: " + (note && (note.title || note.err)));
const back = await as(OWNER, "select withdraw_approval($1, 'Testing taking this back')", [id]);
must(!back.error && (await one("select status from contributions where id=$1", [id])).status === "rejected" && canon((await one("select itinerary from routes where id=$1", [EL])).itinerary) === canon(stored), "the owner can take the approval back" + (back.error ? ": " + back.error : ""));
await db.close();

if (process.argv.includes("--db-only")) { console.log(`${n - bad}/${n} ok`); process.exit(bad ? 1 : 0); }
console.log("2. the page, with that approved row");
const base = process.env.BASE_URL || "https://barbs2989.github.io/Climbing-App/", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 45000) => { const t = Date.now(); for (;;) { const v = await fn().catch(() => null); if (v || Date.now() - t > ms) return v; await sleep(500); } };
const browser = await chromium.launch({ channel: "chrome", headless: true, timeout: 120000 });
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2, serviceWorkers: "block" })).newPage(); page.setDefaultTimeout(45000);
  let injected = 0, writes = 0;
  page.on("request", (r) => { if (/\/rest\/v1\/contributions/.test(r.url()) && !["GET", "HEAD", "OPTIONS"].includes(r.method())) writes++; });
  await page.route((u) => u.pathname.endsWith("/rest/v1/contributions") && u.searchParams.get("route_id") === "eq." + EL, async (r) => { if (r.request().method() !== "GET") return r.continue(); const res = await r.fetch(), rows = await res.json(); injected++; await r.fulfill({ response: res, json: [...rows, JSON.parse(JSON.stringify(row))] }); });
  await page.goto(base + "?route=" + EL, { waitUntil: "domcontentloaded" });
  const click = (l) => page.evaluate((l) => { const b = [...document.querySelectorAll('button,[role="button"],[role="tab"]')].find((e) => l === "Plan" ? e.textContent.trim() === l : e.textContent.trim().startsWith(l)); if (!b) return false; b.scrollIntoView({ block: "center" }); b.click(); return true; }, l);
  await waitFor(async () => { if (await page.$('[aria-label="Versions of this plan"]')) return true; await click("View as guest"); await click("Plan"); await sleep(1500); return false; }, 90000);
  await waitFor(async () => (await page.evaluate(() => document.body.textContent)).includes(TITLE));
  const G = '[aria-label="Versions of this plan"]', labels = await page.$$eval(G + " button", (b) => b.map((x) => x.innerText.replace(/\s+/g, " ")));
  const text = () => page.evaluate(() => document.body.textContent);
  must(injected > 0, "the page asked for this climb's edits and got the approved one");
  must((await text()).includes(TITLE), "the usual plan shows the approved day");
  must(labels.length === 3 && versions.every((v) => labels.some((l) => l.endsWith(v.name))), "the version buttons are still there: " + labels.join(" | "));
  if (SHOTS) { await page.locator(G).evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 200)); await sleep(400); await page.screenshot({ path: path.join(SHOTS, "approved-usual.png") }); }
  for (const v of versions) { await page.locator(G + " button", { hasText: v.name }).click(); await sleep(400); const t = await text(); must(t.includes(v.totalNote) && v.days.every((d) => t.includes(d.note)), v.name + " still opens with its own days"); }
  await page.locator(G + " button", { hasText: "Usual plan" }).click(); await sleep(300);
  const t = await text();
  must(t.includes(plan.totalNote), "the usual plan keeps its summary sentence");
  must(t.includes(plan.cal.trim()), "the usual plan keeps its Before you go note");
  must(writes === 0, "the browser wrote nothing");
} catch (e) { bad++; console.error("ERROR " + (e.stack || e)); } finally { await browser.close(); }
console.log(`${n - bad}/${n} ok`); process.exit(bad ? 1 : 0);
