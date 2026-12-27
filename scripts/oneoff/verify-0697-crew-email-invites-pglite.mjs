// verify-0697-crew-email-invites-pglite.mjs — replays every migration into PGlite and acts as the organiser, a
// confirmed member, a climber who has only asked to join, an invitee who has not answered, an outsider, anon, and
// four climbers invited BY EMAIL: who reads a crew's email invites, and whether an email invite that became a crew
// invite can be accepted (0697). No production database, no service key:
//   node scripts/oneoff/verify-0697-crew-email-invites-pglite.mjs
// Exits 1 if any expectation is broken.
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

const U = {
  org: "00000000-0000-4000-8000-0000000000c1", blake: "00000000-0000-4000-8000-0000000000c2",
  asker: "00000000-0000-4000-8000-0000000000c3", inv: "00000000-0000-4000-8000-0000000000c4",
  out: "00000000-0000-4000-8000-0000000000c5", mailed: "00000000-0000-4000-8000-0000000000c6",
  blocker: "00000000-0000-4000-8000-0000000000c7", nobody: "00000000-0000-4000-8000-0000000000c8",
  later: "00000000-0000-4000-8000-0000000000c9",
};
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
const made = await as("org", async () => (await db.query(
  `insert into public.crews (${place.col}, discipline, created_by, cap) values ($1, $2, $3, 0) returning id`,
  [place.val, place.disc, U.org])).rows[0]);
ok(!made.e, "the organiser creates a listed crew" + why(made));
const crew = made.r.id;

// The roster: Blake confirmed and inv invited, both by the organiser; asker ASKS to join, as the app does.
await db.query("insert into public.crew_members (crew_id, user_id, status, invited_by) values ($1, $2, 'confirmed', $3)", [crew, U.blake, U.org]);
await db.query("insert into public.crew_members (crew_id, user_id, status, invited_by) values ($1, $2, 'invited', $3)", [crew, U.inv, U.org]);
let r = await as("asker", () => db.query("insert into public.crew_members (crew_id, user_id, status) values ($1, $2, 'pending')", [crew, U.asker])); // no RETURNING, as addCrewMember sends it
ok(!r.e && r.r.affectedRows === 1, "a climber asks to join the crew" + why(r));

// The organiser invites five addresses: one with no account yet, and four that already have one.
await db.query("insert into public.blocked_users (blocker, blocked) values ($1, $2)", [U.blocker, U.org]);
await db.query("update public.profiles set crew_invites_from = 'nobody' where id = $1", [U.nobody]);
const INVITED = ["newcomer", "mailed", "blocker", "nobody", "later"];
for (const k of INVITED) {
  r = await as("org", () => db.query("insert into public.crew_email_invites (crew_id, email, invited_by) values ($1, $2, $3) returning id", [crew, mail(k), U.org]));
  ok(!r.e && r.r.rows.length === 1, "the organiser invites " + mail(k) + why(r));
}

// 1. Who reads the crew's email invites.
const reads = async (who) => { const x = await as(who, () => db.query("select email from public.crew_email_invites where crew_id = $1", [crew])); return x.e ? -1 : x.r.rows.length; };
ok((await reads("org")) === INVITED.length, "the organiser reads all " + INVITED.length);
ok((await reads("blake")) === INVITED.length, "a CONFIRMED member reads all " + INVITED.length);
ok((await reads("asker")) === 0, "a climber who has only ASKED to join reads none (got " + (await reads("asker")) + ")");
ok((await reads("inv")) === 0, "an invitee who has not answered reads none (got " + (await reads("inv")) + ")");
ok((await reads("out")) === 0, "an outsider reads none");
ok((await reads(null)) === 0, "anon reads none");
ok((await reads("mailed")) === 1, "an account reads the ONE invite addressed to its own email (got " + (await reads("mailed")) + ")");
r = await as("org", () => db.query("update public.crew_members set status = 'confirmed' where crew_id = $1 and user_id = $2 returning user_id", [crew, U.asker]));
ok(!r.e && r.r.rows.length === 1, "the organiser accepts the request" + why(r));
ok((await reads("asker")) === INVITED.length, "…and the climber, now confirmed, reads all " + INVITED.length);

