// verify-0642-approved-route-edits-pglite.mjs: replays every migration into PGlite and proves 0642. An approved ROUTE
// edit is written into its routes column in the column's units and shape; a field left overlay-only is not; a value
// the column refuses leaves the approval standing; taking approvals back puts the column back (and never undoes
// someone else's later write); the grade write-back reaches alpine and mountaineering.
// No production database: node scripts/oneoff/verify-0642-approved-route-edits-pglite.mjs. Exits 1 on failure.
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

const U = { owner: "00000000-0000-4000-8000-0000000000d1", climber: "00000000-0000-4000-8000-0000000000d2" };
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
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [U[who]]); await db.exec("set local role authenticated");
    const r = await fn(); await db.exec("commit"); return { r };
  } catch (e) { await db.exec("rollback"); return { e }; }
}
const q = (sql, p) => db.query(sql, p);
const errOf = (x) => (x && x.e ? x.e.message : "");

const R = (await q("select id, area_id from public.routes where area_id is not null limit 1")).rows[0];
if (!R) throw new Error("the replay seeded no route with an area");
await db.exec("set session_replication_role = replica");
await q(`update public.routes set lat = 48.0, lng = -121.0, discipline = 'trad', grade = '5.9', grade_system = 'yds', grade_num = 9,
  aspect = 'S', gain_ft = 2000, pitches = 3, length_m = 100, hazards = '{Rockfall}', watch_out = null, best_season = 'July',
  waypoints = '[{"type":"trailhead","name":"TH","lat":48.0,"lng":-121.0}]'::jsonb, glacier_travel = null, extra_facts = null where id = $1`, [R.id]);
await db.exec("set session_replication_role = origin");
const col = async (c) => (await q(`select ${c} as v from public.routes where id = $1`, [R.id])).rows[0].v;
const edit = (who, field, value) => as(who, async () => (await q(
  "insert into public.contributions (kind, route_id, field, value, contributor) values ('field', $1, $2, $3::jsonb, $4) returning id",
  [R.id, field, JSON.stringify(value), U[who]])).rows[0].id);
const approve = (id, value) => as("owner", () => q("select public.approve_field_contribution($1, $2::jsonb)", [id, value === undefined ? null : JSON.stringify(value)]));
const withdraw = (id) => as("owner", () => q("select public.withdraw_approval($1, 'Taking this back after another look')", [id]));
// An approval locks the field (High), and a locked field takes no new edit from a climber; each case here is a
// fresh edit of a field an earlier case may have approved, so the lock is lifted first (test set-up only).
async function approved(field, value, adjusted) {
  await q("delete from public.route_field_confidence where route_id = $1 and field = $2", [R.id, field]);
  const e = await edit("owner", field, value); if (e.e) return e;
  const a = await approve(e.r, adjusted); return a.e ? a : { r: e.r };
}

console.log("\n1. an approval writes the column, in its units and shape");
for (const [f, v, c, want, why] of [
  ["gain", 1000, "gain_ft", 3281, "gain sent in metres lands in gain_ft as feet"],
  ["length", 500, "length_m", 152, "height sent in feet lands in length_m as metres"],
  ["pitchCount", "5", "pitches", 5, "a pitch count typed as text"],
  ["dist", 4.25, "dist_km", "4.250", "distance in km"],
  ["highPointFt", 8200, "high_point_ft", 8200, "high point in feet"],
  ["fa", "  A. Climber, 1972  ", "fa", "A. Climber, 1972", "text is trimmed"],
  ["watchOut", "Loose block at the second bolt\n\n ; \nWasps in August", "watch_out", ["Loose block at the second bolt", "Wasps in August"], "one per line, punctuation-only lines dropped"],
  ["haz", "Rockfall, Loose rock", "hazards", ["Rockfall", "Loose rock"], "a comma list becomes text[]"],
  ["altNames", "The Prow,  Big Nose", "alt_names", ["The Prow", "Big Nose"], "also-known-as names"],
  ["extraFacts", "Bolted by: The Smiths\nno colon here\nFirst bolted: 1994", "extra_facts", [{ label: "Bolted by", value: "The Smiths" }, { label: "First bolted", value: "1994" }], "other details split at the first colon"],
  ["glacierTravel", "yes", "glacier_travel", "yes", "a yes/no fact"],
]) {
  const x = await approved(f, v);
  const got = await col(c);
  ok(!x.e && JSON.stringify(got) === JSON.stringify(want), why, errOf(x) || JSON.stringify(got));
}
const adj = await approved("pitchCount", 6, 7);
ok(!adj.e && (await col("pitches")) === 7, "the owner's adjusted value is the one written", errOf(adj));

