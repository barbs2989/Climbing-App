#!/usr/bin/env node
// check:vouch-rules — A VOUCH RESTS ON A CLIMB, executed against the real migrations (0640).
//
// Owner, 2026-12-09: you can vouch for a climber only off a climb you two share (a log of yours naming them, or a
// crew trip you were both on, once its day has passed); the vouch stores and shows that climb; one per pair; a vouch
// whose log goes away stops showing until it is pointed at another; it says at least one thing; its receiver can
// hide it; a block either way or a banned voucher silences it; only signed-in climbers read it; and the counts
// count only what shows. Every one of those is a rule in SQL, and a rule in SQL that nothing runs is a comment.
// This replays every migration into PGlite (as check:migration-replay does, with Supabase's default grants, as
// check:trip-reports does), builds five climbers with real-shaped logs and crews, and drives each rule as the
// climber who would try to break it.
//
//   node scripts/check-vouch-rules.mjs
//
// Hand-run, like check:trip-reports (~40 s of WASM replay, no credential, no network): before pushing any change to
// `vouches`, its trigger, its policies or functions, or to the vouch reads and writes in lib/db-social.js.

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "supabase", "migrations");
let failures = 0, ran = 0;
const ok = (m) => { ran++; console.log("  ok    " + m); };
const fail = (m) => { ran++; failures++; console.log("  FAIL  " + m); };
const dead = (m) => { console.error(`check:vouch-rules FAILED — ${m}. Nothing below was checked.`); process.exit(1); };
const check = (cond, good, bad) => (cond ? ok(good) : fail(bad));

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
const pre = replaySrc.slice(preStart + 15, replaySrc.indexOf("`);", preStart));

