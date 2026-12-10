// verify-0643-ledger-overturn-pglite.mjs: replays every migration into PGlite and proves 0643. An edit the owner
// approves rewrites the research ledger's row for that column (value, method 'owner', still locked, the old value and
// its sources kept as history) once 0642 has written the column; a field the page only overlays leaves the ledger's
// value and marks a locked row disputed; taking the approval back restores the row, in either order when two
// approvals are stacked; the field stays High throughout; the ledger stays unreadable to a climber.
// No production database: node scripts/oneoff/verify-0643-ledger-overturn-pglite.mjs. Exits 1 on failure.
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { ltree } from "@electric-sql/pglite/contrib/ltree";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";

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

const U = { owner: "00000000-0000-4000-8000-0000000000d1", climber: "00000000-0000-4000-8000-0000000000d2", other: "00000000-0000-4000-8000-0000000000d3" };
for (const [k, id] of Object.entries(U)) {
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, k + "@example.invalid"]);
  await db.query("insert into public.profiles (id, name) values ($1, $2) on conflict (id) do nothing", [id, "Climber " + k]);
}
await db.exec("set session_replication_role = replica");
await db.query("update public.profiles set is_admin = true where id = $1", [U.owner]);
await db.query("update public.profiles set created_at = now() - interval '30 days'");
await db.exec("set session_replication_role = origin");

let fails = 0;
const ok = (cond, msg, extra) => { console.log((cond ? "  ok    " : "  FAIL  ") + msg + (cond || !extra ? "" : "  -- " + extra)); if (!cond) fails++; };
async function as(who, fn) {
  await db.exec("begin");
  try {
    if (who) { await db.query("select set_config('request.jwt.claim.sub', $1, true)", [U[who]]); await db.exec("set local role authenticated"); }
    else { await db.query("select set_config('request.jwt.claim.sub', '', true)"); await db.exec("set local role anon"); }
    const r = await fn(); await db.exec("commit"); return { r };
  } catch (e) { await db.exec("rollback"); return { e }; }
}
const q = (sql, p) => db.query(sql, p);
const errOf = (x) => (x.e ? x.e.message : "");

const R = (await q("select id, area_id from public.routes where area_id is not null limit 1")).rows[0];
if (!R) throw new Error("the replay seeded no route with an area");
await db.exec("set session_replication_role = replica");
await q("update public.routes set lat = 48.0, lng = -121.0, discipline = 'sport', grade = '5.9', pitches = 3, bolts = null, waypoints = null, overview = 'The old overview of this climb.' where id = $1", [R.id]);
await db.exec("set session_replication_role = origin");

// The research ledger as a batch leaves it (service key only: written here as the database owner).
const EV2 = [{ url: "https://example.org/guide", fact: "3 pitches" }, { url: "https://example.net/topo", fact: "three pitches" }];
const led = (field, value, method, level, ev) => q(
  "insert into public.route_field_evidence (route_id, field, value, method, level, evidence, batch) values ($1, $2, $3::jsonb, $4, $5, $6::jsonb, 'batch-test')",
  [R.id, field, JSON.stringify(value), method, level, JSON.stringify(ev || EV2)]);
await led("pitches", 3, "agree-2", "locked");
await led("grade", "5.9", "agree-2", "locked");
await led("waypoints", [{ name: "Trailhead", lat: 48.01, lng: -121.02 }], "measured", "locked", [{ measurement: "the lot on the 1:24k quad", fact: "48.01,-121.02" }]);
await led("waypoints/Trailhead", "Trailhead@48.01,-121.02", "measured", "locked", [{ measurement: "the lot on the 1:24k quad", fact: "48.01,-121.02" }]);
await led("overview", "The old overview of this climb.", "single-source", "unconfirmed", [EV2[0]]);