console.log("\n2. what is left to the page's overlay");
const wp0 = JSON.stringify(await col("waypoints"));
const wx = await approved("waypoints", [{ type: "trailhead", name: "TH", lat: 48.0, lng: -121.0 }, { type: "summit", name: "Top", lat: 48.01, lng: -121.01 }]);
ok(!wx.e && JSON.stringify(await col("waypoints")) === wp0, "waypoints stay overlay-only (column unchanged)", errOf(wx));
const gb = await approved("glacierTravel", "maybe");
ok(!gb.e && (await col("glacier_travel")) === "yes", "a value the column refuses: the approval stands, the column keeps its value", errOf(gb));
const nm = await col("name");
const nx = await approved("name", "");
ok(!nx.e && (await col("name")) === nm, "an empty name is never written (a route always has a name)", errOf(nx));
const bs = await approved("bestSeason", "");
ok(!bs.e && (await col("best_season")) === null, "an approved removal clears the column", errOf(bs));

console.log("\n3. taking approvals back puts the column back");
const a1 = await approved("aspect", "N");
ok(!a1.e && (await col("aspect")) === "N", "first approval writes N over S", errOf(a1));
const p1 = (await q("select prior_column from public.contributions where id = $1", [a1.r])).rows[0].prior_column;
ok(p1 && p1.v === "S", "it recorded the column's S", JSON.stringify(p1));
const a2 = await approved("aspect", "E");
const p2 = (await q("select prior_column from public.contributions where id = $1", [a2.r])).rows[0].prior_column;
ok((await col("aspect")) === "E" && p2 && p2.v === "S", "a second approval writes E and carries S forward", JSON.stringify(p2));
ok(!(await withdraw(a2.r)).e && (await col("aspect")) === "N", "taking the newer back writes the one still approved (N)");
ok(!(await withdraw(a1.r)).e && (await col("aspect")) === "S", "taking the last one back restores S");
const g1 = await approved("loss", 1500);
ok((await col("loss_ft")) === 4921, "loss written", String(await col("loss_ft")));
await db.exec("set session_replication_role = replica");
await q("update public.routes set loss_ft = 5000 where id = $1", [R.id]);
await db.exec("set session_replication_role = origin");
ok(!(await withdraw(g1.r)).e && (await col("loss_ft")) === 5000, "a later write by someone else is not undone by taking the approval back");
await db.exec("set session_replication_role = replica");
const old = (await q("insert into public.contributions (kind, route_id, field, value, contributor, status, reviewed_by, reviewed_at) values ('field', $1, 'rock', '\"granite\"', $2, 'approved', $3, now()) returning id", [R.id, U.climber, U.owner])).rows[0].id;
await q("update public.routes set rock = 'gneiss' where id = $1", [R.id]);
await db.exec("set session_replication_role = origin");
ok(!(await withdraw(old)).e && (await col("rock")) === "gneiss", "an approval from before 0642 (it never wrote the column) is taken back without touching it");

console.log("\n4. the grade reaches alpine and mountaineering");
async function gradeOn(disc, sys, g0, g1v) {
  await db.exec("set session_replication_role = replica");
  // Each case starts from a route with NO grade approvals standing: the column takes the latest approved
  // grade its scale accepts, so an approval left over from the case before would be written instead.
  await q("delete from public.contributions where route_id = $1 and field = 'grade'", [R.id]);
  await q("delete from public.route_field_confidence where route_id = $1 and field = 'grade'", [R.id]);
  await q("update public.routes set discipline = $2, grade = $3, grade_system = $4, grade_num = null where id = $1", [R.id, disc, g0, sys]);
  await db.exec("set session_replication_role = origin");
  const x = await approved("grade", g1v);
  return { e: x.e, row: (await q("select grade, grade_system, grade_num, snow_grade_num from public.routes where id = $1", [R.id])).rows[0] };
}
let t = await gradeOn("alpine", "yds", "5.6", "5.8");
ok(!t.e && t.row.grade === "5.8" && t.row.grade_system === "yds" && +t.row.grade_num === 8, "alpine 5.6 -> 5.8 is written", errOf(t) || JSON.stringify(t.row));
t = await gradeOn("mountaineering", "class", "Class 2", "Class 3");
ok(!t.e && t.row.grade === "Class 3" && +t.row.grade_num === 3, "mountaineering Class 2 -> Class 3 is written", errOf(t) || JSON.stringify(t.row));
t = await gradeOn("mountaineering", "class", "Class 2", "Mod. Snow");
ok(!t.e && t.row.grade === "Mod. Snow" && +t.row.snow_grade_num === 2, "a snow step on mountaineering is written, with its snow number", errOf(t) || JSON.stringify(t.row));
t = await gradeOn("mountaineering", "class", "Class 2", "5.7");
ok(!t.e && t.row.grade === "Class 2", "a 5.x on a mountaineering row is not written (a discipline change, not a grade)", errOf(t) || JSON.stringify(t.row));

console.log(fails ? `\nverify-0642: ${fails} FAILED` : "\nverify-0642: ok — approved route edits reach the column, undo restores it, alpine/mountaineering grades written");
process.exit(fails ? 1 : 0);
