// check:crew-trip-day — does the database store the day the crew card says is "Locked in" (0560)?
//
// The card works out the crew's day from the acks on every render (agreedDate in ClimbMatchCore.jsx). Everything
// after the trip — trip reports, crew_recap, departures, the day lock, the "Who showed up?" alert — reads the STORED
// crews.agreed_date. Until 0560 that was written only by the organizer's "Pick this day" / "Lock this day anyway",
// so a crew that simply all ticked one day read "Locked in" on screen and had no day in the database: its trip
// reports raised 'this crew has no agreed day' and the reliability term of match % never began.
//
// This replays every migration into PGlite (as check:migration-replay does), then drives real crews through the
// writes the app makes — ticks, un-ticks, several agreed days with members' orders (0483), Pick this day, Lock
// anyway and its undo, a member leaving, a day that has already come — and after EVERY step compares the stored
// crews.agreed_date with the card's own agreedDate(), extracted from ClimbMatchCore.jsx (not reimplemented). Then a
// seeded random walk does the same for 300 steps. Finally a trip whose day settled by ticks alone takes a report.
//
// Hand-run (~40s), like check:migration-replay: it needs @electric-sql/pglite.
//   npm run check:crew-trip-day
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "supabase", "migrations");
let failures = 0;
const ok = (m) => console.log("  ok    " + m);
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const dead = (m) => { console.error(`check:crew-trip-day FAILED — ${m}. Nothing below was checked.`); process.exit(1); };

