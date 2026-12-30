// verify-0703-full-crew-closes-invites-pglite.mjs — replays every migration into PGlite and fills crews that invited
// more climbers than they have spots: who is in, who is refused, what closes, and who is told (0703). No production
// database, no service key. Exits 1 if any expectation is broken:
//   node scripts/oneoff/verify-0703-full-crew-closes-invites-pglite.mjs
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { ltree } from "@electric-sql/pglite/contrib/ltree";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";

const DIR = path.join(process.cwd(), "supabase", "migrations");
const db = new PGlite({ extensions: { ltree, pg_trgm, pgcrypto, uuid_ossp } });
// Same stand-ins as scripts/check-migration-replay.mjs, plus Supabase's default grants BEFORE the replay.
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

const U = Object.fromEntries(["org", "a", "b", "c", "d", "asker", "late"].map((k, i) => [k, "00000000-0000-4000-8000-0000000000d" + i]));
const mail = (k) => k + "@example.invalid";
for (const [k, id] of Object.entries(U)) {
  await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [id, mail(k)]);
  await db.query("insert into public.profiles (id, name) values ($1, $2) on conflict (id) do nothing", [id, "Climber " + k]);
}
const route = (await db.query("select id from public.routes limit 1")).rows[0];
const area = (await db.query("select id from public.areas limit 1")).rows[0];
if (!route && !area) { console.log("no route or area in seed — cannot place a crew"); process.exit(1); }

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? "  ok    " : "  FAIL  ") + msg); if (!cond) fails++; };
async function as(who, fn) {
  await db.exec("begin");
  try {
    if (who) {
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [U[who]]);
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: U[who], email: mail(who) })]);
      await db.exec("set local role authenticated");
    } else {
      await db.query("select set_config('request.jwt.claim.sub', '', true)");
      await db.query("select set_config('request.jwt.claims', '', true)");
      await db.exec("set local role anon");
    }
    const r = await fn();
    await db.exec("commit");
    return { r };
  } catch (e) { await db.exec("rollback"); return { e }; }
}
const why = (r) => (r.e ? " — " + r.e.message : "");
const place = route ? { col: "route_id", val: route.id, disc: null } : { col: "area_id", val: area.id, disc: "sport" };

const crewOf = async (cap) => (await as("org", async () => (await db.query(
  `insert into public.crews (${place.col}, discipline, created_by, cap) values ($1, $2, $3, $4) returning id`,
  [place.val, place.disc, U.org, cap])).rows[0])).r.id;
const invite = (crew, k) => as("org", () => db.query("insert into public.crew_members (crew_id, user_id, status) values ($1, $2, 'invited')", [crew, U[k]]));
const ask = (crew, k) => as(k, () => db.query("insert into public.crew_members (crew_id, user_id, status) values ($1, $2, 'pending')", [crew, U[k]]));
const email = (crew, addr) => as("org", () => db.query("insert into public.crew_email_invites (crew_id, email, invited_by) values ($1, $2, $3)", [crew, addr, U.org]));
const accept = (crew, k, by) => as(by || k, () => db.query("update public.crew_members set status = 'confirmed' where crew_id = $1 and user_id = $2 returning user_id", [crew, U[k]]));
const roster = async (crew) => (await db.query("select status, count(*)::int n from public.crew_members where crew_id = $1 group by 1 order by 1", [crew])).rows.map((x) => x.status + ":" + x.n).join(" ");
const mails = async (crew) => (await db.query("select count(*)::int n from public.crew_email_invites where crew_id = $1 and claimed_by is null", [crew])).rows[0].n;
const told = async (k) => (await db.query("select kind, title, body from public.user_notices where user_id = $1 order by created_at", [U[k]])).rows;
const clear = () => db.exec("delete from public.user_notices");
const in1 = (r) => !r.e && r.r.rows.length === 1;
let r;

console.log("1. a crew of three with more invites than spots");
let crew = await crewOf(3);
for (const k of ["a", "b", "c", "d"]) { r = await invite(crew, k); ok(!r.e, "invite " + k + why(r)); }
r = await email(crew, "guest@example.invalid"); ok(!r.e, "and one by email" + why(r));
r = await ask(crew, "asker"); ok(!r.e, "and a climber asks to join" + why(r));
ok(in1(await accept(crew, "a")), "a says yes");
ok((await roster(crew)) === "confirmed:2 invited:3 pending:1" && (await mails(crew)) === 1, "one spot left: everybody else still waits (" + (await roster(crew)) + ")");
await clear();
ok(in1(await accept(crew, "b")), "b says yes and takes the last spot");
ok((await roster(crew)) === "confirmed:3" && (await mails(crew)) === 0, "nobody is left waiting (" + (await roster(crew)) + ")");
for (const k of ["c", "d", "asker"]) { const t = await told(k); ok(t.length === 1 && t[0].kind === "crew_full", k + " is told once: " + JSON.stringify(t)); }
let o = await told("org");
ok(o.length === 1 && o[0].kind === "crew_filled" && /^4 /.test(o[0].body), "the organizer is told once, with the number: " + JSON.stringify(o));
ok((await told("a")).length === 0 && (await told("b")).length === 0, "the two who are in are told nothing");
r = await accept(crew, "c"); ok(!r.e && r.r.rows.length === 0, "c answers late: there is no invite to accept");

