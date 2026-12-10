// verify-0622-locked-field-challenge-pglite.mjs: replays every migration into PGlite and proves 0622. A field locked at
// high confidence takes a HELD edit when it carries a reason of 10+ characters, and refuses it without; name, discipline
// and rock style stay flag-only; the mark (challenges_lock) is the database's to set; only the owner approves one (not a
// reviewer, not the review autopilot's account); turning one down is not a strike unless the reviewer says so, and an
// ordinary edit still strikes by default. No production database:
// node scripts/oneoff/verify-0622-locked-field-challenge-pglite.mjs. Exits 1 on failure.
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

// A reviewer (0530) and the review autopilot's account (0534: an admin whose email is review-bot@climbmatch.app).
Object.assign(U, { rev: "00000000-0000-4000-8000-0000000000d4", bot: "00000000-0000-4000-8000-0000000000d5" });
await db.query("insert into auth.users (id, email) values ($1, 'rev@example.invalid'), ($2, 'review-bot@climbmatch.app')", [U.rev, U.bot]);
await db.query("insert into public.profiles (id, name) values ($1, 'Climber rev'), ($2, 'ClimbMatch AI review') on conflict (id) do nothing", [U.rev, U.bot]);
await db.exec("set session_replication_role = replica");
await db.query("update public.profiles set is_reviewer = true where id = $1", [U.rev]);
await db.query("update public.profiles set is_admin = true where id = $1", [U.bot]);
await db.query("update public.profiles set created_at = now() - interval '30 days'");
await db.exec("set session_replication_role = origin");

const R = (await q("select id, area_id from public.routes where area_id is not null limit 1")).rows[0];
if (!R) throw new Error("the replay seeded no route with an area");
await db.exec("set session_replication_role = replica");
await q("update public.routes set lat = 48.0, lng = -121.0, discipline = 'sport', grade = '5.9', watch_out = null where id = $1", [R.id]);
await db.exec("set session_replication_role = origin");
// Lock the pitch count by hand, as the owner's Locks tab and the research ledger's mirror trigger do.
await q("insert into public.route_field_confidence (route_id, field, level, reason) values ($1, 'pitchCount', 'high', 'test lock') on conflict (route_id, field) do update set level = 'high'", [R.id]);
const lvl = async (f) => (await q("select public.route_field_level($1, $2) l", [R.id, f])).rows[0].l;
const edit = (who, field, value, reason, extra) => as(who, async () => (await q(
  "insert into public.contributions (kind, route_id, field, value, contributor, reason" + (extra ? ", challenges_lock" : "") + ") values ('field', $1, $2, $3::jsonb, $4, $5" + (extra ? ", true" : "") + ") returning id",
  [R.id, field, JSON.stringify(value), U[who], reason || null])).rows[0].id);
const row = async (id) => (await q("select status, challenges_lock from public.contributions where id = $1", [id])).rows[0] || null;
const strikes = async (who) => Number((await q("select coalesce((select strikes from public.contribution_standing where user_id = $1), 0) n", [U[who]])).rows[0].n);
const WHY = "The 2024 guidebook and the topo both show four pitches.";

console.log("\n1. sending a correction to a locked field");
ok((await lvl("pitchCount")) === "high" && (await lvl("name")) === "high", "the pitch count and the name are locked");
const noWhy = await edit("climber", "pitchCount", 4);
ok(/Say why it is wrong/.test(errOf(noWhy)), "a locked field refuses an edit with no reason", errOf(noWhy) || "accepted");
ok(/Say why it is wrong/.test(errOf(await edit("climber", "pitchCount", 4, "too short"))), "and one with a reason under 10 characters");
const chX = await edit("climber", "pitchCount", 4, WHY);
const ch = chX.r;
ok(!!ch && (await row(ch)).status === "pending" && (await row(ch)).challenges_lock === true, "with a reason it is HELD, and marked as correcting a locked detail", errOf(chX));
ok((await q("select public.route_field_page_value($1, 'pitchCount') v", [R.id])).rows[0].v !== 4, "the page value has not changed");
for (const f of ["name", "discipline", "rockStyle"]) {
  const v = f === "name" ? "A Better Name" : f === "discipline" ? "trad" : "slab";
  const x = await edit("climber", f, v, WHY);
  ok(/flag it instead/.test(errOf(x)), f + " stays flag-only, reason or not", errOf(x) || "accepted");
}
const bad = await edit("climber", "pitchCount", 0, WHY);
ok(!!bad.e && !/Say why/.test(errOf(bad)), "a correction's value is still checked (zero pitches)", errOf(bad) || "accepted");
const plainX = await edit("climber", "watchOut", "Loose block near the second bolt.", null, true);
ok(!!plainX.r && (await row(plainX.r)).challenges_lock === false, "an edit to an OPEN field is not marked, even when the client sends the mark", errOf(plainX));