const db = new PGlite({ extensions: { ltree, pg_trgm, pgcrypto, uuid_ossp } });
await db.exec(pre);
await db.exec(`
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);
const files = fs.readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();
const MIG = files.find((f) => /^0640_/.test(f));
if (!MIG) dead("migration 0640 (a vouch rests on a climb) is not in supabase/migrations");
for (const f of files) {
  try { await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit"); }
  catch (e) { await db.exec("rollback").catch(() => {}); dead(`${f} did not replay: ${e.message}`); }
}
console.log(`check:vouch-rules: ${files.length} migrations replayed with Supabase's default grants.`);

// ── fixtures ──────────────────────────────────────────────────────────────────────────────────────────────────
// A logged a climb with B. A, B and C were on a crew trip yesterday. D is a stranger to all of them. E reads.
const U = (c) => `00000000-0000-4000-8000-0000000000${c}`;
const A = U("a1"), B = U("b2"), C = U("c3"), D = U("d4"), E = U("e5");
const CREW = "10000000-0000-4000-8000-000000000001";   // a trip yesterday: A, B, C
const SOON = "10000000-0000-4000-8000-000000000002";   // a trip next week: A, B
const L1 = "20000000-0000-4000-8000-000000000001";     // A's log naming B
const L2 = "20000000-0000-4000-8000-000000000002";     // A's log naming nobody
const LD = "20000000-0000-4000-8000-000000000003";     // D's log naming A
const L3 = "20000000-0000-4000-8000-000000000004";     // A's second log naming B
await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${A}', 'a@example.test', '{"name":"Avery"}'), ('${B}', 'b@example.test', '{"name":"Blake"}'),
    ('${C}', 'c@example.test', '{"name":"Casey"}'), ('${D}', 'd@example.test', '{"name":"Drew"}'),
    ('${E}', 'e@example.test', '{"name":"Eden"}');
  insert into crews (id, route_id, created_by, agreed_date) values
    ('${CREW}', 'r1', '${A}', to_char(current_date - 2, 'YYYY-MM-DD')),
    ('${SOON}', 'r1', '${A}', to_char(current_date + 7, 'YYYY-MM-DD'));
  insert into crew_members (crew_id, user_id, status, invited_by) values
    ('${CREW}', '${B}', 'confirmed', '${A}'), ('${CREW}', '${C}', 'confirmed', '${A}'), ('${SOON}', '${B}', 'confirmed', '${A}');
  update crew_members set joined_at = now() - interval '30 days', confirmed_at = case when status = 'confirmed' then now() - interval '30 days' end;
  insert into climb_logs (id, user_id, route_id, discipline, date_climbed, stars, partners, trip_report_visibility) values
    ('${L1}', '${A}', 'r1', 'trad', current_date - 40, 4, array['${B}']::uuid[], 'private'),
    ('${L2}', '${A}', 'r2', 'trad', current_date - 30, 4, '{}', 'private'),
    ('${LD}', '${D}', 'r3', 'trad', current_date - 20, 4, array['${A}']::uuid[], 'private'),
    ('${L3}', '${A}', 'r4', 'trad', current_date - 10, 4, array['${B}']::uuid[], 'private');
`);
const TRIP = (await db.query(`select to_char(current_date - 2, 'YYYY-MM-DD') d`)).rows[0].d;

// Run `sql` as a client role with a JWT subject (null = signed out), COMMITTED. Resolves { rows } or { error }.
async function as(role, uid, sql, params = []) {
  try {
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true)", [uid || "", role]);
    await db.exec(`set local role ${role}`);
    const r = await db.query(sql, params);
    await db.exec("commit");
    return { rows: r.rows };
  } catch (e) {
    await db.exec("rollback").catch(() => {});
    return { error: e.message };
  }
}
const SAYS = '{"ratings":{"safety":5},"skills":[],"text":"Solid on lead."}';
const give = (from, to, cols, reason = SAYS) => {
  const k = Object.keys(cols);
  return as("authenticated", from, `insert into vouches (from_id, to_id, reason${k.map((c) => ", " + c).join("")}) values ($1, $2, $3${k.map((_, i) => ", $" + (i + 4)).join("")}) returning id`, [from, to, reason, ...k.map((c) => cols[c])]);
};
const about = async (reader, who) => (await as("authenticated", reader, `select * from vouches_about($1)`, [who])).rows || null;
const given = async (who) => (await as("authenticated", who, `select * from vouches_given()`)).rows || null;
const count = async (reader, who) => { const r = await as("authenticated", reader, `select * from partner_counts($1::uuid[])`, [[who]]); return r.rows && r.rows[0] ? r.rows[0].vouches : null; };
const direct = async (reader, id) => { const r = await as("authenticated", reader, `select id from vouches where id = $1`, [id]); return r.rows ? r.rows.length : null; };
// What a third party gets, everywhere at once: the function, the count, and the TABLE, which must never hand a third
// party a vouch at all (`table` is true only if it leaked one).
const shown = async (id, to) => {
  const a = await about(E, to), d = await direct(E, id), n = await count(E, to);
  return { fn: !!(a && a.some((r) => r.id === id)), table: d !== 0, count: n };
};

// ── 1. signed out reads nothing ─────────────────────────────────────────────────────────────────────────────
{
  const t = await as("anon", null, `select * from vouches limit 1`);
  const f1 = await as("anon", null, `select * from vouches_about($1)`, [B]);
  const f2 = await as("anon", null, `select * from vouch_climbs_with($1)`, [B]);
  check(t.error && f1.error && f2.error, "signed out cannot read the vouches table, vouches_about or vouch_climbs_with",
    `signed out reached vouches (table: ${t.error ? "refused" : "READ"}, vouches_about: ${f1.error ? "refused" : "READ"}, vouch_climbs_with: ${f2.error ? "refused" : "READ"})`);
}

// ── 2. the climbs two climbers share ────────────────────────────────────────────────────────────────────────
{
  const ab = (await as("authenticated", A, `select * from vouch_climbs_with($1)`, [B])).rows || [];
  check(ab.length === 3 && ab.filter((r) => r.kind === "log").length === 2 && ab.some((r) => r.kind === "trip" && r.crew_id === CREW),
    "A shares three climbs with B: two logs naming B and the crew trip whose day has passed, not next week's",
    `A's climbs with B read ${JSON.stringify(ab.map((r) => [r.kind, r.log_id || r.crew_id]))}`);
  const db_ = (await as("authenticated", D, `select * from vouch_climbs_with($1)`, [B])).rows || [];
  const ba = (await as("authenticated", B, `select * from vouch_climbs_with($1)`, [A])).rows || [];
  check(db_.length === 0, "a stranger shares no climb with B", `D shares ${db_.length} climb(s) with B`);
  check(ba.length === 1 && ba[0].kind === "trip", "B shares only the crew trip with A: A's logs are A's to vouch from, not B's",
    `B's climbs with A read ${JSON.stringify(ba.map((r) => r.kind))}`);
  const among = (await as("authenticated", A, `select * from vouchable_among($1::uuid[])`, [[B, C, D, E]])).rows || [];
  const ids = among.map((r) => Object.values(r)[0]).sort();
  check(ids.length === 2 && ids.includes(B) && ids.includes(C), "vouchable_among names exactly the climbers A shares a climb with (B and C)", `vouchable_among read ${JSON.stringify(ids)}`);
}

