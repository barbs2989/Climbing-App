// verify-0706-block-covers-crew-requests-pglite.mjs — a block cancels a waiting request to join a crew, and an
// organizer cannot send a new invite to a climber they blocked (0706).
// Replays the migrations into PGlite ONCE and asks the same questions twice, each time of new climbers and crews: just
// before 0706, where some answers must be wrong (a verifier that cannot fail proves nothing), and just after it, where
// all must be right. It stops there: what a later migration decides is that migration's to prove. Everything is written
// as the signed-in climber, the way the app sends it. No production database, no service key:
//   node scripts/oneoff/verify-0706-block-covers-crew-requests-pglite.mjs
// Exits 1 if an answer after 0706 is wrong, or if none was wrong before it.
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { ltree } from "@electric-sql/pglite/contrib/ltree";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";

const DIR = path.join(process.cwd(), "supabase", "migrations");
// The stand-ins for Supabase's own schemas and roles are check:migration-replay's, as check:private-data takes them.
const src = fs.readFileSync(path.join(process.cwd(), "scripts", "check-migration-replay.mjs"), "utf8");
const at = src.indexOf("await db.exec(`");
if (at < 0) { console.log("could not find check:migration-replay's setup block"); process.exit(1); }
const db = new PGlite({ extensions: { ltree, pg_trgm, pgcrypto, uuid_ossp } });
await db.exec(src.slice(at + 15, src.indexOf("`);", at)));
await db.exec(`
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`);
const one = async (sql, p = []) => (await db.query(sql, p)).rows[0];