console.log("2. a full crew takes nothing new");
const full = (x) => !!x.e && /crew is full/i.test(x.e.message);
ok(full(await invite(crew, "c")), "no invite"); ok(full(await email(crew, "x@example.invalid")), "no email invite"); ok(full(await ask(crew, "asker")), "no request to join");
r = await as("b", () => db.query("delete from public.crew_members where crew_id = $1 and user_id = $2", [crew, U.b]));
ok(!r.e, "b leaves" + why(r));
ok(!(await invite(crew, "c")).e && in1(await accept(crew, "c")), "the spot is open again, and c can be invited and say yes");

console.log("3. the organizer accepting a request fills it");
crew = await crewOf(2); await invite(crew, "a"); await ask(crew, "asker"); await ask(crew, "late"); await clear();
ok(in1(await accept(crew, "asker", "org")), "the organizer accepts one of two requests");
ok((await roster(crew)) === "confirmed:2", "the rest close");
let t = await told("late"); ok(t.length === 1 && t[0].kind === "crew_full", "the other one who asked is told once, not turned down as well: " + JSON.stringify(t));
t = await told("asker"); ok(t.length === 1 && t[0].kind === "crew_joined", "the one accepted hears they are in");

console.log("4. making the crew smaller");
crew = await crewOf(4); await invite(crew, "a"); await invite(crew, "b"); await accept(crew, "a"); await clear();
r = await as("org", () => db.query("update public.crews set cap = 3 where id = $1", [crew]));
ok(!r.e && (await roster(crew)) === "confirmed:2 invited:1", "still a spot: the invite stands" + why(r));
r = await as("org", () => db.query("update public.crews set cap = 2 where id = $1", [crew]));
ok(!r.e && (await roster(crew)) === "confirmed:2", "no spot: it closes" + why(r));
ok((await told("b")).length === 1 && (await told("org")).length === 0, "b is told; the organizer, who did it, is not");

console.log("5. no limit, declining, and claiming an email invite");
crew = await crewOf(0); for (const k of ["a", "b", "c"]) await invite(crew, k); await accept(crew, "a"); await accept(crew, "b");
ok((await roster(crew)) === "confirmed:3 invited:1", "a crew with no limit closes nothing");
crew = await crewOf(3); await invite(crew, "a"); await clear();
await as("a", () => db.query("delete from public.crew_members where crew_id = $1 and user_id = $2", [crew, U.a]));
t = await told("org"); ok(t.length === 1 && t[0].kind === "crew_invite_declined", "a decline still tells the organizer");
await email(crew, mail("late")); await email(crew, mail("signup"));
r = await as("late", () => db.query("select public.claim_my_crew_email_invites() n")); ok(!r.e && r.r.rows[0].n === 1, "an account claims its email invite" + why(r));
// The race: the crew is full while the email invite is still there. Built with the triggers off, as no one can.
await db.exec("alter table public.crew_members disable trigger user");
await db.query("insert into public.crew_members (crew_id, user_id, status, invited_by) values ($1, $2, 'confirmed', $4), ($1, $3, 'confirmed', $4)", [crew, U.b, U.c, U.org]);
await db.exec("alter table public.crew_members enable trigger user");
let e = null;
try { await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", ["00000000-0000-4000-8000-0000000000e1", mail("signup")]); } catch (x) { e = x; }
ok(!e, "an account can still be made when the crew that invited it is full" + (e ? " — " + e.message : ""));
ok(!(await db.query("select 1 from public.crew_members where crew_id = $1 and user_id = '00000000-0000-4000-8000-0000000000e1'", [crew])).rows.length, "and it is not put on the full crew");
r = await as("late", () => db.query("select has_function_privilege('authenticated', 'public.crew_close_if_full(uuid, boolean)', 'execute') x"));
ok(r.r.rows[0].x === false, "a climber cannot call the closing function");

console.log(fails ? "\n" + fails + " FAILED" : "\nall full-crew expectations hold");
process.exit(fails ? 1 : 0);