console.log("\n2. only the owner approves one");
const revA = await as("rev", () => q("select public.approve_field_contribution($1)", [ch]));
ok(/only the owner approves/.test(errOf(revA)) && (await row(ch)).status === "pending", "a reviewer cannot approve it", errOf(revA) || "approved");
const botA = await as("bot", () => q("select public.approve_field_contribution($1)", [ch]));
ok(/only the owner approves/.test(errOf(botA)) && (await row(ch)).status === "pending", "the review autopilot's account cannot approve it", errOf(botA) || "approved");
ok(!(await as("rev", () => q("select public.approve_field_contribution($1)", [plainX.r]))).e, "a reviewer still approves an ordinary edit");
const ownA = await as("owner", () => q("select public.approve_field_contribution($1)", [ch]));
ok(!ownA.e && (await row(ch)).status === "approved" && (await row(ch)).challenges_lock === true, "the owner approves it, and the mark stays on the row", errOf(ownA));

console.log("\n3. turning one down");
const c2 = (await edit("climber", "pitchCount", 5, WHY)).r;
const r2 = await as("rev", () => q("select public.reject_field_contribution($1, 'Three guidebooks agree on four pitches')", [c2]));
ok(!r2.e && (await row(c2)).status === "rejected", "a reviewer turns a correction down", errOf(r2));
ok((await strikes("climber")) === 0, "and by default it is NOT a strike");
const note = (await q("select body from public.user_notices where user_id = $1 and kind = 'contribution_rejected' order by created_at desc limit 1", [U.climber])).rows[0];
ok(!!note && /This is not a strike/.test(note.body), "the climber's notice says so", note && note.body);
const c3 = (await edit("climber", "pitchCount", 99, WHY)).r;
const r3 = await as("bot", () => q("select public.reject_field_contribution($1, 'No source describes more than four pitches', '{}', false)", [c3]));
ok(!r3.e && (await strikes("climber")) === 0, "the autopilot turns one down, with no strike", errOf(r3));
const c4 = (await edit("climber", "pitchCount", 150, WHY)).r;
const r4 = await as("owner", () => q("select public.reject_field_contribution($1, 'A reckless number sent three times running', '{}', true)", [c4]));
ok(!r4.e && (await strikes("climber")) === 1, "the owner can still count a reckless one as a strike", errOf(r4));
const c5 = (await edit("other", "angle", 85)).r;
const r5 = await as("owner", () => q("select public.reject_field_contribution($1, 'The wall is a slab, measured at 70 degrees')", [c5]));
ok(!r5.e && (await strikes("other")) === 1, "an ORDINARY edit turned down with no choice made is still a strike", errOf(r5));

console.log("\n4. the review autopilot's account is held to the lock (it files its own edit to fix a flag)");
const bn = await edit("bot", "name", "A Better Name", WHY);
ok(/flag it instead/.test(errOf(bn)), "it cannot rename a route", errOf(bn) || "accepted");
ok(/Say why it is wrong/.test(errOf(await edit("bot", "pitchCount", 7))), "its edit to a locked field with no reason is refused");
const bmX = await edit("bot", "pitchCount", 7, WHY);
ok(!!bmX.r && (await row(bmX.r)).challenges_lock === true, "with a reason its edit is HELD and marked, like a climber's", errOf(bmX));
const bmA = await as("bot", () => q("select public.approve_field_contribution($1)", [bmX.r]));
ok(/only the owner approves/.test(errOf(bmA)) && (await row(bmX.r)).status === "pending", "and it cannot approve its own correction", errOf(bmA) || "approved");
ok((await lvl("crux")) !== "high", "(the crux is an open field)");
const bo = await edit("bot", "crux", "The bulge above the third bolt.");
const boA = bo.r ? await as("bot", () => q("select public.approve_field_contribution($1)", [bo.r])) : bo;
ok(!!bo.r && !boA.e, "it still files and approves an edit to an OPEN field", errOf(bo) || errOf(boA));