const WHY = "The 2024 guidebook and the topo both show a different value.";
const edit = (who, field, value, reason) => as(who, async () => (await q(
  "insert into public.contributions (kind, route_id, field, value, contributor, reason) values ('field', $1, $2, $3::jsonb, $4, $5) returning id",
  [R.id, field, JSON.stringify(value), U[who], reason || null])).rows[0].id);
const approve = (id) => as("owner", () => q("select public.approve_field_contribution($1)", [id]));
const takeBack = (id) => as("owner", () => q("select public.withdraw_approval($1, 'A second look says the earlier value was right')", [id]));
const L = async (field) => (await q("select value, method, level, evidence, history, batch from public.route_field_evidence where route_id = $1 and field = $2", [R.id, field])).rows[0] || null;
const col = async (c) => (await q("select to_jsonb(r) -> $2 v from public.routes r where r.id = $1", [R.id, c])).rows[0].v;
const lvl = async (f) => (await q("select public.route_field_level($1, $2) l", [R.id, f])).rows[0].l;
const conf = async (f) => (await q("select reason from public.route_field_confidence where route_id = $1 and field = $2", [R.id, f])).rows[0]?.reason || null;
const must = async (x, what) => { if (x.e) throw new Error(what + ": " + x.e.message); return x.r; };

console.log("\n1. an approved correction to a locked, written field");
ok((await lvl("pitchCount")) === "high" && /^research:/.test(await conf("pitchCount")), "the ledger's lock shows as High on the page");
const a = await must(await edit("climber", "pitchCount", 4, WHY), "send");
let l = await L("pitches");
ok(l.value === 3 && l.method === "agree-2" && l.history.length === 0, "a WAITING correction changes nothing in the ledger");
await must(await approve(a), "approve");
l = await L("pitches");
ok((await col("pitches")) === 4, "the column takes the approved value");
ok(l.value === 4 && l.method === "owner" && l.level === "locked", "the ledger row takes it, as the owner's, and stays locked", JSON.stringify(l));
ok(l.evidence.length === 1 && l.evidence[0].contribution === a, "its evidence names the approval");
ok(l.history.length === 1 && l.history[0].value === 3 && l.history[0].method === "agree-2" && l.history[0].evidence.length === 2 && l.history[0].overturned_by === a, "the old value and its two sources are kept as history");
ok((await lvl("pitchCount")) === "high", "the field is still High");

console.log("\n2. taking that approval back");
await must(await takeBack(a), "take back");
l = await L("pitches");
ok((await col("pitches")) === 3, "the column goes back");
ok(l.value === 3 && l.method === "agree-2" && l.level === "locked" && l.evidence.length === 2 && l.batch === "batch-test", "the ledger row is the research record again, sources and all", JSON.stringify(l));
ok(l.history.length === 0, "and its history is as it was");
ok((await lvl("pitchCount")) === "high" && /^research: agree-2/.test((await conf("pitchCount")) || ""), "the field is High again from the ledger, not left unlocked", await conf("pitchCount"));

console.log("\n3. two approvals, taken back newest first");
const b1 = await must(await edit("climber", "pitchCount", 4, WHY), "send"); await must(await approve(b1), "approve");
const b2 = await must(await edit("other", "pitchCount", 5, WHY), "send"); await must(await approve(b2), "approve");
l = await L("pitches");
ok(l.value === 5 && l.history.length === 1 && l.history[0].value === 3 && (await col("pitches")) === 5, "the second approval replaces the first, with the research record kept once underneath");
await must(await takeBack(b2), "take back");
l = await L("pitches");
ok(l.value === 4 && l.method === "owner" && l.evidence[0].contribution === b1 && (await col("pitches")) === 4, "taking the second back returns to the first approval, ledger and column", JSON.stringify(l));
await must(await takeBack(b1), "take back");
l = await L("pitches");
ok(l.value === 3 && l.method === "agree-2" && l.history.length === 0 && (await col("pitches")) === 3, "taking the first back returns to the research record");

