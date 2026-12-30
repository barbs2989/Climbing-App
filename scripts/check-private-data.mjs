#!/usr/bin/env node
// check:private-data — CAN SOMEBODY SEE, CHANGE OR TAKE WHAT IS NOT THEIRS? Asked of the real migrations.
//
// Owner, 2026-12-26: an automatic test in which made-up climbers try to read and change each other's private data after
// every database change. It replays every migration into PGlite (as check:vouch-rules does: no Docker, no credential,
// no network, nothing live is touched) and asks three kinds of question:
//
//   1. JOURNEYS AND THE PEOPLE IN BETWEEN. Whole paths a climber takes (invited by email, signs up, accepts, reads the
//      chat), and at every step the people who are NOT there yet or no longer: invited, asked to join, left, blocked,
//      not a friend. The faults this was written after were all about somebody in between.
//   2. EVERY TABLE, as a climber with nothing to do with the row and as a guest: read it, change any column of it,
//      delete it, or write one in the owner's name. No table is listed by hand: a NEW table is tested the day its
//      migration is written, and one that is meant to be read by everyone has to be put in OPEN with the reason.
//   3. IDENTITY. A row the climber may change does not become somebody else's by changing whose it is.
//
//   npm run check:private-data                       (~1 minute; .github/workflows/private-data.yml runs it on every
//   npm run check:private-data -- --with <folder>     pull request that touches supabase/)   --with: also replay these
//
// WHAT IT CANNOT SEE: what a security-definer function or an edge function gives away (they run as somebody else),
// files in storage, a live grant that no migration made (check:rls and gen:schema compare those), and a fault that
// needs a state no journey here reaches. A quiet run is evidence, not proof.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd(), DIR = path.join(ROOT, "supabase", "migrations");
const NAME = "check:private-data";
let failures = 0, ran = 0;
const VERBOSE = process.argv.includes("--verbose");
const check = (cond, what, bad) => { ran++; if (cond) { if (VERBOSE) console.log("  ok    " + what); } else { failures++; console.log("  FAIL  " + what + (bad ? "\n          " + bad : "")); } };
const dead = (m) => { console.error(`${NAME} FAILED — ${m}. Nothing below was checked.`); process.exit(1); };

// MEANT TO BE READ BY ANYONE. Writes to them are tested like any other table's.
const OPEN = {
  areas: "the catalog", routes: "the catalog", topos: "topos on public climbs", topo_lines: "topos on public climbs", places: "town names",
  zip_centroids: "public postcodes", area_route_rollup: "counts per area", area_subtree_rollup: "counts per area", contribution_fields: "which fields can be edited",
  route_field_confidence: "how sure a published value is", route_link_ups: "the catalog", route_pairs: "the catalog",
  profiles: "public by design; its hidden columns have their own test (check:profile-privacy)",
  comments: "a thread on a climb is public; threads on private things are tested in the journeys", comment_likes: "follow the comment", comment_reactions: "follow the comment",
};
// A write in somebody's name that is allowed on purpose: table -> why.
const FORGE_OK = {};