let PGlite, ltree, pg_trgm, pgcrypto, uuid_ossp;
try {
  ({ PGlite } = await import("@electric-sql/pglite"));
  ({ ltree } = await import("@electric-sql/pglite/contrib/ltree"));
  ({ pg_trgm } = await import("@electric-sql/pglite/contrib/pg_trgm"));
  ({ pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto"));
  ({ uuid_ossp } = await import("@electric-sql/pglite/contrib/uuid_ossp"));
} catch { dead("@electric-sql/pglite is not installed (npm install)"); }

// ── the card's rule, from the source ──────────────────────────────────────────────────────────────────────────────────
const CORE = fs.readFileSync(path.join(ROOT, "ClimbMatchCore.jsx"), "utf8");
function extractFn(marker) {
  const i = CORE.indexOf(marker);
  if (i < 0) dead(`could not find ${marker} in ClimbMatchCore.jsx`);
  let depth = 0;
  for (let k = CORE.indexOf("{", i); k < CORE.length; k++) {
    if (CORE[k] === "{") depth++;
    else if (CORE[k] === "}" && --depth === 0) return CORE.slice(i, k + 1);
  }
  dead(`unbalanced braces after ${marker}`);
}
const agreedDate = new Function(`${extractFn("function dayRankPos(c)")}\n${extractFn("function rankAgreedDays(")}\n${extractFn("function agreedDate(c)")}\nreturn agreedDate;`)();

// ── replay ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const replaySrc = fs.readFileSync(path.join(ROOT, "scripts", "check-migration-replay.mjs"), "utf8");
const preStart = replaySrc.indexOf("await db.exec(`");
if (preStart < 0) dead("could not find check:migration-replay's setup block");
const pre = replaySrc.slice(preStart + 15, replaySrc.indexOf("`);", preStart));
const db = new PGlite({ extensions: { ltree, pg_trgm, pgcrypto, uuid_ossp } });
await db.exec(pre);
const files = fs.readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();
if (files.length < 200) dead(`only ${files.length} migrations found`);
for (const f of files) {
  try { await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit"); }
  catch (e) { await db.exec("rollback").catch(() => {}); dead(`${f} did not replay: ${e.message}`); }
}
console.log(`check:crew-trip-day: ${files.length} migrations replayed.`);
if (!(await db.query(`select 1 from pg_trigger where tgname in ('crews_a_settle_day','crew_day_acks_settle_day','crew_members_settle_day')`)).rows.length)
  dead("0560's triggers are not installed");

// ── fixtures ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const U = ["a", "b", "c", "d"].map((x) => `00000000-0000-4000-8000-00000000000${x}`);
const [A, B, C, D] = U;
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ${U.map((u, i) => `('${u}', 'u${i}@example.test', '{"name":"U${i}"}')`).join(", ")};`);
const ymd = (n) => { const t = new Date(Date.now() + n * 86400000); return t.toISOString().slice(0, 10); };
const F1 = ymd(30), F2 = ymd(31), F3 = ymd(32);
const q = (sql, p = []) => db.query(sql, p);
async function newCrew(dates) {
  const r = await q(`insert into crews (route_id, created_by, dates, cap) values ('wa_test', $1, $2::jsonb, 0) returning id`, [A, JSON.stringify(dates)]);
  return r.rows[0].id;
}
const join = (cid, u, status = "confirmed") => q(`insert into crew_members (crew_id, user_id, status, invited_by) values ($1, $2, $3, $4)`, [cid, u, status, A]);
const ack = (cid, u, d) => q(`insert into crew_day_acks (crew_id, user_id, date) values ($1, $2, $3::date)`, [cid, u, d]);
const unack = (cid, u, d) => q(`delete from crew_day_acks where crew_id = $1 and user_id = $2 and date = $3::date`, [cid, u, d]);
const rank = (cid, u, d, r) => q(`update crew_day_acks set rank = $4 where crew_id = $1 and user_id = $2 and date = $3::date`, [cid, u, d, r]);

// The crew as the card sees it, signed in as A (the hydration's mid(): my id is 0).
async function cardOf(cid) {
  const c = (await q(`select dates, agreed_date, date_forced, date_auto from crews where id = $1`, [cid])).rows[0];
  const mem = (await q(`select user_id, status from crew_members where crew_id = $1`, [cid])).rows;
  const acks = (await q(`select user_id, to_char(date, 'YYYY-MM-DD') d, rank from crew_day_acks where crew_id = $1`, [cid])).rows;
  const mid = (u) => (u === A ? 0 : u);
  const dayAcks = {}, dayRanks = {};
  for (const a of acks) { (dayAcks[a.d] = dayAcks[a.d] || []).push(mid(a.user_id)); if (a.rank > 0) (dayRanks[a.d] = dayRanks[a.d] || {})[mid(a.user_id)] = a.rank; }
  const crew = { dates: c.dates || [], date: c.agreed_date || null, dateForced: !!c.date_forced, dateAuto: !!c.date_auto, dayAcks, dayRanks,
    members: mem.map((m) => ({ climberId: mid(m.user_id), status: m.status })) };
  return { stored: c.agreed_date || null, forced: !!c.date_forced, card: agreedDate(crew) || null };
}
async function expect(cid, label, want) {
  const s = await cardOf(cid);
  const cardDay = s.forced ? s.stored : s.card;
  if (s.stored !== cardDay) return fail(`${label}: the database stores ${s.stored}, the card shows ${cardDay}`);
  if (want !== undefined && s.stored !== want) return fail(`${label}: expected ${want}, stored ${s.stored}`);
  ok(`${label}: ${s.stored ?? "no day"}, and the card agrees`);
}

// ── 1. one day, everyone ticks it ──────────────────────────────────────────────────────────────────────────────────────
{
  const cid = await newCrew([F1]);
  await join(cid, B); await join(cid, C);
  await ack(cid, A, F1); await ack(cid, B, F1);
  await expect(cid, "two of three ticked", null);
  await ack(cid, C, F1);
  await expect(cid, "all three ticked the one day", F1);
  await unack(cid, C, F1);
  await expect(cid, "one un-ticks before the day", null);
  await join(cid, D, "invited");
  await ack(cid, C, F1);
  await expect(cid, "an INVITED climber does not hold the day up", F1);
  await q(`update crew_members set status = 'confirmed' where crew_id = $1 and user_id = $2`, [cid, D]);
  await expect(cid, "...and once confirmed without a tick, does", null);
  await q(`delete from crew_members where crew_id = $1 and user_id = $2`, [cid, D]);
  await expect(cid, "they leave: the rest agree again", F1);
  await q(`update crews set agreed_date = $2, date_auto = false where id = $1`, [cid, F2]);
  const hand = (await cardOf(cid)).stored;
  if (hand !== F2) fail(`a day written by hand was overwritten with ${hand}`); else ok("a day written by hand (SQL editor) stands as written");
  await unack(cid, C, F1); await ack(cid, C, F1);
  await expect(cid, "...until the ticks change: then the crew's agreed day again", F1);
}
// ── 2. several agreed days: the crew's order, Pick this day, Lock anyway ─────────────────────────────────────────────────
{
  const cid = await newCrew([F1, F2, F3]);
  await join(cid, B);
  for (const d of [F1, F2, F3]) { await ack(cid, A, d); await ack(cid, B, d); }
  await expect(cid, "three agreed days, ordered by when they were ticked");
  await rank(cid, A, F3, 1); await rank(cid, A, F1, 3); await rank(cid, B, F3, 1); await rank(cid, B, F1, 2);
  await expect(cid, "both put the third day first: the settled day follows", F3);
  const pick = (d) => q(`update crews set agreed_date = $2, date_auto = false where id = $1`, [cid, d]);   // Pick this day / its undo (crewSetDate)
  await pick(F2);
  await expect(cid, "the organizer picks the second", F2);
  await rank(cid, A, F1, 1);
  await expect(cid, "a re-order does not move a PICKED day", F2);
  await pick(null);
  await expect(cid, "...un-picked, the crew's order decides again");
  const top = (await cardOf(cid)).stored;
  await pick(top);
  const pk = (await q(`select date_auto from crews where id = $1`, [cid])).rows[0].date_auto;
  if (pk !== false) fail("picking the day the database had settled did not make it the organizer's pick"); else ok("picking the settled day itself makes it the organizer's pick");
  await pick(null);
  await q(`update crews set agreed_date = $2, date_forced = true where id = $1`, [cid, ymd(40)]);
  await expect(cid, "locked anyway on a day nobody ticked", ymd(40));
  await unack(cid, B, F3);
  await expect(cid, "a tick changing under a locked day leaves it", ymd(40));
  await q(`update crews set agreed_date = null, date_forced = false where id = $1`, [cid]);
  await expect(cid, "the lock is removed: the agreed days decide");
  await q(`select set_config('request.jwt.claim.sub', $1, false)`, [A]);
  await q(`select crew_unpropose_day($1, $2::date)`, [cid, (await cardOf(cid)).stored]);
  await q(`select set_config('request.jwt.claim.sub', '', false)`);
  await expect(cid, "the settled day is taken off the list");
}
// ── 3. a day that has come: it settles, takes a report, and an un-tick does not move it ──────────────────────────────────
{
  const P = ymd(-2);
  const cid = await newCrew([P]);
  await join(cid, B);
  // on the crew before the day (crew_trip_was_on reads confirmed_at, 0527)
  await q(`update crew_members set confirmed_at = now() - interval '10 days' where crew_id = $1`, [cid]);
  await ack(cid, A, P); await ack(cid, B, P);
  await expect(cid, "a crew that all ticked a day two days ago", P);
  const td = (await q(`select crew_trip_day($1)::text d`, [cid])).rows[0].d;
  if (td !== P) fail(`crew_trip_day() is ${td}, not ${P}`); else ok("crew_trip_day() returns it");
  try {
    await q(`select set_config('request.jwt.claim.sub', $1, false)`, [A]);
    await q(`select submit_trip_report($1, $2, 'on_time')`, [cid, B]);
    const n = (await q(`select count(*)::int n from crew_trip_reports where trip_crew = $1`, [cid])).rows[0].n;
    if (n !== 1) fail(`submit_trip_report ran but ${n} reports are stored`); else ok("submit_trip_report accepts a report for it");
    const rc = (await q(`select count(*)::int n from crew_recap($1) where about_id = $2`, [cid, B])).rows[0].n;
    if (rc !== 1) fail(`crew_recap lists ${rc} rows for the crewmate`); else ok("crew_recap lists the crewmate");
  } catch (e) { fail(`a report on a ticked-only day was refused: ${e.message}`); }
  await unack(cid, B, P);
  await q(`select set_config('request.jwt.claim.sub', '', false)`);
  const s = await cardOf(cid);
  if (s.stored !== P) fail(`an un-tick after the day moved the trip to ${s.stored}`); else ok("an un-tick after the day leaves the trip's day where it was");
}
// ── 4. a seeded random walk: after every write, the stored day is the card's day ──────────────────────────────────────────
{
  let seed = 560;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const days = [F1, F2, F3, ymd(33)];
  const cid = await newCrew(days.slice(0, 3));
  let bad = 0, steps = 0;
  for (let i = 0; i < 300; i++) {
    const u = U[rnd(4)], d = days[rnd(4)], op = rnd(7);
    try {
      if (op <= 2) await ack(cid, u, d).catch(() => unack(cid, u, d));
      else if (op === 3) await rank(cid, u, d, 1 + rnd(5));
      else if (op === 4 && u !== A) await join(cid, u, ["confirmed", "invited"][rnd(2)]).catch(() => q(`delete from crew_members where crew_id = $1 and user_id = $2`, [cid, u]));
      else if (op === 5) { const okDay = (await q(`select crew_day_agreed($1, $2) a`, [cid, d])).rows[0].a; await q(`update crews set agreed_date = $2, date_auto = false where id = $1`, [cid, rnd(2) && okDay ? d : null]); }   // the app offers Pick this day only on a day everyone can make
      else if (op === 6) await q(`update crews set dates = $2::jsonb where id = $1`, [cid, JSON.stringify(days.filter(() => rnd(3) > 0))]);
    } catch { continue; }
    steps++;
    const s = await cardOf(cid);
    if (s.stored !== s.card) { if (bad++ < 5) fail(`random step ${i}: the database stores ${s.stored}, the card shows ${s.card}`); }
  }
  if (!bad) ok(`random walk: ${steps} writes, the stored day matched the card after every one`);
  else fail(`random walk: ${bad} of ${steps} writes left the two apart`);
}

if (failures) { console.error(`\ncheck:crew-trip-day FAILED — ${failures} problem(s).`); process.exit(1); }
console.log("\ncheck:crew-trip-day passed.");