console.log("\n5. sent while the field was open, locked since");
const early = await edit("climber", "angle", 80);
ok(!!early.r && (await row(early.r)).challenges_lock === false && (await lvl("angle")) !== "high", "an edit to an open field is not marked", errOf(early));
await q("insert into public.route_field_confidence (route_id, field, level, reason) values ($1, 'angle', 'high', 'research: agree-2') on conflict (route_id, field) do update set level = 'high'", [R.id]);
const eR = await as("rev", () => q("select public.approve_field_contribution($1)", [early.r]));
ok(/only the owner approves/.test(errOf(eR)) && (await row(early.r)).status === "pending", "a reviewer cannot approve it once the field is locked", errOf(eR) || "approved");
const eB = await as("bot", () => q("select public.approve_field_contribution($1)", [early.r]));
ok(/only the owner approves/.test(errOf(eB)) && (await row(early.r)).status === "pending", "nor can the autopilot's account", errOf(eB) || "approved");
const eO = await as("owner", () => q("select public.approve_field_contribution($1)", [early.r]));
ok(!eO.e && (await row(early.r)).status === "approved", "the owner can", errOf(eO));

console.log("\n6. locks are the owner's to move");
const lower = await as("bot", () => q("select public.set_route_field_confidence($1, 'pitchCount', 'low', null)", [R.id]));
ok(!!lower.e && (await lvl("pitchCount")) === "high", "the autopilot's account cannot lower a lock", errOf(lower) || "lowered");
const unl = await as("bot", () => q("select public.set_route_field_confidence($1, 'angle', null, null)", [R.id]));
ok(!!unl.e && (await lvl("angle")) === "high", "nor delete one", errOf(unl) || "deleted");
ok(!!(await as("rev", () => q("select public.set_route_field_confidence($1, 'pitchCount', 'low', null)", [R.id]))).e, "nor can a reviewer");

console.log("\n7. what the owner approved, only the owner takes back");
const tbR = await as("rev", () => q("select public.withdraw_approval($1, 'I think the earlier value was right')", [ch]));
ok(/only the owner takes it back/.test(errOf(tbR)) && (await row(ch)).status === "approved", "a reviewer cannot take back the owner's approval of a correction", errOf(tbR) || "taken back");
const tbB = await as("bot", () => q("select public.withdraw_approval($1, 'Two sources support the earlier value')", [ch]));
ok(/only the owner takes it back/.test(errOf(tbB)) && (await row(ch)).status === "approved", "nor can the autopilot's account", errOf(tbB) || "taken back");
const tbOwn = await as("rev", () => q("select public.withdraw_approval($1, 'I approved this one too quickly')", [plainX.r]));
ok(!tbOwn.e && (await row(plainX.r)).status === "rejected", "a reviewer still takes back an approval a reviewer made", errOf(tbOwn));

console.log("\n8. a reviewer approves two climbers' agreeing edits to an EMPTY field in one call");
await db.exec("set session_replication_role = replica");
await q("update public.routes set grade = null where id = $1", [R.id]);
await q("delete from public.contributions where route_id = $1 and field = 'grade'", [R.id]);
await q("delete from public.route_field_confidence where route_id = $1 and field = 'grade'", [R.id]);
await db.exec("set session_replication_role = origin");
ok((await lvl("grade")) !== "high", "(with no grade on file the grade is open)");
const e1 = await edit("climber", "grade", "5.10a"), e2 = await edit("other", "grade", "5.10a");
const both = await as("rev", () => q("select public.approve_field_contribution($1, null, $2::uuid[])", [e1.r, [e2.r]]));
ok(!both.e && (await row(e1.r)).status === "approved" && (await row(e2.r)).status === "approved", "both rows are approved (the lock is asked once, before the first is)", errOf(e1) || errOf(e2) || errOf(both));

console.log("\n9. one turn-down over a marked and an unmarked row, with no strike choice made");
await q("delete from public.route_field_confidence where route_id = $1 and field = 'rock'", [R.id]);
const m1 = await edit("other", "rock", "gneiss");
await q("insert into public.route_field_confidence (route_id, field, level, reason) values ($1, 'rock', 'high', 'research: agree-2') on conflict (route_id, field) do update set level = 'high'", [R.id]);
const m2 = await edit("climber", "rock", "basalt", WHY);
const sBefore = [await strikes("other"), await strikes("climber")];
const mix = await as("owner", () => q("select public.reject_field_contribution($1, 'The rock here is granite, as the page says', $2::uuid[])", [m1.r, [m2.r]]));
ok(!mix.e && (await row(m2.r)).challenges_lock === true && (await strikes("other")) === sBefore[0] && (await strikes("climber")) === sBefore[1], "nobody is struck when a correction to a locked detail is among them", errOf(m1) || errOf(m2) || errOf(mix));