/** Every question, asked of a new set of climbers. Returns how many answers were wrong. */
async function ask(set) {
  let wrong = 0;
  const ok = (cond, msg) => { console.log((cond ? "  ok    " : "  WRONG ") + msg); if (!cond) wrong++; };
  const U = {}, mail = (k) => `${k}.${set}@example.invalid`;
  // org organizes the crews. ann, cat and fay are blocked BY org; ben blocks org; dan, eve and gil have no block.
  const NAMES = ["org", "other", "ann", "ben", "cat", "dan", "eve", "fay", "gil", "newcomer"];
  const signUp = async (k) => {
    await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [U[k], mail(k)]);
    await db.query("insert into public.profiles (id, name) values ($1, $2) on conflict (id) do nothing", [U[k], "Climber " + k]);
    await db.query("insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, 'key', 'auth')", [U[k], `https://push.example.invalid/${set}/${k}`]);
  };
  NAMES.forEach((k, i) => { U[k] = `00000000-0000-4000-8000-00000000${set}0${i}`; });
  for (const k of NAMES.slice(0, -1)) await signUp(k);

  /** Run as a signed-in climber: { rows, n } or { error }. */
  const as = async (who, sql, p = []) => {
    await db.exec("begin");
    try {
      await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [U[who], JSON.stringify({ sub: U[who], email: mail(who) })]);
      await db.exec("set local role authenticated");
      const r = await db.query(sql, p);
      await db.exec("commit");
      return { rows: r.rows, n: r.affectedRows || r.rows.length };
    } catch (e) { await db.exec("rollback"); return { error: e.message, rows: [], n: 0 }; }
  };
  const sure = (r, what) => { if (r.error || !r.n) throw new Error(`setup: ${what}: ${r.error || "nothing written"}`); return r.rows[0]; };
  const must = async (who, sql, p) => sure(await as(who, sql, p), `as ${who}: ${sql}`);
  const crewOf = async (who) => (await must(who, `insert into public.crews (${place.col}, discipline, created_by, cap) values ($1, $2, $3, 0) returning id`, [place.id, place.disc, U[who]])).id;
  const add = (who, crew, k, st) => as(who, "insert into public.crew_members (crew_id, user_id, status) values ($1, $2, $3)", [crew, U[k], st]); // no RETURNING, as addCrewMember sends it
  const invite = (who, crew, k) => add(who, crew, k, "invited"), request = (k, crew) => add(k, crew, k, "pending");
  const confirm = async (by, k, crew) => (await as(by, "update public.crew_members set status = 'confirmed' where crew_id = $1 and user_id = $2 returning user_id", [crew, U[k]])).n === 1;
  const join = async (who, crew, k) => { sure(await invite(who, crew, k), `${who} invites ${k}`); if (!(await confirm(k, k, crew))) throw new Error(`setup: ${k} could not join`); };
  const mailInvite = (crew, k) => must("org", "insert into public.crew_email_invites (crew_id, email, invited_by) values ($1, $2, $3) returning id", [crew, mail(k), U.org]);
  const waits = async (crew, k) => !!(await one("select 1 from public.crew_email_invites where crew_id = $1 and email = $2 and claimed_by is null", [crew, mail(k)]));
  const claim = async (k) => { const r = await as(k, "select public.claim_my_crew_email_invites() as n"); return r.error || r.rows[0].n; };
  const block = (who, whom) => as(who, "insert into public.blocked_users (blocker, blocked) values ($1, $2) returning *", [U[who], U[whom]]);
  const unblock = (who, whom) => must(who, "delete from public.blocked_users where blocker = $1 and blocked = $2 returning id", [U[who], U[whom]]);
  const blocked = async (who, whom) => !!(await one("select 1 from public.blocked_users where blocker = $1 and blocked = $2", [U[who], U[whom]]));
  const status = async (k, crew) => ((await one("select status from public.crew_members where crew_id = $1 and user_id = $2", [crew, U[k]])) || {}).status || null;
  const told = async () => (await db.query("select 'notice' as via, user_id, kind as what from public.user_notices union all select 'push', user_id, tag from public.push_outbox")).rows;
  const why = (r) => (r.error ? " — " + r.error : "");

  // 0. Requests and answers DO reach these climbers, so silence below means something.
  const spare = await crewOf("org");
  ok((await status("org", spare)) === "confirmed", "starting a crew still puts its organizer in it");
  sure(await request("dan", spare), "dan asks to join");
  let t = await told();
  ok(t.some((x) => x.via === "push" && x.user_id === U.org && String(x.what).startsWith("cjoin-")), "control: a request reaches the organizer's phone");
  await must("org", "delete from public.crew_members where crew_id = $1 and user_id = $2 returning user_id", [spare, U.dan]);
  t = await told();
  ok(t.some((x) => x.via === "notice" && x.user_id === U.dan && x.what === "crew_request_declined"), "control: turning a request down does tell the climber who asked");

  // Setup: what stands between org and ann, and what does not.
  const asked = await crewOf("org"), asked2 = await crewOf("org"), invited = await crewOf("org"), joined = await crewOf("org"), mailed = await crewOf("org");
  const theirs = await crewOf("other"), both = await crewOf("other");
  sure(await request("ann", asked), "ann asks"); sure(await request("ann", asked2), "ann asks"); sure(await request("dan", asked), "dan asks");
  sure(await invite("org", invited, "ann"), "org invites ann");
  await join("org", joined, "ann");
  sure(await request("ann", theirs), "ann asks other");
  await join("other", both, "org"); sure(await request("ann", both), "ann asks other");
  await mailInvite(mailed, "ann");
  const group = (await must("org", "insert into public.groups (name, created_by) values ($1, $2) returning id", ["Group " + set, U.org])).id;
  sure(await as("org", "insert into public.group_members (group_id, user_id, status, invited_by) values ($1, $2, 'invited', $3)", [group, U.ann, U.org]), "org invites ann to a group");
  const row = await must("org", "insert into public.connections (requester, addressee) values ($1, $2) returning id", [U.org, U.ann]);
  await must("ann", "update public.connections set status = 'accepted' where id = $1 returning id", [row.id]);

  // 1. The ORGANIZER blocks a climber who has asked to join.
  let was = (await told()).length;
  let b = await block("org", "ann");
  ok(!b.error && b.n === 1 && (await blocked("org", "ann")), "the organizer blocks a climber who asked to join: the block is saved" + why(b));
  ok((await told()).length === was, `…and nobody is sent a notice or a push (got ${(await told()).length - was})`);
  ok((await status("ann", asked)) === null && (await status("ann", asked2)) === null, "…both waiting requests are cancelled");
  ok(!(await confirm("org", "ann", asked)), "…and there is nothing left to accept");
  ok((await status("ann", invited)) === null, "an unanswered invite is still cancelled too (0705)");
  ok((await status("ann", joined)) === "confirmed", "a crew the climber had JOINED is untouched");
  ok((await status("ann", theirs)) === "pending" && (await status("ann", both)) === "pending", "requests to an unrelated organizer are untouched, one with both of them on it");
  ok((await status("org", both)) === "confirmed" && (await status("dan", asked)) === "pending", "…so are the organizer's own place there and another climber's request");
  ok(await waits(mailed, "ann"), "an email invite nobody has claimed still waits");
  ok(((await one("select status from public.group_members where group_id = $1 and user_id = $2", [group, U.ann])) || {}).status === "invited", "a group invite is untouched");
  ok(!(await one("select 1 from public.connections where id = $1", [row.id])), "the block still ends the friendship");
  let r = await request("ann", asked);
  ok(r.error === "this crew is not taking your request", "asking again while blocked is refused as before, without naming a block (0498)" + why(r));
  await unblock("org", "ann");
  ok((await status("ann", asked)) === null, "unblocking does not bring the request back");
  r = await request("ann", asked);
  ok(!r.error && (await status("ann", asked)) === "pending", "…and the climber can ask again" + why(r));

  // 2. The CLIMBER who asked blocks the organizer.
  const c2 = await crewOf("org");
  sure(await request("ben", c2), "ben asks");
  was = (await told()).length;
  b = await block("ben", "org");
  ok(!b.error && (await blocked("ben", "org")), "the climber who asked blocks the organizer: the block is saved" + why(b));
  ok((await told()).length === was, `…and nobody is sent a notice or a push (got ${(await told()).length - was})`);
  ok((await status("ben", c2)) === null, "…the waiting request is cancelled");

  // 3. A new invite from the organizer.
  const c3 = await crewOf("org");
  sure(await block("org", "cat"), "org blocks cat");
  was = (await told()).length;
  r = await invite("org", c3, "cat");
  ok(!!r.error && (await status("cat", c3)) === null, "the organizer cannot invite a climber they blocked");
  ok(/you’ve blocked this climber/i.test(r.error || ""), "…and is told it is their own block" + why(r));
  ok((await told()).length === was, `…the blocked climber is sent nothing (got ${(await told()).length - was})`);
  r = await invite("org", c3, "eve");
  ok(!r.error && (await status("eve", c3)) === "invited" && (await confirm("eve", "eve", c3)), "anybody else can be invited, and can accept" + why(r));
  r = await invite("org", c3, "ben");
  ok(r.error === "this climber cannot be added to your crew", "a climber who blocked the organizer is refused as before, without naming a block" + why(r));
  await unblock("org", "cat");
  r = await invite("org", c3, "cat");
  ok(!r.error && (await status("cat", c3)) === "invited", "after unblocking, the invite goes" + why(r));

  // 4. Email invites: claimed by the climber, so nothing may raise and nothing may name a block (0700).
  await mailInvite(mailed, "fay"); sure(await block("org", "fay"), "org blocks fay");
  let n = await claim("fay");
  ok(n === 0 && (await waits(mailed, "fay")) && !(await status("fay", mailed)), `a blocked climber signs in: their email invite waits, without an error (got ${n})`);
  await unblock("org", "fay"); n = await claim("fay");
  ok(n === 1 && (await status("fay", mailed)) === "invited", `…and is claimed once the block is lifted (got ${n})`);
  // A block already there as the account is made cannot really happen; the row is written with the foreign keys off.
  await mailInvite(mailed, "newcomer");
  await db.exec("set session_replication_role = replica");
  await db.query("insert into public.blocked_users (blocker, blocked) values ($1, $2)", [U.org, U.newcomer]);
  await db.exec("set session_replication_role = origin");
  let raised = null;
  try { await signUp("newcomer"); } catch (e) { raised = e.message; }
  ok(!raised && (await waits(mailed, "newcomer")), "signing up with an address a blocking organizer invited still makes the account, and the invite waits" + (raised ? " — " + raised : ""));

  // 5. Handing a crew over, with a block between the new organizer and somebody invited.
  const given = await crewOf("other");
  await join("other", given, "gil"); await join("other", given, "eve"); sure(await invite("other", given, "dan"), "other invites dan"); sure(await block("gil", "dan"), "gil blocks dan");
  const h = await as("other", "select public.crew_hand_over($1, $2)", [given, U.gil]);
  ok(!h.error && (await one("select created_by from public.crews where id = $1", [given])).created_by === U.gil, "a crew can still be handed over" + why(h));
  ok((await status("gil", given)) === "confirmed" && (await status("other", given)) === "confirmed" && (await status("eve", given)) === "confirmed", "…with everybody who was in it still in");

  // 6. A cancel the database refuses: the block still stands, and the other crew's request still goes.
  const stuck = await crewOf("org"), free = await crewOf("org");
  sure(await request("eve", stuck), "eve asks"); sure(await request("eve", free), "eve asks");
  await db.exec(`create function public.zz_refuse() returns trigger language plpgsql as $$ begin raise exception 'refused for the test'; end $$;
    create trigger zz_refuse after delete on public.crew_members for each row when (old.crew_id = '${stuck}') execute function public.zz_refuse();`);
  b = await block("org", "eve");
  await db.exec("drop trigger zz_refuse on public.crew_members; drop function public.zz_refuse();");
  ok(!b.error && (await blocked("org", "eve")), "one cancel is refused: the block is saved all the same" + why(b));
  ok((await status("eve", stuck)) === "pending" && (await status("eve", free)) === null, "…that request is left as it was, and the other crew's is cancelled");
  ok((await status("eve", c3)) === "confirmed", "…and the crew they are both in is untouched");
  return wrong;
}