console.log("\n4. two approvals, taken back oldest first");
const c1 = await must(await edit("climber", "pitchCount", 4, WHY), "send"); await must(await approve(c1), "approve");
const c2 = await must(await edit("other", "pitchCount", 5, WHY), "send"); await must(await approve(c2), "approve");
await must(await takeBack(c1), "take back");
l = await L("pitches");
ok(l.value === 5 && l.method === "owner" && l.evidence[0].contribution === c2 && (await col("pitches")) === 5, "taking the OLDER one back leaves the newer approval in place", JSON.stringify(l));
await must(await takeBack(c2), "take back");
l = await L("pitches");
ok(l.value === 3 && l.method === "agree-2" && l.level === "locked" && l.history.length === 0, "taking the newer one back skips the withdrawn approval and returns to the research record", JSON.stringify(l));
ok((await col("pitches")) === 3, "and so does the column");

console.log("\n5. the grade");
const g = await must(await edit("climber", "grade", "5.10a", WHY), "send"); await must(await approve(g), "approve");
l = await L("grade");
ok((await col("grade")) === "5.10a" && l.value === "5.10a" && l.method === "owner" && l.level === "locked" && l.history[0].value === "5.9", "an approved grade overturns the ledger's grade", JSON.stringify(l));
await must(await takeBack(g), "take back");
l = await L("grade");
ok((await col("grade")) === "5.9" && l.value === "5.9" && l.method === "agree-2" && l.history.length === 0, "and taking it back restores both");

console.log("\n6. a field the page overlays (not written to its column)");
const w = await must(await edit("climber", "waypoints", [{ name: "Trailhead", lat: 48.012, lng: -121.021 }, { name: "Base", lat: 48.02, lng: -121.03 }], WHY), "send");
await must(await approve(w), "approve");
let lw = await L("waypoints"), lp = await L("waypoints/Trailhead");
ok((await col("waypoints")) === null, "the column is not written");
ok(lw.level === "disputed" && lw.method === "measured" && lw.value[0].lat === 48.01 && lw.history.length === 1, "the ledger row keeps its value and is marked disputed", JSON.stringify(lw));
ok(lp.level === "disputed" && lp.history.length === 1, "and so is the per-pin row");
ok((await lvl("waypoints")) === "high", "the page still shows it High (approved by ClimbMatch)");
await must(await takeBack(w), "take back");
lw = await L("waypoints"); lp = await L("waypoints/Trailhead");
ok(lw.level === "locked" && lw.history.length === 0 && lp.level === "locked" && lp.history.length === 0, "taking it back locks both rows again", JSON.stringify(lw));

console.log("\n7. an unlocked ledger row, and a field with no ledger row");
const o = await must(await edit("climber", "overview", "A new overview of this climb, written after climbing it last week."), "send");
await must(await approve(o), "approve");
l = await L("overview");
ok(l.value === "A new overview of this climb, written after climbing it last week." && l.method === "owner" && l.level === "unconfirmed", "an unconfirmed paragraph takes the value and is NOT locked by it", JSON.stringify(l));
const bo = await must(await edit("climber", "bolts", 9), "send"); await must(await approve(bo), "approve");
ok((await col("bolts")) === 9 && (await L("bolts")) === null, "a field with no ledger row gets none");

console.log("\n8. the ledger stays private");
const peek = await as("climber", () => q("select count(*)::int n from public.route_field_evidence"));
ok(!!peek.e || peek.r.rows[0].n === 0, "a climber still reads nothing from the ledger");