console.log("\n10. one insert carrying two edits to the same field");
const two = await as("climber", () => q("insert into public.contributions (kind, route_id, field, value, contributor) values ('field', $1, 'anchor', '\"Two bolts\"'::jsonb, $2), ('field', $1, 'anchor', '\"Two bolts and chains\"'::jsonb, $2) returning id", [R.id, U.climber]));
const left = (await q("select count(*)::int n from public.contributions where route_id = $1 and field = 'anchor' and status = 'pending' and contributor = $2", [R.id, U.climber])).rows[0].n;
ok(!two.e && left === 1, "leaves exactly one waiting, not none", errOf(two) || ("left " + left));

console.log("\n11. a take-back changes the field, so it answers to a lock set AFTER the approval");
for (const [who, field, value] of [["bot", "rockQuality", "Solid, well travelled."], ["rev", "wet", "Seeps for a day after rain."]]) {
  const o = await edit("other", field, value);
  const oa = o.r ? await as(who, () => q("select public.approve_field_contribution($1)", [o.r])) : o;
  ok(!!o.r && !oa.e, who + " approves an ordinary edit to an open field (" + field + ")", errOf(o) || errOf(oa));
  // the owner locks it by hand, as the Locks tab does
  const lk = await as("owner", () => q("select public.set_route_field_confidence($1, $2, 'high', 'Checked against the guidebook')", [R.id, field]));
  const tb = await as(who, () => q("select public.withdraw_approval($1, 'On reflection the earlier text was better')", [o.r]));
  ok(!lk.e && /locked now/.test(errOf(tb)) && (await row(o.r)).status === "approved", who + " cannot take it back once the owner has locked the field", errOf(lk) || errOf(tb) || "taken back");
  const tbo = await as("owner", () => q("select public.withdraw_approval($1, 'On reflection the earlier text was better')", [o.r]));
  ok(!tbo.e && (await row(o.r)).status === "rejected", "the owner can", errOf(tbo));
}
const lo = await edit("other", "fixedGear", "Two pitons on the first pitch.");
await as("bot", () => q("select public.approve_field_contribution($1)", [lo.r]));
await q("insert into public.route_field_evidence (route_id, field, value, method, level, evidence) values ($1, (select column_name from public.contribution_fields where form_key = 'fixedGear'), '\"Two pitons on the first pitch.\"'::jsonb, 'agree-2', 'locked', '[{\"url\":\"https://example.org/a\",\"fact\":\"x\"},{\"url\":\"https://example.net/b\",\"fact\":\"x\"}]'::jsonb)", [R.id]);
const tbl = await as("bot", () => q("select public.withdraw_approval($1, 'Two sources now say otherwise, it seems')", [lo.r]));
ok(/locked now/.test(errOf(tbl)) && (await row(lo.r)).status === "approved", "nor once a research batch has locked it in the ledger", errOf(tbl) || "taken back");

console.log("\n12. the autopilot's account deletes nothing with its own sign-in");
const victim = await edit("climber", "ropeNote", "A 70 m rope reaches the ground from the anchor.");
const delP = await as("bot", () => q("delete from public.contributions where id = $1 returning id", [victim.r]));
ok(!!victim.r && (delP.e || delP.r.rows.length === 0) && (await row(victim.r)) !== null, "not a climber's waiting edit", errOf(victim));
const delA = await as("bot", () => q("delete from public.contributions where id = $1 returning id", [ch]));
ok((delA.e || delA.r.rows.length === 0) && (await row(ch)).status === "approved", "not the owner's approved correction");
const delO = await as("owner", () => q("delete from public.contributions where id = $1 returning id", [victim.r]));
ok(!delO.e && delO.r.rows.length === 1, "the owner still can", errOf(delO));
await db.exec("begin");
let pinErr = "";
try { await q("select set_config('request.jwt.claim.sub', $1, true)", [U.bot]); await q("update public.routes set waypoints = '[]'::jsonb where id = $1", [R.id]); } catch (e) { pinErr = e.message; }
await db.exec("rollback");
ok(/does not change a route/.test(pinErr), "nor a route's pins, through any admin function", pinErr || "updated");

