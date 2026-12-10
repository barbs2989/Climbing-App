// verify-0652-bot-by-id-and-send-cap-pglite.mjs: replays every migration into PGlite and proves 0652. The AI reviewer's
// account is still recognised (and still refused a correction to a locked detail, and a lock change) after its sign-in
// email is changed; nobody reads or writes the list of such accounts through the API; the daily edit cap counts SENDS,
// so re-sending one field, or taking an edit back and sending again, stops at the cap; an insert with no signed-in
// account is not counted. No production database:
// node scripts/oneoff/verify-0652-bot-by-id-and-send-cap-pglite.mjs. Exits 1 on failure.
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
await q("update public.routes set lat = 48.0, lng = -121.0, discipline = 'sport', grade = '5.9', pitches = 3 where id = $1", [R.id]);
await db.exec("set session_replication_role = origin");

// The AI reviewer's account, made the way scripts/review-bot-setup.mjs makes it: an auth user with the bot's email,
// an admin profile, and (0652) its id in review_bot_accounts.
Object.assign(U, { bot: "00000000-0000-4000-8000-0000000000d5" });
await q("insert into auth.users (id, email) values ($1, 'review-bot@climbmatch.app')", [U.bot]);
await q("insert into public.profiles (id, name) values ($1, 'ClimbMatch AI review') on conflict (id) do nothing", [U.bot]);
await db.exec("set session_replication_role = replica");
await q("update public.profiles set is_admin = true where id = $1", [U.bot]);
await q("update public.profiles set created_at = now() - interval '30 days'");
await db.exec("set session_replication_role = origin");
const isBot = async (who) => (await q("select public._is_review_bot($1) b", [U[who]])).rows[0].b;
const edit = (who, field, value, reason) => as(who, async () => (await q(
  "insert into public.contributions (kind, route_id, field, value, contributor, reason) values ('field', $1, $2, $3::jsonb, $4, $5) returning id",
  [R.id, field, JSON.stringify(value), U[who], reason || null])).rows[0].id);
const WHY = "The 2024 guidebook and the topo both show four pitches.";

console.log("\n1. the AI reviewer's account is recognised by its id");
ok((await isBot("bot")) === true && (await isBot("owner")) === false && (await isBot("climber")) === false, "recognised by its email, as before; the owner and a climber are not");
await q("insert into public.review_bot_accounts (user_id) values ($1) on conflict (user_id) do nothing", [U.bot]);
await q("update auth.users set email = 'someone-else@example.invalid' where id = $1", [U.bot]);
ok((await isBot("bot")) === true, "still recognised after its email is changed");
await q("insert into public.route_field_confidence (route_id, field, level, reason) values ($1, 'pitchCount', 'high', 'test lock') on conflict (route_id, field) do update set level = 'high'", [R.id]);
const ch = await edit("climber", "pitchCount", 4, WHY);
const ba = await as("bot", () => q("select public.approve_field_contribution($1)", [ch.r]));
ok(!!ch.r && /only the owner approves/.test(errOf(ba)), "so with a changed email it still cannot approve a correction to a locked detail", errOf(ch) || errOf(ba) || "approved");
const bl = await as("bot", () => q("select public.set_route_field_confidence($1, 'pitchCount', 'low', null)", [R.id]));
ok(!!bl.e, "nor lower a lock", errOf(bl) || "lowered");
const peek = await as("climber", () => q("select count(*)::int n from public.review_bot_accounts"));
ok(!!peek.e || peek.r.rows[0].n === 0, "a climber cannot read the list of AI reviewer accounts");
const add = await as("climber", () => q("insert into public.review_bot_accounts (user_id) values ($1)", [U.owner]));
ok(!!add.e, "nor add the owner to it", errOf(add) || "inserted");

console.log("\n2. the daily cap counts sends");
// 'other' is a new account (under 7 days): 5 field edits a day.
await db.exec("set session_replication_role = replica");
await q("update public.profiles set created_at = now() where id = $1", [U.other]);
await db.exec("set session_replication_role = origin");
let sent = 0, refusal = "";
for (let i = 0; i < 8; i++) {
  const x = await edit("other", "watchOut", "Loose block near bolt number " + (i + 2) + ".");
  if (x.e) { refusal = errOf(x); break; }
  sent++;
}
const waiting = (await q("select count(*)::int n from public.contributions where contributor = $1 and status = 'pending'", [U.other])).rows[0].n;
ok(sent === 5 && /a lot of edits today/.test(refusal), "re-sending ONE field stops at the cap of 5 (each send replaced the last, so only one row is ever waiting)", "sent " + sent + "; " + (refusal || "never refused"));
ok(waiting === 1, "one row is waiting", "found " + waiting);
const tb = await as("other", () => q("select public.withdraw_my_field_edit((select id from public.contributions where contributor = $1 and status = 'pending' limit 1))", [U.other]));
const after = await edit("other", "watchOut", "Loose block near the anchor.");
ok(!tb.e && /a lot of edits today/.test(errOf(after)), "taking the edit back does not hand the sends back", errOf(tb) || errOf(after) || "accepted");
ok((await as("other", () => q("select count(*)::int n from public.contribution_sends"))).r?.rows?.[0]?.n === 0 || !!(await as("other", () => q("select count(*)::int n from public.contribution_sends"))).e, "a climber cannot read the send log");
const svc = await q("insert into public.contributions (kind, route_id, field, value, contributor) values ('field', $1, 'ropeNote', '\"A 60 m rope is enough.\"'::jsonb, 'import') returning id", [R.id]);
ok(svc.rows.length === 1, "an insert with no signed-in account (the service key) is not counted and does not fail");
const c20 = await (async () => { let n = 0; for (let i = 0; i < 21; i++) { const x = await edit("climber", "ropeNote", "A " + (50 + i) + " m rope reaches."); if (x.e) return { n, why: errOf(x) }; n++; } return { n, why: "" }; })();
ok(c20.n === 19 && /a lot of edits today/.test(c20.why), "an account over 7 days old stops at 20 sends in a day (one was sent above)", JSON.stringify(c20));

console.log(fails ? `\nverify-0652: ${fails} FAILED` : "\nverify-0652: ok — the AI reviewer is recognised by id; the daily cap counts sends");
process.exit(fails ? 1 : 0);