console.log("\n9. ONE approval call over two climbers' differing values (the desk groups close values)");
const x1 = await must(await edit("climber", "pitchCount", 4, WHY), "send");
const x2 = await must(await edit("other", "pitchCount", 5, WHY), "send");
await must(await as("owner", () => q("select public.approve_field_contribution($1, null, $2::uuid[])", [x1, [x2]])), "approve both");
l = await L("pitches");
ok((await col("pitches")) === 4, "the column holds the value of the row the reviewer PICKED, not the newest row's");
ok(l.value === 4 && l.method === "owner" && l.level === "locked" && l.history.length === 1 && l.evidence[0].contribution === x1 && l.evidence[0].by === "owner", "the ledger row is that approval's, still LOCKED, with one history entry, and says who approved", JSON.stringify(l));
await must(await takeBack(x1), "take back");
l = await L("pitches");
ok((await col("pitches")) === 5 && l.value === 5 && l.method === "owner" && l.level === "locked" && l.evidence[0].contribution === x2, "taking that one back leaves the OTHER approval, in the column and the ledger", JSON.stringify(l));
ok(l.history.length === 1 && l.history[0].method === "agree-2", "with the research record still underneath it");
await must(await takeBack(x2), "take back");
l = await L("pitches");
ok((await col("pitches")) === 3 && l.value === 3 && l.method === "agree-2" && l.level === "locked" && l.history.length === 0, "taking both back returns to the research record", JSON.stringify(l));

console.log("\n10. a ledger row the owner set by hand (method 'owner', no approval behind it)");
await db.exec("set session_replication_role = replica");
await q("update public.routes set max_angle = 80 where id = $1", [R.id]);
await db.exec("set session_replication_role = origin");
await led("max_angle", 80, "owner", "locked", [{ owner: true, fact: "measured on the wall by the owner" }]);
const h1 = await must(await edit("climber", "angle", 85, WHY), "send"); await must(await approve(h1), "approve");
l = await L("max_angle");
ok(l.value === 85 && l.evidence[0].contribution === h1 && l.history.length === 1, "an approval overturns it");
await must(await takeBack(h1), "take back");
l = await L("max_angle");
ok((await col("max_angle")) === 80 && l.value === 80 && l.method === "owner" && l.level === "locked" && !l.evidence[0].contribution && l.history.length === 0, "taking it back returns to the hand-set row", JSON.stringify(l));

console.log("\n11. Unlock on the desk's Locks tab");
ok((await lvl("pitchCount")) === "high" && /^research:/.test((await conf("pitchCount")) || ""), "the pitch count is locked by the ledger's mirror");
const un = await as("owner", () => q("select public.set_route_field_confidence($1, 'pitchCount', null, null)", [R.id]));
ok(!un.e && (await conf("pitchCount")) === null && (await lvl("pitchCount")) !== "high", "the owner's Unlock really unlocks a research lock", errOf(un) || ("still " + (await conf("pitchCount"))));
ok((await L("pitches")).level === "locked", "and the ledger's own record is untouched");

console.log("\n12. two GRADE approvals, taken back older first (the page's earlier value is the other approval's)");
const g1 = await must(await edit("climber", "grade", "5.10a", WHY), "send"); await must(await approve(g1), "approve");
const g2 = await must(await edit("other", "grade", "5.10b", WHY), "send"); await must(await approve(g2), "approve");
await must(await takeBack(g1), "take back");
ok((await col("grade")) === "5.10b" && (await L("grade")).value === "5.10b", "taking the older back leaves the newer grade");
await must(await takeBack(g2), "take back");
l = await L("grade");
ok((await col("grade")) === "5.9", "taking the newer back returns the COLUMN to the original grade, not to the withdrawn one", String(await col("grade")));
ok(l.value === "5.9" && l.method === "agree-2" && l.level === "locked" && l.history.length === 0, "and the ledger agrees with it", JSON.stringify(l));

console.log("\n13. a ledger row a batch wrote AFTER the approval, agreeing with it");
await q("delete from public.route_field_evidence where route_id = $1 and field = 'bolts'", [R.id]);
ok((await col("bolts")) === 9, "(bolts holds an approved 9, with no ledger row)");
await led("bolts", 9, "agree-2", "locked");
await must(await takeBack(bo), "take back");
l = await L("bolts");
ok((await col("bolts")) === null && l.value === 9 && l.level === "disputed", "taking the approval back returns the column and marks that row disputed, not locked at a value the column lost", JSON.stringify(l) + " col " + (await col("bolts")));

