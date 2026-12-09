// verify-0611-own-waiting-edit-pglite.mjs: replays every migration into PGlite and proves 0611. A climber takes back
// their OWN waiting field edit and nobody else's; a decided edit cannot be taken back; a new value for a field replaces
// the same climber's waiting one and leaves other climbers' rows, other fields and decided rows alone; the table still
// refuses a direct DELETE. No production database: node scripts/oneoff/verify-0611-own-waiting-edit-pglite.mjs. Exits 1 on failure.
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
await q("update public.routes set lat = 48.0, lng = -121.0, discipline = 'sport', grade = '5.9', watch_out = null where id = $1", [R.id]);
await q("update public.areas set lat = 48.0, lng = -121.0, blurb = 'The original area description, long enough.' where id = $1", [R.area_id]);
await db.exec("set session_replication_role = origin");
const edit = (who, field, value, area) => as(who, async () => (await q(
  "insert into public.contributions (kind, route_id, area_id, field, value, contributor) values ('field', $1, $2, $3, $4::jsonb, $5) returning id",
  [area ? null : R.id, area ? R.area_id : null, field, JSON.stringify(value), U[who]])).rows[0].id);
const there = async (id) => (await q("select status from public.contributions where id = $1", [id])).rows[0]?.status || null;
const strikes = async (who) => Number((await q("select coalesce((select strikes from public.contribution_standing where user_id = $1), 0) n", [U[who]])).rows[0].n);

console.log("\n1. taking back your own waiting edit");
const aX = await edit("climber", "watchOut", "Loose block near the second bolt.");
const a = aX.r;
ok(!!a, "a waiting edit goes in", errOf(aX));
ok(/no longer waiting/.test(errOf(await as("other", () => q("select public.withdraw_my_field_edit($1)", [a])))) && (await there(a)) === "pending", "another climber cannot take it back");
ok(!!(await as(null, () => q("select public.withdraw_my_field_edit($1)", [a]))).e && (await there(a)) === "pending", "signed out cannot take it back");
const del = await as("climber", () => q("delete from public.contributions where id = $1 returning id", [a]));
ok((!!del.e || del.r.rows.length === 0) && (await there(a)) === "pending", "a direct DELETE on the table still removes nothing");
const w = await as("climber", () => q("select public.withdraw_my_field_edit($1) t", [a]));
ok(!w.e && (await there(a)) === null, "its sender takes it back", errOf(w));
ok((await strikes("climber")) === 0, "and it is not a strike");
ok(/no longer waiting/.test(errOf(await as("climber", () => q("select public.withdraw_my_field_edit($1)", [a])))), "taking it back twice says it is no longer waiting");

console.log("\n2. a decided edit is history");
const b = (await edit("climber", "watchOut", "Loose block near the third bolt.")).r;
const ap = await as("owner", () => q("select public.approve_field_contribution($1)", [b]));
ok(!ap.e && (await there(b)) === "approved", "the owner approves an edit", errOf(ap));
ok(/no longer waiting/.test(errOf(await as("climber", () => q("select public.withdraw_my_field_edit($1)", [b])))) && (await there(b)) === "approved", "an approved edit cannot be taken back by its sender");
const c = (await edit("climber", "bolts", 9)).r;
const rj = await as("owner", () => q("select public.reject_field_contribution($1, 'The topo and two reports count 12 bolts')", [c]));
ok(!rj.e && (await there(c)) === "rejected", "the owner turns one down", errOf(rj));
ok(/no longer waiting/.test(errOf(await as("climber", () => q("select public.withdraw_my_field_edit($1)", [c])))) && (await there(c)) === "rejected", "a turned-down edit cannot be taken back");
ok((await strikes("climber")) === 1, "so its strike stands");

console.log("\n3. a new value replaces your waiting one");
const p1 = (await edit("climber", "pitchCount", 3)).r;
const o1 = (await edit("other", "pitchCount", 3)).r;
const g1 = (await edit("climber", "angle", 85)).r;
const ar = (await edit("climber", "blurb", "A new description of this area that is long enough.", true)).r;
const p2X = await edit("climber", "pitchCount", 4);
const p2 = p2X.r;
ok(!!p1 && !!p2 && (await there(p1)) === null && (await there(p2)) === "pending", "the climber's earlier waiting value for that field is gone", errOf(p2X));
ok(!!o1 && (await there(o1)) === "pending", "another climber's waiting value for the same field stays");
ok(!!g1 && (await there(g1)) === "pending", "the climber's waiting edit to a different field stays");
ok(!!ar && (await there(ar)) === "pending", "their waiting AREA edit stays");
ok((await there(b)) === "approved" && (await there(c)) === "rejected", "decided rows are never removed by a new edit");
const n = (await q("select count(*)::int n from public.contributions where kind='field' and status='pending' and contributor=$1 and field='pitchCount' and route_id=$2", [U.climber, R.id])).rows[0].n;
ok(n === 1, "one waiting row per climber per field", "found " + n);
const ar2 = (await edit("climber", "blurb", "A second description of this area that is long enough.", true)).r;
ok(!!ar2 && (await there(ar)) === null && (await there(p2)) === "pending", "an area edit replaces the waiting area edit, not the route's");

console.log(fails ? `\nverify-0611: ${fails} FAILED` : "\nverify-0611: ok — own waiting edit taken back or replaced; nothing else removed");
process.exit(fails ? 1 : 0);