// ── 3. who may vouch, off what ──────────────────────────────────────────────────────────────────────────────
let V;   // A's vouch for B
{
  const none = await give(D, B, {});
  const stranger = await give(D, B, { log_id: LD });
  const notNamed = await give(A, C, { log_id: L2 });
  const othersLog = await give(B, A, { log_id: L1 });
  const early = await give(A, B, { trip_crew: SOON, trip_date: (await db.query(`select to_char(current_date + 7, 'YYYY-MM-DD') d`)).rows[0].d });
  const notOnTrip = await give(D, A, { trip_crew: CREW, trip_date: TRIP });
  const wrongDay = await give(B, C, { trip_crew: CREW, trip_date: (await db.query(`select to_char(current_date - 9, 'YYYY-MM-DD') d`)).rows[0].d });
  const both = await give(A, B, { log_id: L1, trip_crew: CREW, trip_date: TRIP });
  const forged = await as("authenticated", D, `insert into vouches (from_id, to_id, reason, log_id) values ($1, $2, $3, $4)`, [A, B, SAYS, L1]);
  check(none.error && stranger.error && notNamed.error && othersLog.error && early.error && notOnTrip.error && wrongDay.error && both.error && forged.error,
    "refused: no climb, a log that does not name them, someone else's log, a trip that has not happened, a trip they were not on, the wrong day, two climbs at once, and a vouch in another climber's name",
    `a vouch that should be refused was written (no climb: ${!none.error}, D's log for B: ${!stranger.error}, log not naming C: ${!notNamed.error}, B off A's log: ${!othersLog.error}, future trip: ${!early.error}, not on trip: ${!notOnTrip.error}, wrong day: ${!wrongDay.error}, both: ${!both.error}, forged: ${!forged.error})`);
  const empty1 = await give(A, B, { log_id: L1 }, '{"ratings":{},"skills":[],"text":"  "}');
  const empty2 = await give(A, B, { log_id: L1 }, null);
  check(empty1.error && empty2.error, "a vouch that says nothing is refused", `an empty vouch was written (${!empty1.error}, ${!empty2.error})`);
  const good = await give(A, B, { log_id: L1 });
  if (good.error || !good.rows.length) dead(`A could not vouch for B off the climb they logged together: ${good.error}`);
  V = good.rows[0].id;
  ok("A vouches for B off the climb A logged with B");
  const chosen = "30000000-0000-4000-8000-000000000009";
  const pickId = await as("authenticated", C, `insert into vouches (id, from_id, to_id, reason, trip_crew, trip_date) values ($1, $2, $3, $4, $5, $6) returning id`, [chosen, C, B, SAYS, CREW, TRIP]);
  check(!pickId.error && pickId.rows[0].id !== chosen, "a voucher cannot choose a vouch's id: reports and appeals point at it by id", `a client-chosen id was kept: ${pickId.error || pickId.rows[0].id}`);
  await db.exec(`delete from vouches where from_id = '${C}' and to_id = '${B}'; delete from vouch_marks where from_id = '${C}' and to_id = '${B}';`);
  const twice = await give(A, B, { log_id: L3 });
  check(twice.error, "one vouch per pair: a second is refused", "A vouched for B twice");
  const tap = await give(B, C, { trip_crew: CREW, trip_date: TRIP }, '{"ratings":{},"skills":[],"text":"","wouldClimbAgain":true}');
  check(!tap.error, "B vouches for C off the crew trip, saying only that they would climb with them again", `the crew-trip vouch was refused: ${tap.error}`);
  const stamped = await as("authenticated", C, `insert into vouches (from_id, to_id, reason, trip_crew, trip_date, hidden_at, moderation, created_at) values ($1, $2, $3, $4, $5, now(), 'removed', '2001-01-01') returning id`, [C, A, SAYS, CREW, TRIP]);
  // Read back as the database owner: the voucher may not select these columns (section 4).
  const kept = stamped.error ? null : (await db.query(`select hidden_at, moderation, created_at, trip_route_id from vouches where id = $1`, [stamped.rows[0].id])).rows[0];
  check(kept && kept.hidden_at === null && kept.moderation === "visible" && new Date(kept.created_at).getFullYear() > 2020 && kept.trip_route_id === "r1",
    "a new vouch cannot arrive hidden, removed or backdated, and a trip vouch copies the trip's climb",
    `a new vouch kept what its author sent: ${stamped.error || JSON.stringify(kept)}`);
}