let before = null, place = null;
const ready = async () => {
  await db.query("insert into public.app_settings (key, value) values ('push_open', 'true'), ('push_cap_hour', '1000'), ('push_cap_day', '1000') on conflict (key) do update set value = excluded.value");
  const r = await one("select id from public.routes limit 1"), a = await one("select id from public.areas limit 1");
  if (!r && !a) { console.log("no route or area in the migrations: cannot place a crew"); process.exit(1); }
  place = r ? { col: "route_id", id: r.id, disc: null } : { col: "area_id", id: a.id, disc: "sport" };
};
for (const f of fs.readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()) {
  if (f.startsWith("0706_")) {
    await ready();
    console.log("BEFORE 0706");
    before = await ask("a1");
  }
  await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit");
  if (before !== null) break;
}
if (before === null) { console.log("0706 is not in supabase/migrations"); process.exit(1); }
console.log("\nAFTER 0706");
await ready();
const after = await ask("b2");
console.log(`\nwrong answers: ${before} before 0706, ${after} after`);
if (!before) console.log("FAILED: nothing was wrong before 0706, so this verifier does not see what it changes");
if (after) console.log("FAILED: a block does not cover crew requests and new invites as decided");
if (before && !after) console.log("a block cancels a waiting request to join, and stops the organizer's own new invites");
process.exit(before && !after ? 0 : 1);