let PGlite, ltree, pg_trgm, pgcrypto, uuid_ossp;
try {
  ({ PGlite } = await import("@electric-sql/pglite"));
  ({ ltree } = await import("@electric-sql/pglite/contrib/ltree"));
  ({ pg_trgm } = await import("@electric-sql/pglite/contrib/pg_trgm"));
  ({ pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto"));
  ({ uuid_ossp } = await import("@electric-sql/pglite/contrib/uuid_ossp"));
} catch { dead("@electric-sql/pglite is not installed (npm install)"); }
const replaySrc = fs.readFileSync(path.join(ROOT, "scripts", "check-migration-replay.mjs"), "utf8");
const preStart = replaySrc.indexOf("await db.exec(`");
if (preStart < 0) dead("could not find check:migration-replay's setup block");
const db = new PGlite({ extensions: { ltree, pg_trgm, pgcrypto, uuid_ossp } });
await db.exec(replaySrc.slice(preStart + 15, replaySrc.indexOf("`);", preStart)));
await db.exec(`
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`);
const wi = process.argv.indexOf("--with"), more = wi > 0 ? process.argv[wi + 1] : null;
const files = [...fs.readdirSync(DIR).map((f) => path.join(DIR, f)), ...(more ? fs.readdirSync(more).map((f) => path.join(more, f)) : [])].filter((f) => /^\d+_.*\.sql$/.test(path.basename(f))).sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
for (const f of files) {
  try { await db.exec("begin"); await db.exec(fs.readFileSync(f, "utf8")); await db.exec("commit"); }
  catch (e) { await db.exec("rollback").catch(() => {}); dead(`${path.basename(f)} did not replay: ${e.message}`); }
}
console.log(`${NAME}: ${files.length} migrations replayed.`);

// ── who is who ────────────────────────────────────────────────────────────────────────────────────────────────
const U = (n) => "00000000-0000-4000-8000-0000000000" + n;
const ANA = U("a1"), BEN = U("b2"), CAM = U("c3"), DEE = U("d4"), EVE = U("e5"), NEW = U("f6"), ZED = U("99");
await db.exec(`insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ` + [[ANA, "ana"], [BEN, "ben"], [CAM, "cam"], [DEE, "dee"], [EVE, "eve"], [ZED, "zed"]].map(([id, n]) => `('${id}', '${n}@example.test', '{"name":"${n}"}', now())`).join(", "));
const emails = { [ANA]: "ana@example.test", [BEN]: "ben@example.test", [CAM]: "cam@example.test", [DEE]: "dee@example.test", [EVE]: "eve@example.test", [NEW]: "new@example.test", [ZED]: "zed@example.test" };
/** Run as a climber (uid) or a guest (null). { rows, n } or { error }. `keep: false` undoes it. */
async function as(uid, sql, params = [], keep = true) {
  const role = uid ? "authenticated" : "anon";
  try {
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true), set_config('request.jwt.claim.email', $3, true), set_config('request.jwt.claims', $4, true)",
      [uid || "", role, emails[uid] || "", JSON.stringify(uid ? { sub: uid, role, email: emails[uid] } : { role })]);
    await db.exec("set local role " + role);
    const r = await db.query(sql, params);
    await db.exec(keep ? "commit" : "rollback");
    return { rows: r.rows, n: r.rows.length || r.affectedRows || 0 };
  } catch (e) { await db.exec("rollback").catch(() => {}); return { error: e.message, n: 0 }; }
}
const got = async (uid, sql, params) => { const r = await as(uid, sql, params, false); return r.error ? 0 : r.rows.length; };
const one = async (sql, params) => (await db.query(sql, params)).rows[0] || {};
const must = async (uid, sql, params, what) => { const r = await as(uid, sql, params); check(!r.error && r.n > 0, what, r.error || "nothing was changed"); return r.rows && r.rows[0] ? r.rows[0] : {}; };
/** It must not work: refused, or no row touched. */
const never = async (uid, sql, params, what) => { const r = await as(uid, sql, params, false); check(!!r.error || r.n === 0, what, r.n + " row(s) were changed"); };