// ── 4. what a reader gets ───────────────────────────────────────────────────────────────────────────────────
{
  const rows = await about(E, B);
  const r = rows && rows.find((x) => x.id === V);
  const month = (await db.query(`select to_char(date_trunc('month', current_date - 40), 'YYYY-MM-DD') d`)).rows[0].d;
  const got = r && (r.climb_month instanceof Date ? r.climb_month.toISOString().slice(0, 10) : String(r.climb_month).slice(0, 10));
  check(r && r.climb_route_id === "r1" && got === month && r.hidden === false,
    "a signed-in reader gets the vouch with the climb it rests on and that climb's MONTH, not its day",
    `the vouch read ${JSON.stringify(r)} (expected month ${month})`);
  const s = await shown(V, B);
  check(s.fn && s.count === 1, "it shows on the function and the count", `shown: ${JSON.stringify(s)}`);
  const mine = await as("authenticated", A, `select id, reason, log_id from vouches where id = $1`, [V]);
  const peek = await as("authenticated", A, `select hidden_at, moderation from vouches where id = $1`, [V]);
  const star = await as("authenticated", A, `select * from vouches where id = $1`, [V]);
  const rcv = await direct(B, V);
  check(!s.table && rcv === 0 && mine.rows && mine.rows.length === 1 && peek.error && star.error,
    "the TABLE gives a vouch to its voucher alone, and never the columns that say it was hidden or taken down",
    `table reads: third party ${s.table ? "READ" : "none"}, receiver ${rcv}, voucher own ${mine.error || mine.rows.length}, voucher hidden_at/moderation ${peek.error ? "refused" : "READ"}, voucher * ${star.error ? "refused" : "READ"}`);
  const rel = await as("authenticated", E, `select * from reliability_of_users($1::uuid[])`, [[B]]);
  check(rel.rows && rel.rows[0] && !("rel_n" in rel.rows[0]) && !("rel_avg" in rel.rows[0]) && rel.rows[0].trips === 0,
    "reliability_of_users returns crew-trip counts only: no vouch stars", `reliability read ${rel.error || JSON.stringify(rel.rows[0])}`);
}

// ── 5. what the voucher and the receiver may change ─────────────────────────────────────────────────────────
{
  const move = await as("authenticated", A, `update vouches set to_id = $2 where id = $1`, [V, C]);
  const selfHide = await as("authenticated", A, `update vouches set hidden_at = null, moderation = 'visible' where id = $1`, [V]);
  const theirs = await as("authenticated", B, `update vouches set reason = $2 where id = $1 returning id`, [V, SAYS]);
  check(move.error && selfHide.error && (theirs.error || theirs.rows.length === 0),
    "the voucher cannot move a vouch or touch hidden/moderation, and the receiver cannot reword it",
    `a forbidden change went through (move: ${!move.error}, hidden/moderation: ${!selfHide.error}, receiver reworded: ${!theirs.error && theirs.rows.length})`);
  const reword = await as("authenticated", A, `update vouches set reason = $2 where id = $1 returning updated_at`, [V, '{"text":"Still solid."}']);
  check(!reword.error && reword.rows.length === 1 && reword.rows[0].updated_at, "the voucher rewords their vouch, and it is stamped as updated", `rewording failed: ${reword.error}`);
  const blank = await as("authenticated", A, `update vouches set reason = '{}' where id = $1`, [V]);
  check(blank.error, "rewording a vouch to nothing is refused", "a vouch was reworded to nothing");
  const badPoint = await as("authenticated", A, `update vouches set log_id = $2 where id = $1`, [V, L2]);
  check(badPoint.error, "pointing a vouch at a log that does not name them is refused", "a vouch was pointed at a log that does not name the receiver");
}

// ── 6. the climb goes away, and comes back ──────────────────────────────────────────────────────────────────
{
  const del = await as("authenticated", A, `delete from climb_logs where id = $1 returning id`, [L1]);
  check(!del.error && del.rows.length === 1, "a vouch does not stop its own log being deleted", `deleting the log failed: ${del.error}`);
  const s = await shown(V, B);
  const g = (await given(A) || []).find((r) => r.id === V);
  check(!s.fn && !s.table && s.count === 0 && g && g.needs_climb === true,
    "with its log deleted the vouch leaves the function, the table and the count, and its voucher reads needs_climb",
    `after the log was deleted: ${JSON.stringify(s)}, voucher reads ${JSON.stringify(g && g.needs_climb)}`);
  const words = await as("authenticated", A, `update vouches set reason = $2 where id = $1 returning id`, [V, SAYS]);
  check(!words.error && words.rows.length === 1, "the voucher can still reword a vouch that needs a climb", `rewording a vouch with no climb failed: ${words.error}`);
  const point = await as("authenticated", A, `update vouches set log_id = $2, trip_crew = null, trip_date = null where id = $1 returning id`, [V, L3]);
  const s2 = await shown(V, B);
  check(!point.error && s2.fn && s2.count === 1, "pointed at another climb they share, it shows again", `re-pointing: ${point.error || JSON.stringify(s2)}`);
  await db.exec(`update climb_logs set partners = '{}' where id = '${L3}'`);
  const s3 = await shown(V, B);
  await db.exec(`update climb_logs set partners = array['${B}']::uuid[] where id = '${L3}'`);
  const s4 = await shown(V, B);
  check(!s3.fn && !s3.table && s3.count === 0 && s4.fn, "taking the partner off the log silences the vouch, and tagging them again brings it back", `partner off: ${JSON.stringify(s3)}, back on: ${JSON.stringify(s4)}`);
  await db.exec(`insert into climb_log_confirmations (log_id, partner_id, verdict) values ('${L3}', '${B}', 'denied')`);
  const s5 = await shown(V, B);
  await db.exec(`delete from climb_log_confirmations where log_id = '${L3}'`);
  check(!s5.fn && !s5.table && s5.count === 0, "a log its partner answered \"I wasn't on this climb\" backs no vouch", `after the partner denied the log: ${JSON.stringify(s5)}`);
  // Through the team's own function: climb_logs.moderation refuses a direct write (guard_moderation_column).
  await db.exec(`select _set_content_moderation('trip_report', '${L3}', 'removed')`);
  const s6 = await shown(V, B);
  await db.exec(`select _set_content_moderation('trip_report', '${L3}', 'visible')`);
  check(!s6.fn && !s6.table, "a log the team took down backs no vouch", `after the log was taken down: ${JSON.stringify(s6)}`);
}