console.log("\n13. when an edit was sent is the database's to say");
const past = await as("climber", () => q("insert into public.contributions (kind, route_id, field, value, contributor, created_at) values ('field', $1, 'landing', '\"Flat dirt.\"'::jsonb, $2, '2099-01-01') returning id, created_at", [R.id, U.climber]));
ok(!past.e && new Date(past.r.rows[0].created_at).getFullYear() < 2090, "a date sent with the edit is overwritten", errOf(past));
const next = await edit("climber", "landing", "Flat dirt with one boulder.");
const nLanding = (await q("select count(*)::int n from public.contributions where route_id = $1 and field = 'landing' and status = 'pending' and contributor = $2", [R.id, U.climber])).rows[0].n;
ok(!!next.r && nLanding === 1, "so the next value still replaces it", errOf(next) || ("left " + nLanding));

console.log("\n14. doors beside the approve path (fourth review)");
// (a) an approval of the owner's stands on the field: nobody takes an older one out from under it
const su1 = await edit("other", "sun", "Morning sun until eleven.");
await as("rev", () => q("select public.approve_field_contribution($1)", [su1.r]));
const su2 = await edit("climber", "sun", "Sun from noon.", WHY);
const su2a = await as("owner", () => q("select public.approve_field_contribution($1)", [su2.r]));
const suT = await as("rev", () => q("select public.withdraw_approval($1, 'I approved the first one too quickly')", [su1.r]));
ok(!!su1.r && !!su2.r && !su2a.e && /locked now/.test(errOf(suT)) && (await row(su1.r)).status === "approved", "a reviewer cannot take back their own older approval once the owner has approved a value on that field", errOf(su1) || errOf(su2) || errOf(su2a) || errOf(suT) || "taken back");
// (b) discipline on a route whose column is empty: approve, then try to take it back
await db.exec("set session_replication_role = replica");
await q("update public.routes set discipline = null where id = $1", [R.id]);
await q("delete from public.contributions where route_id = $1 and field in ('discipline','rockStyle')", [R.id]);
await q("delete from public.route_field_confidence where route_id = $1 and field in ('discipline','rockStyle')", [R.id]);
await db.exec("set session_replication_role = origin");
const d1 = await edit("other", "discipline", "sport");
const d1a = d1.r ? await as("rev", () => q("select public.approve_field_contribution($1)", [d1.r])) : d1;
const d1t = await as("rev", () => q("select public.withdraw_approval($1, 'This should have been filed as trad')", [d1.r]));
ok(!!d1.r && !d1a.e && /locked now/.test(errOf(d1t)) && (await row(d1.r)).status === "approved", "a discipline a reviewer approved onto an empty one cannot be taken back by a reviewer (so it cannot be swapped)", errOf(d1) || errOf(d1a) || errOf(d1t) || "taken back");
// (c) locked pins do not move for a signed-in non-owner, whatever function does the write
await db.exec("set session_replication_role = replica");
await q("update public.routes set waypoints = '[{\"name\":\"Base of the climb\",\"type\":\"Base\",\"lat\":48,\"lng\":-121}]'::jsonb where id = $1", [R.id]);
await db.exec("set session_replication_role = origin");
await q("insert into public.route_field_confidence (route_id, field, level, reason) values ($1, 'waypoints', 'high', 'Checked on the ground') on conflict (route_id, field) do update set level = 'high', reason = excluded.reason", [R.id]);
const pinsOf = async () => JSON.stringify((await q("select waypoints from public.routes where id = $1", [R.id])).rows[0].waypoints);
const pins0 = await pinsOf();
await db.exec("begin");
await q("select set_config('request.jwt.claim.sub', $1, true)", [U.climber]);
await q("update public.routes set waypoints = '[{\"name\":\"Base of the climb\",\"type\":\"Base\",\"lat\":48.0013,\"lng\":-121}]'::jsonb where id = $1", [R.id]);
await db.exec("commit");
ok((await pinsOf()) === pins0, "a climber-driven write to a LOCKED route's pins is dropped (the base check-in's consensus used to move them)", await pinsOf());
await db.exec("begin");
await q("select set_config('request.jwt.claim.sub', $1, true)", [U.owner]);
await q("update public.routes set waypoints = '[{\"name\":\"Base of the climb\",\"type\":\"Base\",\"lat\":48.0002,\"lng\":-121}]'::jsonb where id = $1", [R.id]);
await db.exec("commit");
ok((await pinsOf()) !== pins0, "the owner's write still lands");

console.log(fails ? `\nverify-0622: ${fails} FAILED` : "\nverify-0622: ok — a locked field takes a held correction with a reason; owner-only approval; no strike by default");
process.exit(fails ? 1 : 0);