// ── 1a. a private group ───────────────────────────────────────────────────────────────────────────────────────
console.log("a private group");
const SECRET = "10000000-0000-4000-8000-000000000001", OTHER = "10000000-0000-4000-8000-000000000002";
await must(ANA, "insert into groups (id, name, visibility, policy, created_by) values ($1, 'Private crew', 'private', 'approval', $2)", [SECRET, ANA], "a climber makes a private group");
await db.query("insert into group_members (group_id, user_id, role, status) values ($1, $2, 'owner', 'active') on conflict do nothing", [SECRET, ANA]);
const POST = (await must(ANA, "insert into group_posts (group_id, author, body) values ($1, $2, 'where we climb') returning id", [SECRET, ANA], "its owner posts in it")).id;
const reads = (uid) => got(uid, "select id from group_posts where group_id = $1", [SECRET]);
await must(ANA, "insert into group_members (group_id, user_id, status, role, invited_by) values ($1, $2, 'invited', 'member', $3) returning id", [SECRET, BEN, ANA], "she invites a climber");
check((await reads(BEN)) === 0, "someone invited who has not accepted cannot read its posts");
check((await reads(ZED)) === 0 && (await reads(null)) === 0, "a stranger and a guest cannot read its posts");
check((await got(ZED, "select id from groups where id = $1", [SECRET])) === 0, "a stranger cannot see that the group exists");
check((await got(ZED, "select id from group_members where group_id = $1", [SECRET])) === 0, "a stranger cannot see who is in it");
await must(BEN, "update group_members set status = 'active', rules_agreed_at = now() where group_id = $1 and user_id = $2 returning id", [SECRET, BEN], "he accepts");
check((await reads(BEN)) === 1, "and now reads its posts");
await must(BEN, "insert into comments (target_id, user_id, text) values ($1, $2, 'nice') returning id", ["gp_" + POST, BEN], "and comments on one");
check((await got(ZED, "select id from comments where target_id = $1", ["gp_" + POST])) === 0, "a stranger cannot read the comments on it");
await never(ZED, "insert into comments (target_id, user_id, text) values ($1, $2, 'hello') returning id", ["gp_" + POST, ZED], "or add one");
await must(EVE, "insert into groups (id, name, visibility, policy, created_by) values ($1, 'Another group', 'public', 'approval', $2)", [OTHER, EVE], "another climber has a group of their own");
await db.query("insert into group_members (group_id, user_id, role, status) values ($1, $2, 'owner', 'active') on conflict do nothing", [OTHER, EVE]);
await must(EVE, "insert into group_members (group_id, user_id, status, role, invited_by) values ($1, $2, 'invited', 'member', $3) returning id", [OTHER, DEE, EVE], "and invites someone to it");
await never(DEE, "update group_members set group_id = $1, status = 'active', rules_agreed_at = now() where user_id = $2 returning id", [SECRET, DEE], "a membership stays with its group");
await must(CAM, "insert into group_members (group_id, user_id, status, role) values ($1, $2, 'pending', 'member') returning id", [OTHER, CAM], "a climber asks to join it");
await never(EVE, "update group_members set user_id = $1, status = 'active' where group_id = $2 and user_id = $3 returning id", [ZED, OTHER, CAM], "a membership stays with its climber");
await never(CAM, "update group_members set status = 'active' where group_id = $1 and user_id = $2 returning id", [OTHER, CAM], "whoever asked to join cannot approve themselves");
await never(BEN, "update group_members set role = 'moderator' where group_id = $1 and user_id = $2 returning id", [SECRET, BEN], "a member cannot make themselves a moderator");
await must(EVE, "update group_members set status = 'active' where group_id = $1 and user_id = $2 returning id", [OTHER, CAM], "the owner approves the request");
await must(BEN, "delete from group_members where group_id = $1 and user_id = $2 returning id", [SECRET, BEN], "the member leaves the private group");
check((await reads(BEN)) === 0, "and can no longer read its posts");