// ── 7. the receiver hides it ────────────────────────────────────────────────────────────────────────────────
{
  const notMine = await as("authenticated", C, `select set_vouch_hidden($1, true) as r`, [V]);
  const voucher = await as("authenticated", A, `select set_vouch_hidden($1, true) as r`, [V]);
  check(notMine.rows && notMine.rows[0].r === false && voucher.rows && voucher.rows[0].r === false && (await shown(V, B)).fn,
    "only the receiver can hide a vouch: a bystander and the voucher change nothing", "someone other than the receiver hid a vouch");
  const hide = await as("authenticated", B, `select set_vouch_hidden($1, true) as r`, [V]);
  const s = await shown(V, B);
  const mine = (await about(B, B) || []).find((r) => r.id === V);
  const g = (await given(A) || []).find((r) => r.id === V);
  check(hide.rows && hide.rows[0].r === true && !s.fn && !s.table && s.count === 0, "hidden by its receiver, it leaves the function, the table and the count", `after hiding: ${JSON.stringify(s)}`);
  check(mine && mine.hidden === true, "the receiver still reads it, marked hidden", `the receiver read ${JSON.stringify(mine)}`);
  check(g && g.needs_climb === false && !("hidden" in g), "the voucher is not told: their own read says nothing about it", `the voucher read ${JSON.stringify(g)}`);
  const selfCount = await count(B, B);
  check(selfCount === 0, "the receiver's own count leaves it out too", `the receiver counts ${selfCount}`);
  // ...and not told by the receiver's PROFILE either: there the voucher still finds their own vouch, unmarked, and counted.
  const asVoucher = (await about(A, B) || []).find((r) => r.id === V), vCount = await count(A, B);
  check(asVoucher && asVoucher.hidden === false && vCount === 1, "on the receiver's profile the voucher still finds their own hidden vouch, unmarked and counted, so nothing there tells them", `the voucher reads ${JSON.stringify(asVoucher && asVoucher.hidden)} on the receiver's profile, count ${vCount}`);
  // ...nor by report_content: the voucher's own vouch answers "your own content" hidden or not, never "not available".
  const ownHidden = await as("authenticated", A, `select report_content('vouch', $1, 'Something else') as id`, [V]);
  const thirdHidden = await as("authenticated", E, `select report_content('vouch', $1, 'Something else') as id`, [V]);
  check(ownHidden.error && /your own/.test(ownHidden.error) && thirdHidden.error && /not available/.test(thirdHidden.error),
    "reporting does not tell the voucher either: their hidden vouch is still \"your own content\", while a third party cannot reach it",
    `report of a hidden vouch: voucher "${ownHidden.error || "FILED"}", third party "${thirdHidden.error || "FILED"}"`);
  await as("authenticated", B, `select set_vouch_hidden($1, false) as r`, [V]);
  check((await shown(V, B)).count === 1, "shown again, it counts again", "un-hiding did not bring the vouch back");
  // WITHDRAW AND RE-POST must not undo a hide: the new row would otherwise arrive un-hidden, with a new id.
  await as("authenticated", B, `select set_vouch_hidden($1, true) as r`, [V]);
  const gone = await as("authenticated", A, `delete from vouches where id = $1 returning id`, [V]);
  const again = await give(A, B, { log_id: L3 });
  if (gone.error || again.error || !again.rows.length) dead(`A could not withdraw and re-post: ${gone.error || again.error}`);
  check(again.rows[0].id === V, "a withdrawn vouch posted again is the same vouch: it keeps its id, so reports against it still point at it", `the re-posted vouch has a new id (${again.rows[0].id} was ${V})`);
  const stamp = (await db.query(`select (now() - created_at) < interval '1 minute' as fresh, updated_at from vouches where id = $1`, [V])).rows[0];
  check(stamp && stamp.fresh === true && stamp.updated_at === null, "and it is dated when it was posted again, not edited", `the re-posted vouch is stamped ${JSON.stringify(stamp)}`);
  V = again.rows[0].id;
  const s3 = await shown(V, B);
  const mine2 = (await about(B, B) || []).find((r) => r.id === V);
  check(!s3.fn && s3.count === 0 && mine2 && mine2.hidden === true, "withdrawing a hidden vouch and vouching again leaves it hidden", `after withdraw and re-post: ${JSON.stringify(s3)}, receiver reads ${JSON.stringify(mine2 && mine2.hidden)}`);
  await as("authenticated", B, `select set_vouch_hidden($1, false) as r`, [V]);
  check((await shown(V, B)).count === 1, "and its receiver can still show it", "the re-posted vouch could not be shown again");
}

