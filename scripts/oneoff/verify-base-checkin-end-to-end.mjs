// verify-base-checkin-end-to-end.mjs: ONE real run of "I'm at the base", from a climber's tap to the owner's desk and the
// contribution points (owner note 2026-12-23). It replays every migration into PGlite, then drives the REAL screens in
// Chrome (RouteDetail with TopContributors, and the desk's BasePinsSection) against it: lib/supabase.js is a stub whose
// rpc()/from() run in that database AS the signed-in climber, under RLS. Only the phone's GPS readings are made up.
// No production database.
//   node scripts/oneoff/verify-base-checkin-end-to-end.mjs [--shots DIR] [--no-ui]     (exits 1 on failure)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { ltree } from "@electric-sql/pglite/contrib/ltree";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";

const UI = !process.argv.includes("--no-ui");
const SHOTS = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
if (UI) { const { assertQuietBox } = await import("../lib/quiet-box.mjs"); assertQuietBox("verify-base-checkin-end-to-end.mjs"); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const ROOT = process.cwd();
const DIR = path.join(process.cwd(), "supabase", "migrations");
const db = new PGlite({ extensions: { ltree, pg_trgm, pgcrypto, uuid_ossp } });
// Same stand-ins as scripts/check-migration-replay.mjs, plus Supabase's default grants.
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create role authenticator noinherit; create role supabase_admin;
  create schema extensions; create schema auth; create schema storage;
  create extension pgcrypto with schema extensions; create extension "uuid-ossp" with schema extensions;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, phone text,
    raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', email_confirmed_at timestamptz,
    last_sign_in_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now(),
    is_anonymous boolean default false, deleted_at timestamptz, banned_until timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role', true) $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create table storage.buckets (id text primary key, name text not null, owner uuid, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[], avif_autodetection boolean default false,
    created_at timestamptz default now(), updated_at timestamptz default now());
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
    name text, owner uuid, owner_id text, metadata jsonb, path_tokens text[], version text,
    created_at timestamptz default now(), updated_at timestamptz default now(), last_accessed_at timestamptz);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  create function storage.filename(name text) returns text language sql immutable as $$ select (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)] $$;
  create publication supabase_realtime;
  grant usage on schema public, auth, storage, extensions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`);
for (const f of fs.readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()) {
  await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit");
}

let fails = 0, ran = 0;
const ok = (c, m, extra) => { ran++; console.log((c ? "  ok    " : "  FAIL  ") + m + (c || extra == null ? "" : "  -- " + JSON.stringify(extra).slice(0, 400))); if (!c) fails++; };
const U = {}; ["owner", "maya", "theo", "ines", "sam"].forEach((k, i) => { U[k] = `00000000-0000-4000-8000-0000000000e${i + 1}`; });
const NAMES = { owner: "Owner", maya: "Maya Test", theo: "Theo Test", ines: "Ines Test", sam: "Sam Test" };
for (const [k, id] of Object.entries(U)) {
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, k + "@example.invalid"]);
  await db.query("insert into public.profiles (id, name) values ($1, $2) on conflict (id) do update set name = excluded.name /* the sign-up trigger already made a nameless row */", [id, NAMES[k]]);
}
// The fixtures: one made-up crag and five climbs on it.
const CRAG = { lat: 47.5, lng: -121.5 };
const north = (m) => ({ lat: CRAG.lat + m / 111320, lng: CRAG.lng });
const pin = (m) => [{ type: "Base", name: "Base of the climb", ...north(m), elev: 2000 }];
await db.exec("set session_replication_role = replica");
await db.query("update public.profiles set is_admin = true where id = $1", [U.owner]);
await db.query("update public.profiles set show_name = true, created_at = now() - interval '30 days'");
await db.query("insert into areas (id, name, path, area_type) values ('t_land', 'Testland', 't_land', 'country')");
await db.query("insert into areas (id, name, parent_id, path, area_type, lat, lng) values ('t_crag', 'Test Crag', 't_land', 't_land.t_crag', 'crag', $1, $2)", [CRAG.lat, CRAG.lng]);
const ROUTES = { r_new: ["Morning Line", null], r_near: ["Second Coffee", pin(100)], r_far: ["Far Corner", pin(-280)], r_keep: ["Old Pin Crack", pin(-280)], r_lock: ["Locked Arete", pin(100)] };
for (const [id, [name, wps]] of Object.entries(ROUTES))
  await db.query("insert into routes (id, area_id, name, discipline, grade, waypoints) values ($1, 't_crag', $2, 'sport', '5.9', $3::jsonb)", [id, name, wps ? JSON.stringify(wps) : null]);
await db.query("insert into route_field_confidence (route_id, field, level, reason) values ('r_lock', 'waypoints', 'high', 'test lock')");
await db.exec("set session_replication_role = origin");

// One request, as one person, under RLS. PGlite is one connection, so requests queue.
let chain = Promise.resolve();
const as = (uid, fn) => (chain = chain.then(async () => {
  await db.exec("begin");
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid || ""]);
    await db.exec("set local role " + (uid ? "authenticated" : "anon"));
    const r = await fn(); await db.exec("commit"); return { data: r };
  } catch (e) { await db.exec("rollback"); if (process.argv.includes("--debug")) console.log("  debug " + e.message); return { error: { message: e.message, code: e.code } }; }
}));
const rows = (uid, sql, p) => as(uid, async () => (await db.query(sql, p)).rows);
const checkIn = async (k, route, m, acc = 8) => { const r = await rows(U[k], "select check_in_at_route_base($1, $2, $3, $4, 5, now()) r", [route, north(m).lat, CRAG.lng, acc]); return r.data ? r.data[0].r : r; };
const board = async () => { const r = await rows(U.sam, "select * from area_top_contributors('t_crag', 10)"); if (r.error) throw new Error(r.error.message); return Object.fromEntries(r.data.map((x) => [Object.keys(U).find((k) => U[k] === x.contributor), +x.n])); };
const base = async (id) => ((await db.query("select waypoints w from routes where id = $1", [id])).rows[0].w || []).find((w) => w.type === "Base");
const gap = (a, m) => (a ? Math.abs((a.lat - north(m).lat) * 111320) : Infinity);
const ledger = async (id) => (await db.query("select action, resolution, climbers from route_base_pin_changes where route_id = $1 order by id", [id])).rows;

// ── the screens ──
let page = null, browser = null, asUser = null;
if (UI) {
  const { build } = await import("esbuild");
  const { chromium } = await import("playwright-core");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cm-base-e2e-"));
  process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));
  const stub = path.join(tmp, "supabase-stub.js");
  fs.writeFileSync(stub, `export const RECOVERY_LINK = false; export const USE_DB = true;
