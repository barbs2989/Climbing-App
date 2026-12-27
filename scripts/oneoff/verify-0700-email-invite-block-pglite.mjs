// verify-0700-email-invite-block-pglite.mjs — an email invite respects a block in either direction (0700).
// Replays the migrations into PGlite ONCE and asks the same questions twice, each time of new climbers and crews: just
// before 0700, where some answers must be wrong (a verifier that cannot fail proves nothing), and after every
// migration, where all must be right. No production database, no service key:
//   node scripts/oneoff/verify-0700-email-invite-block-pglite.mjs
// Exits 1 if an answer after 0700 is wrong, or if none was wrong before it.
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
  const NAMES = ["org", "other", "third", "target", "plain", "blocker", "newcomer", "fresh"];
  NAMES.forEach((k, i) => { U[k] = `00000000-0000-4000-8000-00000000${set}0${i}`; });
  const signUp = (k) => db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [U[k], mail(k)]);
  const profile = (k) => db.query("insert into public.profiles (id, name) values ($1, $2) on conflict (id) do nothing", [U[k], "Climber " + k]);
  for (const k of NAMES.slice(0, 6)) { await signUp(k); await profile(k); }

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
  const must = async (who, sql, p) => { const r = await as(who, sql, p); if (r.error || !r.n) throw new Error(`setup, as ${who}: ${r.error || "nothing written"}: ${sql}`); return r.rows[0]; };
  const crewOf = async (who) => (await must(who, `insert into public.crews (${place.col}, discipline, created_by, cap) values ($1, $2, $3, 0) returning id`, [place.id, place.disc, U[who]])).id;
  const invite = (who, crew, k) => must(who, "insert into public.crew_email_invites (crew_id, email, invited_by) values ($1, $2, $3) returning id", [crew, mail(k), U[who]]);
  const block = (who, whom) => must(who, "insert into public.blocked_users (blocker, blocked) values ($1, $2) returning id", [U[who], U[whom]]);
  const claim = async (k) => { const r = await as(k, "select public.claim_my_crew_email_invites() as n"); return r.error || r.rows[0].n; };
  const accept = async (k, crew) => (await as(k, "update public.crew_members set status = 'confirmed' where crew_id = $1 and user_id = $2 returning user_id", [crew, U[k]])).n === 1;
  const member = (k, crew) => one("select status, invited_by from public.crew_members where crew_id = $1 and user_id = $2", [crew, U[k]]);
  const claimedBy = async (k, crew) => (await one("select claimed_by from public.crew_email_invites where crew_id = $1 and email = $2", [crew, mail(k)])).claimed_by;
  const waits = async (k, crew) => !(await member(k, crew)) && (await claimedBy(k, crew)) === null;
  const invitedBy = async (k, crew, who) => { const m = await member(k, crew); return !!m && m.status === "invited" && m.invited_by === U[who] && (await claimedBy(k, crew)) === U[k]; };

  const crew = await crewOf("org"), crew2 = await crewOf("other");
  let n;

  // 1. The organizer blocks after inviting; another organizer has invited the same climber.
  await invite("org", crew, "target"); await invite("other", crew2, "target");
  await block("org", "target");
  n = await claim("target");
  ok(n === 1, `organizer blocked them: signing in claims only the other crew's invite (got ${n})`);
  ok(!(await member("target", crew)), "…no member row for the crew whose organizer blocked them");
  ok((await claimedBy("target", crew)) === null, "…that email invite still waits");
  ok(!(await accept("target", crew)), "…and there is nothing of that crew's to accept");
  ok(await invitedBy("target", crew2, "other"), "…the other crew's invite is theirs, from its organizer");
  ok(await accept("target", crew2), "…and can be accepted");

  // 2. The reverse: the climber blocked the organizer.
  await invite("org", crew, "blocker"); await block("blocker", "org");
  n = await claim("blocker");
  ok(n === 0 && (await waits("blocker", crew)), `the climber blocked the organizer: nothing claimed, the invite still waits (got ${n})`);

  // 3. No block: claimed and accepted at sign-in.
  await invite("org", crew, "plain");
  n = await claim("plain");
  ok(n === 1 && (await invitedBy("plain", crew, "org")), `no block: signing in claims the invite, from the organizer (got ${n})`);
  ok(await accept("plain", crew), "…and it can be accepted");
  n = await claim("plain");
  ok(n === 0, `…claiming again does nothing (got ${n})`);

  // 4. No block: claimed as the account is created, then accepted.
  await invite("org", crew, "newcomer");
  await signUp("newcomer"); await profile("newcomer");
  ok(await invitedBy("newcomer", crew, "org"), "no block: signing up claims the invite, from the organizer");
  ok(await accept("newcomer", crew), "…and it can be accepted");

  // 5. A block already there as the account is created. A real one cannot be (a block needs both accounts to exist),
  //    so the row is written with the foreign keys off: the sign-up claim asks the same question, and never raises.
  await invite("org", crew, "fresh"); await invite("other", crew2, "fresh");
  await db.exec("set session_replication_role = replica");
  await db.query("insert into public.blocked_users (blocker, blocked) values ($1, $2)", [U.org, U.fresh]);
  await db.exec("set session_replication_role = origin");
  let raised = null;
  try { await signUp("fresh"); await profile("fresh"); } catch (e) { raised = e.message; }
  ok(!raised, "organizer blocked them: the account is still created" + (raised ? " — " + raised : ""));
  ok(await waits("fresh", crew), "…no member row for that crew, and its invite still waits");
  ok((await invitedBy("fresh", crew2, "other")) && (await accept("fresh", crew2)), "…the other crew's invite is claimed and can be accepted");

  // 6. The person asked is the organizer NOW, and lifting the block lets the waiting invite through.
  const crew3 = await crewOf("org");
  await must("org", "insert into public.crew_members (crew_id, user_id, status, invited_by) values ($1, $2, 'invited', $3) returning user_id", [crew3, U.third, U.org]);
  if (!(await accept("third", crew3))) throw new Error("setup: the third climber could not join");
  await invite("org", crew3, "plain"); await block("third", "plain");
  const h = await as("org", "select public.crew_hand_over($1, $2)", [crew3, U.third]);
  if (h.error) throw new Error("setup: hand-over: " + h.error);
  n = await claim("plain");
  ok(n === 0 && (await waits("plain", crew3)), `handed over to someone who blocked them: the invite still waits (got ${n})`);
  await must("third", "delete from public.blocked_users where blocker = $1 and blocked = $2 returning id", [U.third, U.plain]);
  n = await claim("plain");
  ok(n === 1 && (await invitedBy("plain", crew3, "third")), `…and is claimed once the block is lifted (got ${n})`);
  return wrong;
}

let before = null, place = null;
const places = async () => {
  const r = await one("select id from public.routes limit 1"), a = await one("select id from public.areas limit 1");
  if (!r && !a) { console.log("no route or area in the migrations: cannot place a crew"); process.exit(1); }
  return r ? { col: "route_id", id: r.id, disc: null } : { col: "area_id", id: a.id, disc: "sport" };
};
for (const f of fs.readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()) {
  if (f.startsWith("0700_")) {
    place = await places();
    console.log("BEFORE 0700");
    before = await ask("a1");
  }
  await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit");
}
if (before === null) { console.log("0700 is not in supabase/migrations"); process.exit(1); }
console.log("\nAFTER 0700 and every later migration");
place = await places();
const after = await ask("b2");
console.log(`\nwrong answers: ${before} before 0700, ${after} after`);
if (!before) console.log("FAILED: nothing was wrong before 0700, so this verifier does not see what it changes");
if (after) console.log("FAILED: an email invite does not respect a block in both directions");
if (before && !after) console.log("an email invite respects a block in either direction");
process.exit(before && !after ? 0 : 1);