// ── 8. a block and a ban silence it ─────────────────────────────────────────────────────────────────────────
{
  await as("authenticated", B, `insert into blocked_users (blocker, blocked) values ($1, $2)`, [B, A]);
  const s = await shown(V, B);
  const reword = await as("authenticated", A, `update vouches set reason = $2 where id = $1`, [V, '{"text":"After the block."}']);
  const climbs = (await as("authenticated", A, `select * from vouch_climbs_with($1)`, [B])).rows || [];
  check(!s.fn && !s.table && s.count === 0 && reword.error && climbs.length === 0,
    "blocked by its receiver: the vouch does not show or count, its voucher cannot reword it, and they share no climb to vouch from",
    `under a block: ${JSON.stringify(s)}, reword ${reword.error ? "refused" : "WROTE"}, shared climbs ${climbs.length}`);
  // 0691: the block refuses the voucher's WORDS, not every write to the row. Hiding it, a team hold and the log's
  // ON DELETE SET NULL are updates of the vouch too, and 0669's guard refused them all while the block stood.
  const hideIt = await as("authenticated", B, `select set_vouch_hidden($1, true) as r`, [V]);
  const showIt = await as("authenticated", B, `select set_vouch_hidden($1, false) as r`, [V]);
  let held = null; try { await db.query(`update vouches set moderation = 'held' where id = $1`, [V]); await db.query(`update vouches set moderation = 'visible' where id = $1`, [V]); } catch (e) { held = e.message; }
  let cleared = null; try { await db.exec(`begin`); await db.query(`update vouches set log_id = null, trip_crew = null, trip_date = null where id = $1`, [V]); await db.exec(`rollback`); } catch (e) { cleared = e.message; await db.exec(`rollback`).catch(() => {}); }
  check(!hideIt.error && !showIt.error && !held && !cleared,
    "under a block the vouch can still be hidden by its receiver, held by the team, and lose its climb when the log is deleted",
    `hide ${hideIt.error || "ok"}, show ${showIt.error || "ok"}, team hold ${held || "ok"}, climb cleared ${cleared || "ok"}`);
  await db.exec(`delete from blocked_users`);
  await as("authenticated", A, `insert into blocked_users (blocker, blocked) values ($1, $2)`, [A, B]);
  const s2 = await shown(V, B);
  await db.exec(`delete from blocked_users`);
  check(!s2.fn && !s2.count && (await shown(V, B)).count === 1, "a block the other way silences it too, and lifting the block brings it back", `voucher blocked receiver: ${JSON.stringify(s2)}`);
  await db.exec(`insert into account_standing (user_id, status, reason) values ('${A}', 'banned', 'test')`);
  const s3 = await shown(V, B);
  await db.exec(`update account_standing set status = 'suspended', until = now() + interval '3 days' where user_id = '${A}'`);
  const s4 = await shown(V, B);
  await db.exec(`update account_standing set until = now() - interval '1 minute' where user_id = '${A}'`);
  const s5 = await shown(V, B);
  await db.exec(`delete from account_standing`);
  // A viewer the RECEIVER blocked reads nothing about them: not the list, not the count.
  await as("authenticated", B, `insert into blocked_users (blocker, blocked) values ($1, $2)`, [B, E]);
  const be = await about(E, B), bn = await count(E, B);
  await db.exec(`delete from blocked_users`);
  // null = partner_counts returned no row at all: a blocked viewer cannot read the profile it counts for.
  check(be && be.length === 0 && (bn === 0 || bn === null), "a viewer the climber blocked reads none of their vouches and counts none", `blocked viewer read ${JSON.stringify(be && be.length)} vouch(es), count ${bn}`);
  check(!s3.fn && !s3.table && s3.count === 0, "a banned voucher's vouch does not show or count", `voucher banned: ${JSON.stringify(s3)}`);
  check(!s4.fn && s4.count === 0 && s5.fn && s5.count === 1, "a suspended voucher's vouch is silent for the suspension and returns when it ends", `suspended: ${JSON.stringify(s4)}, lapsed: ${JSON.stringify(s5)}`);
}