// 2. An email invite to an account that exists: claimed at sign-in, then accepted.
const member = async (k, id) => (await db.query("select status, invited_by from public.crew_members where crew_id = $1 and user_id = $2", [crew, id || U[k]])).rows[0];
const claimedBy = async (k) => (await db.query("select claimed_by from public.crew_email_invites where crew_id = $1 and email = $2", [crew, mail(k)])).rows[0].claimed_by;
const accept = (k) => as(k, () => db.query("update public.crew_members set status = 'confirmed' where crew_id = $1 and user_id = $2 returning user_id", [crew, U[k]]));
r = await as("mailed", () => db.query("select public.claim_my_crew_email_invites() as n"));
ok(!r.e && r.r.rows[0].n === 1, "signing in claims the invite" + why(r));
let m = await member("mailed");
ok(m && m.status === "invited" && m.invited_by === U.org, "the crew invite it becomes names the ORGANISER as inviter (got " + (m ? m.invited_by : "no row") + ")");
r = await accept("mailed");
ok(!r.e && r.r.rows.length === 1, "…and the climber can ACCEPT it" + why(r));
r = await as("mailed", () => db.query("select public.claim_my_crew_email_invites() as n"));
ok(!r.e && r.r.rows[0].n === 0, "claiming again does nothing" + why(r));

// An invite the climber does not take is left waiting, and the claim does not raise.
for (const k of ["blocker", "nobody"]) {
  r = await as(k, () => db.query("select public.claim_my_crew_email_invites() as n"));
  ok(!r.e && r.r.rows[0].n === 0, "a climber who " + (k === "blocker" ? "blocked the organiser" : "takes invites from nobody") + " claims nothing, without an error" + why(r));
  ok(!(await member(k)) && (await claimedBy(k)) === null, "…no crew invite is written and the email invite still waits");
}

// 3. An email invite to somebody with no account: claimed as the account is created, then accepted.
const NEW = "00000000-0000-4000-8000-0000000000ca";
U.newcomer = NEW;
let made2 = null;
try { await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [NEW, mail("newcomer")]); } catch (e) { made2 = e; }
ok(!made2, "an account is created with an invited address" + (made2 ? " — " + made2.message : ""));
m = await member("newcomer");
ok(m && m.status === "invited" && m.invited_by === U.org, "its crew invite names the organiser as inviter (got " + (m ? m.invited_by : "no row") + ")");
r = await accept("newcomer");
ok(!r.e && r.r.rows.length === 1, "…and the new climber can ACCEPT it" + why(r));

// 4. After a hand-over the inviter is the NEW organiser, so the invite can still be accepted.
r = await as("org", () => db.query("select public.crew_hand_over($1, $2)", [crew, U.blake]));
ok(!r.e, "the organiser hands the crew to Blake" + why(r));
r = await as("later", () => db.query("select public.claim_my_crew_email_invites() as n"));
ok(!r.e && r.r.rows[0].n === 1, "an invite sent before the hand-over is claimed after it" + why(r));
m = await member("later");
ok(m && m.invited_by === U.blake, "its crew invite names Blake, the organiser now (got " + (m ? m.invited_by : "no row") + ")");
r = await accept("later");
ok(!r.e && r.r.rows.length === 1, "…and can be accepted" + why(r));

// 5. What must stay refused: a climber who put themselves in cannot confirm themselves.
r = await as("out", () => db.query("insert into public.crew_members (crew_id, user_id, status) values ($1, $2, 'pending')", [crew, U.out]));
ok(!r.e && r.r.affectedRows === 1, "an outsider asks to join" + why(r));
r = await accept("out");
ok(!!r.e || r.r.rows.length === 0, "…and still cannot confirm their own request");

console.log(fails ? "\n" + fails + " FAILED" : "\nall crew email invite expectations hold");
process.exit(fails ? 1 : 0);
