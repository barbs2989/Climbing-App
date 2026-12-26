// verify-0692-desk-files-report-leads-pglite.mjs: replays every migration into PGlite and proves 0692. The admin files a
// worklist item (and changes the status of one already there); nobody else can; a private report's 40 m rope is handed
// on by route_private_conditions and a rope that is not one of the form's choices is not. No production database:
//   node scripts/oneoff/verify-0692-desk-files-report-leads-pglite.mjs     Exits 1 on failure.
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

const U = { owner: "00000000-0000-4000-8000-0000000000d1", climber: "00000000-0000-4000-8000-0000000000d2", other: "00000000-0000-4000-8000-0000000000d3", rev: "00000000-0000-4000-8000-0000000000d4" };
for (const [k, id] of Object.entries(U)) {
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, k + "@example.invalid"]);
  await db.query("insert into public.profiles (id, name) values ($1, $2) on conflict (id) do nothing", [id, "Climber " + k]);
}
await db.exec("set session_replication_role = replica");
await db.query("update public.profiles set is_admin = true where id = $1", [U.owner]);
await db.query("update public.profiles set created_at = now() - interval '30 days'");
await db.exec("set session_replication_role = origin");
await db.query("insert into public.screening_terms (term, category) values ('zzbadword', 'hate') on conflict do nothing");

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

const R = (await q("select id from public.routes limit 1")).rows[0];
if (!R) throw new Error("the replay seeded no route");
const F = "select public.file_worklist_item('trip-reports', $1, $2, 'Test Ridge: camp is not on the camp list', 'detail', $3, $4)";

console.log("1. who can file");
ok(/only an admin/.test(errOf(await as("climber", () => q(F, [R.id + ":camp:x", R.id, "ignored", null])))), "a climber cannot file a worklist item");
ok(/only an admin/.test(errOf(await as("rev", () => q(F, [R.id + ":camp:x", R.id, "ignored", null])))), "a reviewer cannot");
ok(!!(await as(null, () => q(F, [R.id + ":camp:x", R.id, "ignored", null]))).e, "a signed-out visitor cannot");
const a = await as("owner", () => q(F, [R.id + ":camp:x", R.id, "ignored", "another name for High Camp"]));
ok(!a.e, "the admin files one", errOf(a));
let row = (await q("select * from public.review_worklist where audit = 'trip-reports'")).rows;
ok(row.length === 1 && row[0].status === "ignored" && row[0].resolved_by === U.owner && row[0].resolved_at && row[0].note === "another name for High Camp" && row[0].route_id === R.id, "it is stored ignored, by the admin, with the note");

console.log("2. filing the same key again changes it, never adds a second");
ok(!(await as("owner", () => q(F, [R.id + ":camp:x", R.id, "done", null]))).e, "the admin marks the same lead done");
row = (await q("select * from public.review_worklist where audit = 'trip-reports'")).rows;
ok(row.length === 1 && row[0].status === "done" && row[0].note === null, "one row, now done");
ok(!(await as("owner", () => q("select public.resolve_worklist_item($1, 'open', null)", [row[0].id]))).e, "the Worklist's Reopen works on it");
ok((await q("select status, resolved_by from public.review_worklist where id = $1", [row[0].id])).rows[0].status === "open", "and it is open again");

console.log("3. what it refuses");
ok(/unknown status/.test(errOf(await as("owner", () => q(F, [R.id + ":k", R.id, "fixed", null])))), "an unknown status");
ok(/no climb with id/.test(errOf(await as("owner", () => q(F, ["nope:k", "no_such_route", "done", null])))), "a climb that does not exist");
ok(/needs an audit and a key/.test(errOf(await as("owner", () => q(F, ["  ", R.id, "done", null])))), "a blank key");

console.log("4. a private report's rope");
await db.exec("set session_replication_role = replica");
for (const [u, rope] of [[U.climber, "Single 40 m"], [U.other, "my lucky rope"]])
  await q("insert into public.climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility, tick_type, rappel_count, rappel_rope) values ($1, $2, 'alpine', '2026-08-01', 'private', 'Summit', 2, $3)", [u, R.id, rope]);
await db.exec("set session_replication_role = origin");
const pc = await as("rev", () => q("select rappel_count, rappel_rope from public.route_private_conditions($1) order by rappel_rope nulls last", [R.id]));
ok(!pc.e && pc.r.rows.length === 2, "both private reports are handed on, anonymously", errOf(pc));
ok(!pc.e && pc.r.rows[0].rappel_rope === "Single 40 m" && pc.r.rows[1].rappel_rope === null, "the 40 m rope is kept; words that are not one of the form's ropes are not");

console.log(fails ? `\nverify-0692: ${fails} FAILED` : "\nverify-0692: ok — the admin files report leads; short ropes count");
process.exit(fails ? 1 : 0);