// ── 9. it can be reported and taken down ────────────────────────────────────────────────────────────────────
{
  const own = await as("authenticated", A, `select report_content('vouch', $1, 'Something else') as id`, [V]);
  const rep = await as("authenticated", B, `select report_content('vouch', $1, 'Dangerous or false safety information', 'We never climbed.') as id`, [V]);
  const snap = rep.rows ? (await db.query(`select snapshot, reported_id, target_kind from user_reports where id = $1`, [rep.rows[0].id])).rows[0] : null;
  check(own.error && snap && snap.target_kind === "vouch" && snap.reported_id === A && /Solid on lead/.test(snap.snapshot || ""),
    "its receiver reports a vouch, the report holds its words and names its voucher, and the voucher cannot report their own",
    `report: own ${own.error ? "refused" : "FILED"}, receiver ${rep.error || JSON.stringify(snap)}`);
  await db.exec(`select _set_content_moderation('vouch', '${V}', 'held')`);
  const gh = (await given(A) || []).find((r) => r.id === V);
  check(gh && gh.held === true && !(await shown(V, B)).fn, "held for review, it shows to nobody else and its voucher reads that it is held", `held: voucher reads ${JSON.stringify(gh && gh.held)}`);
  await db.exec(`select _set_content_moderation('vouch', '${V}', 'removed')`);
  const s = await shown(V, B);
  const g = (await given(A) || []).find((r) => r.id === V);
  const rcv = (await about(B, B) || []).find((r) => r.id === V);
  const appeal = await as("authenticated", A, `select file_appeal('vouch', $1, 'We did climb together.') as id`, [V]);
  const notMine = await as("authenticated", B, `select file_appeal('vouch', $1, 'Not mine to appeal.') as id`, [V]);
  check(!appeal.error && appeal.rows[0].id && notMine.error, "its voucher can appeal a take-down, and nobody else can", `appeal: voucher ${appeal.error || "filed"}, receiver ${notMine.error ? "refused" : "FILED"}`);
  // WITHDRAW AND RE-POST must not undo a take-down either.
  await as("authenticated", A, `delete from vouches where id = $1`, [V]);
  const re = await give(A, B, { log_id: L3 });
  if (re.error || !re.rows.length) dead(`A could not re-post after a take-down: ${re.error}`);
  V = re.rows[0].id;
  const s9 = await shown(V, B);
  check(!s9.fn && s9.count === 0, "withdrawing a removed vouch and vouching again leaves it removed", `after withdraw and re-post of a removed vouch: ${JSON.stringify(s9)}`);
  await db.exec(`select _set_content_moderation('vouch', '${V}', 'visible')`);
  check(!s.fn && !s.table && s.count === 0 && !rcv && g && g.removed === true, "taken down by the team, it shows to nobody but its voucher, who reads that it was removed", `after take-down: ${JSON.stringify(s)}, receiver ${JSON.stringify(rcv)}, voucher ${JSON.stringify(g && g.removed)}`);
}

// ── 9b. a crew trip that did not happen, or that one of them missed, backs nothing ───────────────────────────
{
  // B vouched for C off the crew trip (section 3). Reports are written as the database owner: submit_trip_report's
  // own window and reveal rules are check:trip-reports' subject, not this guard's.
  const cn = () => count(E, C);
  const rep = (reporter, aboutId, outcome, days = 0) => db.exec(`insert into crew_trip_reports (crew_id, trip_crew, reporter_id, about_id, trip_date, outcome, updated_at) values ('${CREW}', '${CREW}', '${reporter}', ${aboutId ? `'${aboutId}'` : "null"}, '${TRIP}', '${outcome}', now() - interval '${days} days')`);
  // Each branch of "called off" on its own, so neither can be deleted unnoticed. B vouched for C; A and D are neither.
  const before = await cn();
  await rep(A, null, "called_off");
  const third = await cn();                             // one other crewmate alone
  await rep(D, null, "called_off");
  const twoOthers = await cn();                         // two crewmates, neither of the two
  await db.exec(`delete from crew_trip_reports`);
  await rep(C, null, "called_off");
  const oneOfThem = await cn();                         // the receiver alone
  await rep(B, C, "on_time");
  const went = await cn();                              // ...but a report puts one of them on it
  await db.exec(`delete from crew_trip_reports`);
  check(before === 1 && third === 1, "one other crewmate calling the trip off does not silence the two who went", `trip vouch count: before ${before}, after a third member's called-off ${third}`);
  check(twoOthers === 0, "two crewmates calling it off does", `trip vouch count after two others called it off: ${twoOthers}`);
  check(oneOfThem === 0 && went === 1, "so does one of the two themselves, unless a report puts one of them on the trip", `trip vouch count: receiver called it off ${oneOfThem}, with an on-time report ${went}`);
  await rep(A, C, "no_show", 0);
  const fresh = await cn();
  await db.exec(`update crew_trip_reports set updated_at = now() - interval '8 days'`);
  const told = await cn();
  await db.exec(`insert into crew_trip_replies (trip_crew, trip_date, reporter_id, about_id, outcome, reply) values ('${CREW}', '${TRIP}', '${A}', '${C}', 'no_show', 'was_there')`);
  const disputed = await cn();
  await db.exec(`delete from crew_trip_replies; delete from crew_trip_reports;`);
  check(fresh === 1 && told === 0 && disputed === 1, "a revealed report that one of them did not show silences the vouch; an unrevealed one does not, nor one answered \"I was there\"", `no-show report: unrevealed ${fresh}, revealed ${told}, disputed ${disputed}`);
  const blockedTrip = await give(A, C, { trip_crew: CREW, trip_date: TRIP });
  check(!blockedTrip.error, "with the reports gone the trip backs a vouch again", `A could not vouch for C off the trip: ${blockedTrip.error}`);
}