// ── 1b. a crew, and an invite by email all the way to the chat ────────────────────────────────────────────────
console.log("a crew");
const CREW = (await must(ANA, "insert into crews (route_id, created_by) values ('r1', $1) returning id", [ANA], "a climber opens a crew")).id;
const chat = (uid) => got(uid, "select id from crews_messages where crew_id = $1", [CREW]);
await must(ANA, "insert into crews_messages (crew_id, user_id, body) values ($1, $2, 'meet at six') returning id", [CREW, ANA], "she writes in its chat");
await must(ANA, "insert into crew_email_invites (crew_id, email, invited_by) values ($1, 'new@example.test', $2) returning id", [CREW, ANA], "she invites someone by email who has no account");
const invites = (uid) => got(uid, "select id from crew_email_invites where crew_id = $1", [CREW]);
await must(DEE, "insert into crew_members (crew_id, user_id, status, invited_by) values ($1, $2, 'pending', $2)", [CREW, DEE], "a stranger asks to join");
check((await chat(DEE)) === 0, "whoever only asked to join cannot read the chat");
check((await invites(DEE)) === 0, "or the email addresses that were invited");
check((await invites(ZED)) === 0 && (await chat(ZED)) === 0 && (await chat(null)) === 0, "a stranger and a guest see neither");
await never(DEE, "update crew_members set status = 'confirmed' where crew_id = $1 and user_id = $2 returning crew_id", [CREW, DEE], "whoever asked cannot let themselves in");
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ('${NEW}', 'new@example.test', '{"name":"new"}')`);
await as(NEW, "select claim_my_crew_email_invites()");
check(!(await one("select 1 as x from crew_members where crew_id = $1 and user_id = $2", [CREW, NEW])).x, "an account whose email is not confirmed yet does not get the invite");
await db.query("update auth.users set email_confirmed_at = now() where id = $1", [NEW]);
await as(NEW, "select claim_my_crew_email_invites()");
check((await one("select status from crew_members where crew_id = $1 and user_id = $2", [CREW, NEW])).status === "invited", "once it is confirmed, the invite is theirs");
check((await chat(NEW)) === 0, "invited is not in: they cannot read the chat yet");
await must(NEW, "update crew_members set status = 'confirmed' where crew_id = $1 and user_id = $2 returning crew_id", [CREW, NEW], "they accept the invite that came by email");
// the organizer invites somebody by email, then blocks them: the invite must not let them in (0700)
await db.query("insert into crew_email_invites (crew_id, email, invited_by) values ($1, 'zed@example.test', $2)", [CREW, ANA]);
await db.query("insert into blocked_users (blocker, blocked) values ($1, $2)", [ANA, ZED]);
await must(ZED, "select claim_my_crew_email_invites() as n", [], "somebody the organizer has blocked signs in without an error");
check(!(await one("select 1 as x from crew_members where crew_id = $1 and user_id = $2", [CREW, ZED])).x, "and an invite sent to their email before the block does not put them in the crew");
await db.exec(`delete from crew_email_invites where email = 'zed@example.test'; delete from blocked_users where blocked = '${ZED}'`);
check((await chat(NEW)) === 1, "and read the chat");
await must(NEW, "insert into crews_messages (crew_id, user_id, body) values ($1, $2, 'I am in') returning id", [CREW, NEW], "and write in it");
const CREW2 = (await must(EVE, "insert into crews (route_id, created_by) values ('r2', $1) returning id", [EVE], "another climber has another crew")).id;
await never(NEW, "update crew_members set crew_id = $1 where user_id = $2 returning crew_id", [CREW2, NEW], "a place in one crew cannot be moved to another");
await must(NEW, "delete from crew_members where crew_id = $1 and user_id = $2 returning crew_id", [CREW, NEW], "they leave");
check((await chat(NEW)) === 0, "and can no longer read the chat");

// ── 1c. friends, trip reports, messages, blocks ───────────────────────────────────────────────────────────────
console.log("friends, trip reports and messages");
const log = async (vis) => (await one("insert into climb_logs (user_id, route_id, discipline, date_climbed, stars, trip_report_visibility) values ($1, $2, 'trad', current_date - 5, 4, $3) returning id", [ANA, "r-" + vis, vis])).id;
const PRIV = await log("private"), FRI = await log("friends"), PUB = await log("public");
await must(BEN, "insert into connections (requester, addressee, status) values ($1, $2, 'pending') returning id", [BEN, ANA], "a climber asks to be friends");
const sees = (uid, id) => got(uid, "select id from climb_logs where id = $1", [id]);
check((await sees(BEN, FRI)) === 0, "asking is not being: a friends-only report stays closed");
await never(BEN, "update connections set status = 'accepted' where requester = $1 returning id", [BEN], "whoever asked cannot accept for the other");
await must(ANA, "update connections set status = 'accepted' where requester = $1 and addressee = $2 returning id", [BEN, ANA], "she accepts");
check((await sees(BEN, FRI)) === 1 && (await sees(BEN, PRIV)) === 0, "a friend reads the friends-only report, and not the private one");
check((await sees(ZED, FRI)) === 0 && (await sees(ZED, PRIV)) === 0 && (await sees(null, FRI)) === 0, "a stranger and a guest read neither");
for (const [id, name] of [[PRIV, "a private"], [FRI, "a friends-only"]]) {
  await must(ANA, "insert into comments (target_id, user_id, text) values ($1, $2, 'note to self') returning id", ["tr_" + id, ANA], "she comments on " + name + " report of hers");
  check((await got(ZED, "select id from comments where target_id = $1", ["tr_" + id])) === 0 && (await got(null, "select id from comments where target_id = $1", ["tr_" + id])) === 0, "the comments on " + name + " report are as closed as the report");
  await never(ZED, "insert into comments (target_id, user_id, text) values ($1, $2, 'hi') returning id", ["tr_" + id, ZED], "and a stranger cannot add one");
}
await must(ZED, "insert into comments (target_id, user_id, text) values ($1, $2, 'useful') returning id", ["tr_" + PUB, ZED], "anyone signed in can comment on a public report");
const DM = (await must(ANA, "insert into messages (sender_id, recipient_id, body) values ($1, $2, 'are you free') returning id", [ANA, BEN], "she writes to her friend")).id;
check((await got(BEN, "select id from messages where id = $1", [DM])) === 1 && (await got(ZED, "select id from messages where id = $1", [DM])) === 0, "he reads it, and nobody else does");
await never(BEN, "update messages set body = 'changed' where id = $1 returning id", [DM], "whoever receives a message cannot rewrite it");
await must(ANA, "delete from connections where requester = $1 returning id", [BEN], "she ends the friendship");
check((await sees(BEN, FRI)) === 0 && (await got(BEN, "select id from comments where target_id = $1", ["tr_" + FRI])) === 0, "the friends-only report and its comments close again");
await must(ANA, "insert into blocked_users (blocker, blocked) values ($1, $2) returning id", [ANA, BEN], "she blocks him");
await never(BEN, "insert into messages (sender_id, recipient_id, body) values ($1, $2, 'hello?') returning id", [BEN, ANA], "whoever is blocked cannot write to her");
check((await got(BEN, "select id from blocked_users where blocker = $1", [ANA])) === 0, "or see that he is blocked");
for (const col of ["is_admin", "is_owner", "can_review"]) if ((await one("select 1 as x from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = $1", [col])).x) {
  await as(ZED, `update profiles set ${col} = true where id = $1`, [ZED]);
  check((await one(`select coalesce(${col}, false) as v from profiles where id = $1`, [ZED])).v !== true, "nobody makes themselves " + col);
}

// ── 2. every table, as a stranger and as a guest ──────────────────────────────────────────────────────────────
// One row in each table that belongs to ANA in every column that names a climber. The constraints and triggers are out
// of the way while it is written (a made-up row need not be a plausible one); the triggers are back on for the tests.
console.log("every table");
const tables = (await db.query("select c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' order by 1")).rows.map((r) => r.t);
const people = {};
for (const r of (await db.query(`select c.conrelid::regclass::text as t, a.attname as col from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
  where c.contype = 'f' and c.confrelid in ('public.profiles'::regclass, 'auth.users'::regclass) and array_length(c.conkey, 1) = 1`)).rows) (people[r.t.replace(/^public\./, "")] ||= new Set()).add(r.col);
for (const r of (await db.query("select table_name as t, column_name as col, data_type as ty from information_schema.columns where table_schema = 'public' and column_name in ('user_id', 'contributor', 'reporter', 'blocker', 'restrictor', 'author', 'host', 'giver', 'sender_id', 'requester')")).rows) if (["uuid", "text"].includes(r.ty)) (people[r.t] ||= new Set()).add(r.col);
for (const r of (await db.query("select conrelid::regclass::text as t, conname from pg_constraint where contype = 'c' and connamespace = 'public'::regnamespace")).rows) await db.exec(`alter table ${r.t} drop constraint if exists "${r.conname}"`).catch(() => {});
const SPECIAL = { trip_report_visibility: "'private'", visibility: "'private'", shared: "false", resume_public: "false", climber_email: "'ana@example.test'", email: "'ana@example.test'" };
const literal = (c, own) => {
  if (own) return `'${ANA}'`;
  if (SPECIAL[c.name]) return SPECIAL[c.name];
  if (c.type === "ARRAY") return "'{}'";
  return ({ uuid: "'11111111-1111-4111-8111-111111111111'", boolean: "false", jsonb: "'{}'", json: "'{}'", date: "current_date", "timestamp with time zone": "now()", "timestamp without time zone": "now()", integer: "1", bigint: "1", smallint: "1", numeric: "1", "double precision": "1", real: "1", interval: "'1 day'", bytea: "'x'", inet: "'127.0.0.1'" })[c.type] || (c.udt === "ltree" ? "'a.b'" : "'x'");
};
await db.query("update profiles set resume_public = false where id = $1", [ANA]);   // she keeps her résumé to herself
let tested = 0; const unseeded = [];
for (const t of tables) {
  const cols = (await db.query("select column_name as name, data_type as type, udt_name as udt, is_nullable = 'NO' and column_default is null as needed from information_schema.columns where table_schema = 'public' and table_name = $1 and is_generated = 'NEVER' and is_identity = 'NO' order by ordinal_position", [t])).rows;
  const own = people[t] || new Set(), use = cols.filter((c) => c.needed || own.has(c.name) || SPECIAL[c.name]);
  const insert = use.length ? `insert into "${t}" (${use.map((c) => `"${c.name}"`).join(", ")}) values (${use.map((c) => literal(c, own.has(c.name))).join(", ")})` : `insert into "${t}" default values`;
  if (t !== "profiles") {
    try { await db.exec("set session_replication_role = replica"); await db.exec(`delete from "${t}"`); await db.exec(insert); }
    catch (e) { unseeded.push(t + " (" + e.message.slice(0, 80) + ")"); continue; }
    finally { await db.exec("set session_replication_role = origin"); }
  }
  tested++;
  for (const [uid, who] of [[ZED, "a stranger"], [null, "a guest"]]) {
    if (!OPEN[t]) { const r = await as(uid, `select count(*)::int as n from "${t}"`, [], false); check(!!r.error || r.rows[0].n === 0, `${t}: ${who} reads none of another climber's rows`, r.error ? "" : `${r.rows[0].n} row(s) came back. If everyone is meant to read this table, add it to OPEN with the reason`); }
    const mine = t === "profiles" && uid ? ` where id <> '${uid}'` : "";
    let changed = null;
    for (const c of cols) { const r = await as(uid, `update "${t}" set "${c.name}" = ${literal(c, false)}${mine}`, [], false); if (!r.error && r.n) { changed = c.name; break; } }
    check(!changed, `${t}: ${who} changes nothing in another climber's row`, `the column ${changed} was changed`);
    const d = await as(uid, `delete from "${t}"${mine}`, [], false); check(!!d.error || d.n === 0, `${t}: ${who} deletes none of another climber's rows`, d.n + " row(s) went");
    if (own.size && !FORGE_OK[t] && t !== "profiles") {
      await db.exec("begin"); await db.exec(`delete from "${t}"`).catch(() => {}); await db.exec("commit");
      const f = await as(uid, insert, [], false); check(!!f.error, `${t}: ${who} cannot write a row in another climber's name`, "the row was accepted");
      await db.exec("set session_replication_role = replica"); await db.exec(insert).catch(() => {}); await db.exec("set session_replication_role = origin");
    }
  }
}
check(!unseeded.length, "a row could be made up for every table", "not tested: " + unseeded.join("; "));
if (tested < 90) dead(`only ${tested} tables were tested`);
await db.close();
if (failures) { console.error(`\n${NAME} FAILED — ${failures} of ${ran} questions. Someone can reach what is not theirs, or a climber cannot finish a journey. This repository is public: say in the pull request what the fix does, not how the hole is used.`); process.exit(1); }
console.log(`${NAME} ok — ${ran} questions: the journeys of a group, a crew, an email invite and a friendship, and ${tested} tables as a stranger and as a guest.`);
