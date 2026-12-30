// verify-0702-block-cancels-crew-invites-pglite.mjs — a block cancels an unanswered crew invite between the two (0702).
// Replays the migrations into PGlite ONCE and asks the same questions twice, each time of new climbers and crews: just
// before 0702, where some answers must be wrong (a verifier that cannot fail proves nothing), and just after it, where
// all must be right. It stops there: what a later migration decides about invites is that migration's to prove. Every block is written as the signed-in climber, the way blockUser() sends it.
// No production database, no service key:
//   node scripts/oneoff/verify-0702-block-cancels-crew-invites-pglite.mjs
// Exits 1 if an answer after 0702 is wrong, or if none was wrong before it.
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
  // org organizes the crews; ann is blocked BY org; ben blocks org; cat declines for herself; dan has no invites.
  const NAMES = ["org", "other", "ann", "ben", "cat", "dan", "eve"];
  for (const [i, k] of NAMES.entries()) {
    U[k] = `00000000-0000-4000-8000-00000000${set}0${i}`;
    await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [U[k], mail(k)]);
    await db.query("insert into public.profiles (id, name) values ($1, $2) on conflict (id) do nothing", [U[k], "Climber " + k]);
    await db.query("insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, 'key', 'auth')", [U[k], `https://push.example.invalid/${set}/${k}`]);
  }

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
  const crewOf = async (who, cap = 0) => (await must(who, `insert into public.crews (${place.col}, discipline, created_by, cap) values ($1, $2, $3, $4) returning id`, [place.id, place.disc, U[who], cap])).id;
  const tryInvite = (who, crew, k) => as(who, "insert into public.crew_members (crew_id, user_id, status) values ($1, $2, 'invited')", [crew, U[k]]); // no RETURNING, as addCrewMember sends it
  const invite = async (who, crew, k) => { const r = await tryInvite(who, crew, k); if (r.error || !r.n) throw new Error(`setup: ${who} invites ${k}: ${r.error}`); };
  const request = async (k, crew) => { const r = await as(k, "insert into public.crew_members (crew_id, user_id, status) values ($1, $2, 'pending')", [crew, U[k]]); if (r.error || !r.n) throw new Error(`setup: ${k} asks to join: ${r.error}`); };
  const accept = async (k, crew) => (await as(k, "update public.crew_members set status = 'confirmed' where crew_id = $1 and user_id = $2 returning user_id", [crew, U[k]])).n === 1;
  const block = (who, whom) => as(who, "insert into public.blocked_users (blocker, blocked) values ($1, $2) returning *", [U[who], U[whom]]);
  const unblock = (who, whom) => must(who, "delete from public.blocked_users where blocker = $1 and blocked = $2 returning id", [U[who], U[whom]]);
  const blocked = async (who, whom) => !!(await one("select 1 from public.blocked_users where blocker = $1 and blocked = $2", [U[who], U[whom]]));
  const status = async (k, crew) => ((await one("select status from public.crew_members where crew_id = $1 and user_id = $2", [crew, U[k]])) || {}).status || null;
  const told = async () => (await db.query("select 'notice' as via, user_id, kind as what, title from public.user_notices union all select 'push', user_id, tag, title from public.push_outbox")).rows;
  const friends = async (a, b) => {
    const row = await must(a, "insert into public.connections (requester, addressee) values ($1, $2) returning id", [U[a], U[b]]);
    await must(b, "update public.connections set status = 'accepted' where id = $1 returning id", [row.id]);
  };
  const linked = async (a, b) => (await one("select count(*)::int as n from public.connections where (requester = $1 and addressee = $2) or (requester = $2 and addressee = $1)", [U[a], U[b]])).n;

  // 0. Notices and pushes DO reach these climbers, so silence below means something.
  const spare = await crewOf("org");
  await invite("org", spare, "cat");
  let t = await told();
  ok(t.some((x) => x.via === "push" && x.user_id === U.cat), "control: an invite reaches the invited climber's phone");
  await must("cat", "delete from public.crew_members where crew_id = $1 and user_id = $2 returning user_id", [spare, U.cat]);
  t = await told();
  ok(t.some((x) => x.via === "notice" && x.user_id === U.org && x.what === "crew_invite_declined"), "control: declining an invite does tell the organizer");

  // Setup: what stands between org and ann, and what does not.
  const invited = await crewOf("org"), invited2 = await crewOf("org"), joined = await crewOf("org"), asked = await crewOf("org");
  const theirs = await crewOf("other"), both = await crewOf("other"), small = await crewOf("org", 2), mailed = await crewOf("org");
  await invite("org", invited, "ann"); await invite("org", invited2, "ann"); await invite("org", small, "ann");
  await invite("org", joined, "ann"); if (!(await accept("ann", joined))) throw new Error("setup: ann could not join");
  await request("ann", asked);
  await invite("other", theirs, "ann");
  await invite("other", both, "ann"); await invite("other", both, "org"); if (!(await accept("org", both))) throw new Error("setup: org could not join");
  await must("org", "insert into public.crew_email_invites (crew_id, email, invited_by) values ($1, $2, $3) returning id", [mailed, mail("ann"), U.org]);
  await invite("org", invited, "dan"); // somebody else's invite to the same crew
  // A day the crew has settled on, so crew_settle_day_after_change() has something to get wrong.
  const day = (await one("select to_char(current_date + 30, 'YYYY-MM-DD') as d")).d;
  await must("org", "update public.crews set dates = jsonb_build_array($2::text) where id = $1 returning id", [invited, day]);
  await must("org", "insert into public.crew_day_acks (crew_id, user_id, date) values ($1, $2, $3) returning crew_id", [invited, U.org, day]);
  const agreed = async () => (await one("select agreed_date::text as d from public.crews where id = $1", [invited])).d;
  if ((await agreed()) !== day) throw new Error("setup: the crew did not settle on its day");
  await friends("org", "ann");
  const full = await tryInvite("org", small, "eve");
  ok(/full/i.test(full.error || ""), "control: a crew of 2 with one invite waiting is full (" + (full.error || "not refused") + ")");

  // 1. The ORGANIZER blocks the climber.
  let was = (await told()).length;
  let b = await block("org", "ann");
  ok(!b.error && b.n === 1 && (await blocked("org", "ann")), "the organizer blocks the climber: the block is saved" + (b.error ? " — " + b.error : ""));
  t = await told();
  ok(t.length === was, `…and nobody is sent a notice or a push (got ${t.length - was})`);
  ok((await status("ann", invited)) === null && (await status("ann", invited2)) === null, "…both unanswered invites are cancelled");
  ok(!(await accept("ann", invited)) && (await status("ann", invited)) !== "confirmed", "…and the climber cannot accept one");
  ok((await agreed()) === day, "…the crew's day has not moved");
  ok((await status("ann", joined)) === "confirmed", "a crew the climber had JOINED is untouched");
  ok((await status("ann", asked)) === "pending", "a request to join is untouched");
  ok((await status("ann", theirs)) === "invited", "an invite from an unrelated organizer is untouched");
  ok((await status("ann", both)) === "invited" && (await status("org", both)) === "confirmed", "a crew where both are only members is untouched");
  ok((await status("dan", invited)) === "invited", "another climber's invite to the same crew is untouched");
  ok(!!(await one("select 1 from public.crew_email_invites where crew_id = $1 and claimed_by is null", [mailed])), "an email invite nobody has claimed still waits");
  ok(await accept("ann", theirs), "…and the unrelated organizer's invite can still be accepted");
  ok((await linked("org", "ann")) === 0, "the block still ends the friendship");
  const freed = await tryInvite("org", small, "eve");
  ok(!freed.error && (await status("eve", small)) === "invited", "the freed spot in the crew of 2 can be given to somebody else" + (freed.error ? " — " + freed.error : ""));

  // 2. Lifting the block restores nothing, and the organizer may invite again.
  await unblock("org", "ann");
  ok((await status("ann", invited)) === null, "unblocking does not bring the invite back");
  const again = await tryInvite("org", invited, "ann");
  ok(!again.error && (await status("ann", invited)) === "invited", "…and the organizer can invite them again" + (again.error ? " — " + again.error : ""));

  // 3. The CLIMBER blocks the organizer.
  const c3 = await crewOf("org");
  await invite("org", c3, "ben");
  was = (await told()).length;
  b = await block("ben", "org");
  ok(!b.error && b.n === 1 && (await blocked("ben", "org")), "the climber blocks the organizer: the block is saved" + (b.error ? " — " + b.error : ""));
  ok((await told()).length === was, `…and nobody is sent a notice or a push (got ${(await told()).length - was})`);
  ok((await status("ben", c3)) === null, "…the unanswered invite is cancelled");
  ok(!(await accept("ben", c3)), "…and the climber cannot accept it");

  // 4. No invites between the two.
  b = await block("dan", "eve");
  ok(!b.error && (await blocked("dan", "eve")), "blocking somebody with no invites works" + (b.error ? " — " + b.error : ""));
  ok((await status("dan", invited)) === "invited" && (await status("eve", small)) === "invited", "…and their invites from others are untouched");

  // 5. A cancel the database refuses: the block still stands, and the other crews' invites still go.
  const stuck = await crewOf("org"), free = await crewOf("org");
  await invite("org", stuck, "cat"); await invite("org", free, "cat");
  await db.exec(`create function public.zz_refuse() returns trigger language plpgsql as $$ begin raise exception 'refused for the test'; end $$;
    create trigger zz_refuse after delete on public.crew_members for each row when (old.crew_id = '${stuck}') execute function public.zz_refuse();`);
  b = await block("org", "cat");
  await db.exec("drop trigger zz_refuse on public.crew_members; drop function public.zz_refuse();");
  ok(!b.error && (await blocked("org", "cat")), "one cancel is refused: the block is saved all the same" + (b.error ? " — " + b.error : ""));
  ok((await status("cat", stuck)) === "invited" && (await status("cat", free)) === null, "…that invite is left as it was, and the other crew's is cancelled");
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
  if (f.startsWith("0702_")) {
    await ready();
    console.log("BEFORE 0702");
    before = await ask("a1");
  }
  await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit");
  if (before !== null) break;
}
if (before === null) { console.log("0702 is not in supabase/migrations"); process.exit(1); }
console.log("\nAFTER 0702");
await ready();
const after = await ask("b2");
console.log(`\nwrong answers: ${before} before 0702, ${after} after`);
if (!before) console.log("FAILED: nothing was wrong before 0702, so this verifier does not see what it changes");
if (after) console.log("FAILED: a block does not cancel an unanswered crew invite as decided");
if (before && !after) console.log("a block cancels an unanswered crew invite between the two, and tells nobody");
process.exit(before && !after ? 0 : 1);