// ── 10. the one-time pass over vouches that predate the rule ────────────────────────────────────────────────
{
  const src = fs.readFileSync(path.join(DIR, MIG), "utf8").replace(/\r\n/g, "\n");
  const a = src.indexOf("-- 7. the vouches that already exist"), b = src.lastIndexOf("commit;");
  if (a < 0 || b < a) dead("could not find the existing-vouch pass in 0640");
  const pass = src.slice(a, b);
  // As they were before the rule: no climb. D->A has a log (D's, naming A), E->D has nothing, C->B has the crew trip.
  await db.exec(`
    delete from vouches where from_id in ('${D}', '${E}') or (from_id = '${C}' and to_id = '${B}');
    insert into vouches (from_id, to_id, reason) values
      ('${D}', '${A}', '{"text":"old"}'), ('${E}', '${D}', '{"text":"old"}'), ('${C}', '${B}', '{"text":"old"}');
  `);
  await db.exec(pass);
  const rows = (await db.query(`select from_id, to_id, log_id, trip_crew, trip_date, trip_route_id from vouches where reason = '{"text":"old"}'`)).rows;
  const da = rows.find((r) => r.from_id === D), ed = rows.find((r) => r.from_id === E), cb = rows.find((r) => r.from_id === C);
  check(da && da.log_id === LD && !da.trip_crew, "an older vouch is attached to the log its voucher holds naming the receiver", `D's vouch for A: ${JSON.stringify(da)}`);
  check(cb && cb.trip_crew === CREW && cb.trip_route_id === "r1" && !cb.log_id, "an older vouch between crewmates is attached to their crew trip", `C's vouch for B: ${JSON.stringify(cb)}`);
  check(ed && !ed.log_id && !ed.trip_crew, "an older vouch with no shared climb is left needing one", `E's vouch for D: ${JSON.stringify(ed)}`);
  const n = await count(B, D);
  check(n === 0, "and it is not counted", `E's unbacked vouch for D counts ${n}`);
  const kept = (await db.query(`select log_id from vouches where id = $1`, [V])).rows[0];
  check(kept && kept.log_id === L3, "the pass leaves a vouch that already rests on a climb alone", `A's vouch for B now rests on ${JSON.stringify(kept)}`);
}

// ── 11. deleting an account takes its vouches and any mark with it, and is not stopped by either ─────────────────
{
  await as("authenticated", A, `delete from vouches where from_id = $1 and to_id = $2`, [A, B]);
  const marked = (await db.query(`select count(*)::int n from vouch_marks where from_id = '${A}' and to_id = '${B}'`)).rows[0].n;
  let delErr = null;
  try { await db.exec(`delete from auth.users where id = '${B}'`); await db.exec(`delete from auth.users where id = '${C}'`); } catch (e) { delErr = e.message; }
  const left = (await db.query(`select (select count(*) from vouch_marks where '${B}' in (from_id, to_id) or '${C}' in (from_id, to_id))::int m, (select count(*) from vouches where '${B}' in (from_id, to_id) or '${C}' in (from_id, to_id))::int v`)).rows[0];
  check(marked === 1 && !delErr && left.m === 0 && left.v === 0, "a withdrawn vouch leaves its mark, and deleting either account removes its vouches and marks without error", `mark written ${marked}, account delete ${delErr || "ok"}, left behind ${JSON.stringify(left)}`);
}

const FLOOR = 30;
if (ran < FLOOR) dead(`only ${ran} assertions ran, expected at least ${FLOOR}`);
console.log(failures ? `\n${failures} problem(s).` : `\nok — the vouch rules hold (${ran} assertions)`);
process.exit(failures ? 1 : 0);