console.log("\n14. an approval the column REFUSES, stacked with one it accepts");
await db.exec("set session_replication_role = replica");
await q("update public.routes set sun = 'Morning sun' where id = $1", [R.id]);
await db.exec("set session_replication_role = origin");
await led("sun", "Morning sun", "agree-2", "locked");
const LONG = "Sun reaches the wall " + "late in the day and stays ".repeat(12) + "until dusk.";
const s1 = await must(await edit("climber", "sun", "Afternoon sun", WHY), "send"); await must(await approve(s1), "approve");
const s2 = await must(await edit("other", "sun", LONG, WHY), "send");
const s2a = await approve(s2);
if (s2a.e) { ok(true, "(the long value is refused before approval here; the stacked case cannot arise) " + errOf(s2a).slice(0, 60)); }
else {
  ok((await col("sun")) === "Afternoon sun", "the column refuses the long value and keeps the accepted one");
  await must(await takeBack(s1), "take back");
  l = await L("sun");
  ok((await col("sun")) === "Morning sun", "taking the accepted one back returns the column to its original, not left at the withdrawn value", String(await col("sun")));
  ok(l.value === "Morning sun" && l.level === "disputed" && l.method === "agree-2", "the ledger returns to its record, disputed while the refused approval still stands", JSON.stringify(l));
  await must(await takeBack(s2), "take back");
  l = await L("sun");
  ok((await col("sun")) === "Morning sun" && l.value === "Morning sun" && l.level === "locked" && l.history.length === 0, "taking that back too locks it again as it was", JSON.stringify(l));
}

console.log("\n15. the author of an approved edit deletes their account (the delete-account function's two statements)");
const page = async (f) => (await q("select public.route_field_page_value($1, $2) v", [R.id, f])).rows[0].v;
const dw = await must(await edit("climber", "waypoints", [{ name: "Trailhead", lat: 48.013, lng: -121.022 }, { name: "Base", lat: 48.021, lng: -121.031 }], WHY), "send");
await must(await approve(dw), "approve");
const dp = await must(await edit("climber", "ropeNote", "A 60 m rope is enough."), "send");
const pageBefore = JSON.stringify(await page("waypoints"));
// exactly what supabase/functions/delete-account/index.ts runs with the service key
await q("update public.contributions set contributor = null, reason = null where contributor = $1 and kind = 'field' and status = 'approved'", [U.climber]);
await q("delete from public.contributions where contributor = $1", [U.climber]);
const kept = (await q("select contributor, reason, status from public.contributions where id = $1", [dw])).rows[0];
ok(JSON.stringify(await page("waypoints")) === pageBefore, "the approved pins are still on the page");
ok(!!kept && kept.status === "approved" && kept.contributor === null && kept.reason === null, "the approved edit stays, with no author and no 'why'", JSON.stringify(kept));
ok((await q("select count(*)::int n from public.contributions where id = $1", [dp])).rows[0].n === 0, "their waiting edit is deleted");
ok((await q("select count(*)::int n from public.contributions where contributor = $1", [U.climber])).rows[0].n === 0, "nothing in the table names them any more");
const dt = await takeBack(dw);
lw = await L("waypoints");
ok(!dt.e && lw.level === "locked" && lw.history.length === 0 && JSON.stringify(await page("waypoints")) !== pageBefore, "the owner can still take that approval back, and the ledger returns to its record", errOf(dt) || JSON.stringify(lw));

console.log(fails ? `\nverify-0643: ${fails} FAILED` : "\nverify-0643: ok — an approval overturns the ledger and the column; taking it back restores both");
process.exit(fails ? 1 : 0);