const q = (table) => { const s = { table, f: [], op: "select" }; const b = {
  select: () => b, delete: () => { s.op = "delete"; return b; },
  eq: (c, v) => { s.f.push([c, "=", v]); return b; }, in: (c, v) => { s.f.push([c, "in", v]); return b; }, is: (c) => { s.f.push([c, "null"]); return b; },
  order: (c, o) => { s.order = [c, !(o && o.ascending === false)]; return b; }, limit: (n) => { s.limit = n; return b; },
  then: (a, z) => window.__from(JSON.stringify(s)).then(a, z) };
  const pr = new Proxy(b, { get: (t, k) => k in t ? t[k] : () => { s.unknown = String(k); return pr; } }); return pr; };
export const supabase = { rpc: (fn, args) => { const p = window.__rpc(fn, args || {}); p.single = p.maybeSingle = () => p; return p; }, from: q,
  auth: { getSession: async () => ({ data: { session: null } }), getUser: async () => ({ data: { user: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  channel: () => ({ on() { return this; }, subscribe() { return this; }, track() {}, untrack() {}, unsubscribe() {} }), removeChannel: () => {} };`);
  const J = (p) => JSON.stringify(path.join(ROOT, p));
  const ENTRY = `
import React from "react"; import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import RouteDetail from ${J("RouteDetail.jsx")}; import TopContributors from ${J("src/components/TopContributors.tsx")};
import { BasePinsSection } from ${J("review/DeskSections.jsx")}; import { C } from ${J("ClimbMatchCore.jsx")}; window.__C = C; import { setQueryClient } from ${J("lib/queryClientRef.js")};
const noop = () => {}; let root = null;
window.__show = (what, who, route) => { if (root) root.unmount();
  const qc = new QueryClient({ defaultOptions: { queries: { networkMode: "always", retry: false, staleTime: 60000 } } }); setQueryClient(qc);
  const h = React.createElement; root = createRoot(document.getElementById("root"));
  root.render(h(QueryClientProvider, { client: qc }, what === "desk" ? h(BasePinsSection, {}) : h("div", { style: { maxWidth: 520 } },
    h(RouteDetail, { route, who, initialSubTab: "planner", onBack: noop, onSubTab: noop, onLogClimb: noop, contribs: [], myReports: [], connections: [], comments: {}, hzVotes: {}, sunReports: {}, gearEdits: {}, diffRatings: {}, crewsForRoute: [], myStars: {}, presence: null }),
    h("div", { id: "top", style: { padding: 16 } }, h(TopContributors, { areaId: "t_crag", compact: true }))))); };`;
  const out = path.join(tmp, "bundle.js");
  await build({ stdin: { contents: ENTRY, resolveDir: ROOT, loader: "js" }, bundle: true, format: "iife", platform: "browser", outfile: out, logLevel: "error", jsx: "automatic",
    loader: { ".jsx": "jsx", ".png": "dataurl", ".svg": "dataurl" }, define: { "import.meta.env": JSON.stringify({ VITE_USE_DB: "true", BASE_URL: "/" }), "process.env.NODE_ENV": '"development"' },
    plugins: [{ name: "sb", setup(b) { b.onResolve({ filter: /^\.{1,2}\/(.*\/)?supabase(\.js)?$/ }, () => ({ path: stub })); } }] });
  browser = await chromium.launch({ channel: "chrome" });
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(40000);
  page.on("pageerror", (e) => ok(false, "a screen threw: " + e.message));
  const ident = (s) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error("bad identifier " + s); return '"' + s + '"'; };
  await page.exposeFunction("__rpc", (fn, args) => as(asUser, async () => {
    const ks = Object.keys(args), r = await db.query(`select * from ${ident(fn)}(${ks.map((k, i) => ident(k) + " => $" + (i + 1)).join(", ")})`, ks.map((k) => args[k]));
    const one = r.fields.length === 1 && r.fields[0].name === fn; return one ? (r.rows.length ? r.rows[0][fn] : null) : r.rows; }));
  // The tables these screens must read for real; anything else the page asks for is answered "none".
  await page.exposeFunction("__from", (json) => { const s = JSON.parse(json);
    if (!["route_base_pin_changes", "routes", "profiles", "route_base_checkins"].includes(s.table) || s.unknown) return { data: [], error: null, count: 0 };
    const p = []; const w = s.f.map(([c, o, v]) => { if (o === "null") return ident(c) + " is null"; p.push(v); return o === "=" ? `${ident(c)}::text = $${p.length}` : `${ident(c)}::text = any($${p.length}::text[])`; }).join(" and ");
    const cols = s.table === "profiles" ? "id, public_name as name, username, avatar, show_name" /* the twins lib/profileCols.js reads */ : "*";
    return rows(asUser, s.op === "delete" ? `delete from ${ident(s.table)} where ${w || "false"} returning id` : `select ${cols} from ${ident(s.table)}${w ? " where " + w : ""}${s.order ? " order by " + ident(s.order[0]) + (s.order[1] ? "" : " desc") : ""}${s.limit ? " limit " + (+s.limit) : ""}`, p); });
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;background:#12110f;color:#f1ede6;font-family:-apple-system,sans-serif}</style><div id="root"></div><script>
    window.__at = null; Object.defineProperty(navigator, "geolocation", { value: { clearWatch: clearInterval, getCurrentPosition() {}, watchPosition: (cb) => { let i = 0; return setInterval(() => { i++; cb({ coords: { latitude: window.__at.lat + (i % 3) * 5e-6, longitude: window.__at.lng, accuracy: 6 + i % 3, speed: 0 }, timestamp: Date.now() }); }, 1600); } } });
  </script><script>${fs.readFileSync(out, "utf8").replace(/<\/script/g, "<\\/script")}</script>`);
}
const card = () => page.locator("xpath=//*[normalize-space(text())='BASE OF THE CLIMB']/ancestor::div[contains(@style,'border-radius: 12px')][1]").first();
const shot = async (loc, name) => { if (SHOTS) await loc.screenshot({ path: path.join(SHOTS, name + ".png") }); };
const openRoute = async (k, id) => { asUser = U[k]; const wps = (await db.query("select waypoints w from routes where id = $1", [id])).rows[0].w || [];
  await page.evaluate((a) => window.__show("route", ...a), [U[k], { id, name: ROUTES[id][0], grade: "5.9", gradeSystem: "yds", discipline: "sport", pitches: 1, mountainId: "t_crag", waypoints: wps, _dbArea: { id: "t_crag", name: "Test Crag", areaType: "crag", ...CRAG } }]);
  await card().waitFor(); await card().getByText(/^(Checked in|✓ Confirmed)/).first().waitFor(); };
const tapCheckIn = async (m) => { await page.evaluate((p) => { window.__at = p; }, north(m)); await card().getByRole("button", { name: /^I’m at the base/ }).click(); };
const desk = async (k) => { asUser = U[k]; await page.setViewportSize({ width: 860, height: 900 }); const css = (/const CSS = `([\s\S]*?)`;/.exec(fs.readFileSync(path.join(ROOT, "review/ReviewDesk.jsx"), "utf8")) || [])[1] || "";
  await page.evaluate((t) => { const e = document.createElement("style"); e.textContent = t.replace(/\$\{C\.(\w+)\}/g, (_, k) => window.__C[k]); document.head.append(e); window.__show("desk"); }, css); await page.waitForFunction(() => document.body.innerText.includes("Every climb checked in at") && !document.body.innerText.includes("Loading…") && document.body.innerText.includes("Far Corner")); };

try {
  console.log("\n1. a climb with no start on file: three climbers check in");
  ok((await checkIn("maya", "r_new", 2000)).reason === "too_far", "2 km away is refused");
  ok((await checkIn("maya", "r_new", 0, 120)).reason === "accuracy", "a vague GPS reading is refused");
  ok((await checkIn("maya", "r_new", 0)).ok === true && (await checkIn("theo", "r_new", 6)).ok === true, "two climbers at the base are accepted");
  ok(!(await base("r_new")) && Object.keys(await board()).length === 0, "two is not enough: no pin yet, and nobody has points", await board());
  if (UI) {
    await openRoute("ines", "r_new"); await shot(card(), "1-before");
    ok(/Checked in on-site by 2 climbers/.test(await card().innerText()), "the third climber's page shows the spot with 2 climbers");
    await tapCheckIn(2000); await card().locator('[role="status"]').filter({ hasNotText: /Getting a steady|Checking your/ }).waitFor(); await shot(card(), "2-refused-2km");
    ok(!/You’re checked in/.test(await card().innerText()), "tapping the button 2 km away is refused on screen");
    await tapCheckIn(3); await card().getByText(/You’re checked in/).waitFor(); await card().getByText(/Confirmed on-site by 3 climbers/).waitFor(); await shot(card(), "3-checked-in");
    ok(/earns you 2 contribution points/.test(await card().innerText()), "tapping it at the base checks them in and names the points", await card().innerText());
    await openRoute("ines", "r_new"); await page.locator("#top").getByText("2 pts").first().waitFor(); await page.locator("#top").getByText(/ines/i).first().waitFor().catch(async () => ok(false, "the board names the climber", await page.locator("#top").innerText())); await shot(page.locator("#top"), "4-top-contributors");
    ok((await page.locator("#top").innerText()).split("2 pts").length === 4, "TOP CONTRIBUTORS lists all three with 2 pts", await page.locator("#top").innerText());
  } else await checkIn("ines", "r_new", 3);
  const b1 = await board();
  ok(b1.maya === 2 && b1.theo === 2 && b1.ines === 2 && !b1.sam, "each of the three has 2 points", b1);
  ok(gap(await base("r_new"), 3) < 3, "the route now has a Base pin where they stood", await base("r_new"));
  await checkIn("ines", "r_new", 3); ok((await board()).ines === 2, "checking in again does not add points");
  await checkIn("sam", "r_new", 300); ok(!(await board()).sam, "a fourth climber 300 m off earns nothing");
  ok(gap(await base("r_new"), 3) < 3, "...and does not move the pin");

  console.log("\n2. a pin 100 m off moves on its own; one 280 m off waits for the owner; a locked one waits too");
  for (const r of ["r_near", "r_far", "r_keep", "r_lock"]) for (const k of ["maya", "theo", "ines"]) { const x = await checkIn(k, r, 0); if (!x.ok) ok(false, k + " at " + r, x); }
  ok(gap(await base("r_near"), 0) < 2 && (await ledger("r_near"))[0].action === "moved", "100 m: moved", await ledger("r_near"));
  ok(gap(await base("r_far"), -280) < 2 && (await ledger("r_far"))[0].action === "held", "280 m: held, pin unmoved", await ledger("r_far"));
  ok(gap(await base("r_lock"), 100) < 2 && (await ledger("r_lock")).map((x) => x.action).join() === "held", "locked: held, pin unmoved, and no line claims it moved", await ledger("r_lock"));
  ok((await board()).maya === 4, "points only for the two climbs whose pin is where they stood", await board());

  console.log("\n3. the owner's Review desk");
  const no = await rows(U.maya, "select * from admin_base_checkins()"); ok(!!no.error, "a climber cannot read the desk's list", no);
  const anon = await rows(null, "select * from admin_base_checkins()"); ok(!!anon.error, "nor can a visitor", anon);
  const led = await rows(U.maya, "select * from route_base_pin_changes"); ok(!!led.error || led.data.length === 0, "nor the pin log", led);
  const list = (await rows(U.owner, "select * from admin_base_checkins()")).data || [];
  ok(list.length === 5 && !Object.keys(list[0]).some((k) => /user|name/.test(k)), "the owner sees all five climbs, and no climber's name", list);
  const held = async (r) => (await db.query("select id from route_base_pin_changes where route_id = $1 and action = 'held'", [r])).rows[0].id;
  if (UI) {
    await desk("owner"); await shot(page.locator("#root"), "5-desk"); const t = await page.evaluate(() => document.body.innerText);
    ok(["Far Corner", "Old Pin Crack", "Locked Arete"].every((n) => t.split("Pins moved by check-ins")[0].includes(n)), "three climbs wait for a decision");
    ok(/Second Coffee/.test(t.split("Pins moved by check-ins")[1].split("Every climb checked in at")[0]), "the automatic move is listed");
    const waiting = page.locator("table", { hasText: "Locked Arete" }).first();
    const row = (n) => waiting.locator("tr", { hasText: n });
    await row("Far Corner").getByRole("button", { name: "Move the pin here" }).click(); await page.getByText("Moved the Base pin to the spot").waitFor(); await row("Far Corner").waitFor({ state: "detached" });
    await row("Old Pin Crack").getByRole("button", { name: "Keep the pin on file" }).click(); await page.getByText("Kept the Base pin on file").waitFor(); await row("Old Pin Crack").waitFor({ state: "detached" });
    await shot(page.locator("#root"), "6-desk-after");
  } else { await rows(U.owner, "select resolve_base_pin_hold($1, true)", [await held("r_far")]); await rows(U.owner, "select resolve_base_pin_hold($1, false)", [await held("r_keep")]); }
  ok(gap(await base("r_far"), 0) < 2, "Move: the pin is where they stood");
  ok(gap(await base("r_keep"), -280) < 2 && (await ledger("r_keep"))[0].resolution === "kept", "Keep: the pin stayed", await ledger("r_keep"));
  const b2 = await board(); ok(b2.maya === 6, "the approved spot earned 2 more; the one turned down earned nothing", b2);
  await rows(U.owner, "select resolve_base_pin_hold($1, true)", [await held("r_lock")]);
  ok(gap(await base("r_lock"), 0) < 2 && (await board()).maya === 8, "the owner can move a locked pin, and it then pays");

  console.log("\n4. taking a check-in back");
  await rows(U.ines, "delete from route_base_checkins where route_id = 'r_near' and user_id = $1", [U.ines]);
  const b3 = await board(); ok(b3.ines === 6 && b3.maya === 6, "below three climbers the spot is unconfirmed, so its points go", b3);
  ok(gap(await base("r_near"), 0) < 2, "...and the pin stays");
} catch (e) { ok(false, "stopped: " + e.stack); if (page && SHOTS) await page.screenshot({ path: path.join(SHOTS, "stopped.png") }).catch(() => {}); }
if (browser) await browser.close();
const want = UI ? 29 : 23;
if (!fails && ran < want) { console.log(`FAIL: ${ran} checks ran, expected at least ${want}`); fails++; }
console.log(`\n${ran - fails}/${ran} passed`);
process.exit(fails ? 1 : 0);
