// 0683: a declined friend request ends after 90 days, as an unanswered one does. Replays every migration into an
// empty local Postgres, then asks again over: a 91-day-old declined row (allowed), a 91-day-old pending row
// (allowed, as since 0267), a 40-day-old declined row (still refused by the one-row-per-pair index) and an old row
// declined yesterday (still refused by the 21-day wait).
// No production database: node scripts/oneoff/verify-0683-declined-request-expires-pglite.mjs. Exits 1 on failure.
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


let fails = 0, n = 0;
const ok = (cond, msg, extra) => { console.log((cond ? "  ok    " : "  FAIL  ") + msg + (cond || !extra ? "" : "  -- " + extra)); if (!cond) fails++; };
async function again(status, askedDaysAgo, answeredDaysAgo) {
  const [a, b] = [0, 1].map(() => "00000000-0000-4000-8000-" + String(++n).padStart(12, "0"));
  for (const id of [a, b]) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [id, id + "@example.invalid"]);
    await db.query("insert into public.profiles (id, name) values ($1, 'Climber') on conflict (id) do nothing", [id]);
  }
  await db.exec("set session_replication_role = replica");
  await db.query("insert into connections (requester, addressee, status, created_at) values ($1, $2, $3, now() - make_interval(days => $4))", [a, b, status, askedDaysAgo]);
  if (answeredDaysAgo != null) await db.query("insert into connection_events (requester, addressee, kind, at) values ($1, $2, 'declined', now() - make_interval(days => $3))", [a, b, answeredDaysAgo]);
  await db.exec("set session_replication_role = origin");
  let err = null;
  try { await db.query("insert into connections (requester, addressee) values ($1, $2)", [a, b]); } catch (e) { err = e.message; }
  const rows = (await db.query("select status, created_at > now() - interval '1 day' as fresh from connections where requester = $1", [a])).rows;
  return { err, rows };
}
let r = await again("declined", 91, 80);
ok(!r.err && r.rows.length === 1 && r.rows[0].status === "pending" && r.rows[0].fresh, "a 91-day-old declined request gives way to a new one", r.err);
r = await again("pending", 91, null);
ok(!r.err && r.rows.length === 1 && r.rows[0].fresh, "a 91-day-old unanswered one still does", r.err);
r = await again("declined", 40, 39);
ok(!!r.err && r.rows.length === 1 && r.rows[0].status === "declined", "a 40-day-old declined one does not", JSON.stringify(r));
r = await again("declined", 91, 1);
ok(/asked this climber recently/.test(r.err || "") && r.rows[0].status === "declined", "declined yesterday: the 21-day wait still holds, and the old row is kept", JSON.stringify(r));
console.log(fails ? fails + " failed" : "all passed");
process.exit(fails ? 1 : 0);
