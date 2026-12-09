// One-off: do Send and Onsight points count ONLY partner-confirmed and GPS-recorded climbs (0568)?
//
// Replays every migration into PGlite with Supabase's default grants (as probe-top-contributors-0486
// does; no network, no production). Climber A logs four sends at one crag, each backed differently:
//   r1 5.10a Redpoint   confirmed by partner P (a friend with a confirmed email)  -> scores, x1
//   r2 5.9   Onsight    with a timed GPS recording of the climb                    -> scores, x1 (and an onsight)
//   r3 5.12a Redpoint   with only a photo taken that day                           -> 0 points
//   r4 5.13a Onsight    self-logged                                                -> 0 points, no onsight
// then reads leaderboard('overall') and rank_breakdown(A) as A, and checks:
//   1. Send points = the two backed climbs' grade scores, in full; the photo and self-logged climbs add nothing;
//   2. Onsight points = r2 only; r4 (self-logged onsight) scores none;
//   3. the effort boards still count all four climbs (Sends 1yr 4, Days 1yr 4);
//   4. rank_breakdown's lines add up to the row, and name each backing: confirmed, gps, photo, self;
//   5. stats carry one set ('all'), no 'backed' half, and the standing keys exist for days / points;
//   6. a climber with only self-logged climbs is not ranked on Send points but is on Days;
//   7. one route logged twice on one day, a photo log FIRST and then a GPS log: the GPS log is the one kept,
//      and it scores (review #4161: with photo and GPS one tier, the earlier photo log won the day and scored 0).
//   node scripts/oneoff/probe-ranks-0568.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "supabase", "migrations");
let failures = 0, passes = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (c) passes++; else failures++; };
const dead = (m) => { console.error(`probe-ranks-0568 FAILED: ${m}. Nothing below was checked.`); process.exit(1); };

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
for (const f of files) {
  try { await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit"); }
  catch (e) { await db.exec("rollback").catch(() => {}); dead(`${f} did not replay: ${e.message}`); }
}
console.log(`probe-ranks-0568: ${files.length} migrations replayed${files.some((f) => f.startsWith("0568_")) ? "" : " (0568 is NOT among them: expect failures)"}.`);

const A = "00000000-0000-4000-8000-00000000000a", P = "00000000-0000-4000-8000-00000000000b", S = "00000000-0000-4000-8000-00000000000c", G = "00000000-0000-4000-8000-00000000000d";
const LAT = 47.6, LNG = -121.5;
// A timed recording: 40 points over 40 minutes, walking ~1 km around the crag.
const t0 = new Date(); t0.setUTCDate(t0.getUTCDate() - 4); t0.setUTCHours(17, 0, 0, 0);
const track = { startedAt: t0.toISOString(), pts: Array.from({ length: 40 }, (_, i) => [LAT + i * 0.0002, LNG, 300, i * 60]) };
try {
  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${A}', 'a@example.test', '{"name":"Ada Climber"}'), ('${P}', 'p@example.test', '{"name":"Pat Partner"}'), ('${S}', 's@example.test', '{"name":"Sam Self"}'), ('${G}', 'g@example.test', '{"name":"Gil Gps"}');
    insert into areas (id, name, path, lat, lng) values ('zz_state', 'Probe State', 'zz_state', ${LAT}, ${LNG});
    insert into areas (id, name, path, parent_id, lat, lng) values ('zz_crag', 'Probe Crag', 'zz_state.zz_crag', 'zz_state', ${LAT}, ${LNG});
    insert into routes (id, area_id, name, discipline, grade, grade_system, grade_num, lat, lng) values
      ('zz_r1', 'zz_crag', 'Probe One', 'sport', '5.10a', 'yds', 10, ${LAT}, ${LNG}), ('zz_r2', 'zz_crag', 'Probe Two', 'sport', '5.9', 'yds', 9, ${LAT}, ${LNG}),
      ('zz_r3', 'zz_crag', 'Probe Three', 'sport', '5.12a', 'yds', 12, ${LAT}, ${LNG}), ('zz_r4', 'zz_crag', 'Probe Four', 'sport', '5.13a', 'yds', 13, ${LAT}, ${LNG});
    insert into verification_records (user_id, verification_type, status) values ('${P}', 'email', 'verified');
    insert into connections (requester, addressee, status) values ('${A}', '${P}', 'accepted');
  `);
  await db.query(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, partners) values ($1, 'zz_r1', 'sport', current_date - 2, 'Redpoint', 'public', array[$2]::uuid[])`, [A, P]);
  await db.query(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, gpx_track) values ($1, 'zz_r2', 'sport', current_date - 4, 'Onsight', 'public', $2::jsonb)`, [A, JSON.stringify(track)]);
  await db.query(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, photo_taken_on, photo_hash) values ($1, 'zz_r3', 'sport', current_date - 6, 'Redpoint', 'public', current_date - 6, 'a1b2c3d4e5f60718')`, [A]);
  await db.query(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility) values ($1, 'zz_r4', 'sport', current_date - 8, 'Onsight', 'public')`, [A]);
  await db.query(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility) values ($1, 'zz_r4', 'sport', current_date - 1, 'Redpoint', 'public')`, [S]);
  // G: the photo log is made first, the GPS log a minute later, same route, same day.
  await db.query(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, photo_taken_on, photo_hash, created_at) values ($1, 'zz_r1', 'sport', current_date - 4, 'Redpoint', 'public', current_date - 4, 'f0e1d2c3b4a59687', now() - interval '2 minutes')`, [G]);
  await db.query(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, gpx_track, created_at) values ($1, 'zz_r1', 'sport', current_date - 4, 'Redpoint', 'public', $2::jsonb, now() - interval '1 minute')`, [G, JSON.stringify(track)]);
  await db.query(`insert into climb_log_confirmations (log_id, partner_id, verdict) select id, $2, 'confirmed' from climb_logs where user_id = $1 and route_id = 'zz_r1'`, [A, P]);
} catch (e) { dead("fixtures did not insert: " + e.message); }

async function as(uid, sql, params = []) {
  try {
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', 'authenticated', true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: "authenticated" })]);
    await db.exec("set local role authenticated");
    const r = await db.query(sql, params);
    await db.exec("rollback");
    return r.rows;
  } catch (e) { await db.exec("rollback").catch(() => {}); dead(`${sql.slice(0, 60)}: ${e.message}`); }
}

// The grade each route scores at, from the database's own scale.
const g = Object.fromEntries((await db.query(`select id, rank_grade(grade_system, grade_num)::float8 as g from routes where id like 'zz_r%'`)).rows.map((r) => [r.id, +r.g]));
ok(Object.values(g).every((x) => x > 0), `routes carry a grade (${JSON.stringify(g)})`);
const send = (id) => 8 + g[id] * g[id] * 0.35, onsight = (id) => 10 + g[id] * g[id] * 0.3;

const rows = await as(A, "select user_id, is_me, stats from leaderboard('overall')");
const me = rows.find((r) => r.is_me);
if (!me) dead("leaderboard() returned no row for the caller");
const st = me.stats.all || {};
const wantPts = Math.round(send("zz_r1") + send("zz_r2"));
ok(st.points && st.points.all === wantPts, `1: Send points = r1 (partner) + r2 (GPS) = ${wantPts}; got ${st.points && st.points.all}`);
ok(st.points && st.points.sport === wantPts, `1: ...and the same on the Sport board (${st.points && st.points.sport})`);
const wantOs = Math.round(onsight("zz_r2"));
ok(st.onsightPts && st.onsightPts.sport === wantOs, `2: Onsight points = r2 only = ${wantOs}; got ${st.onsightPts && st.onsightPts.sport} (the self-logged r4 onsight scores none)`);
ok(st.onsights && st.onsights.sport && st.onsights.sport.life === 1, `2: one onsight counted, not two (${JSON.stringify(st.onsights && st.onsights.sport)})`);
ok(st.sends && st.sends.sport && st.sends.sport.yr === 4, `3: Sends 1yr counts all four climbs (${JSON.stringify(st.sends && st.sends.sport)})`);
ok(st.daysYr === 4, `3: Days 1yr counts all four days (${st.daysYr})`);
ok(!me.stats.backed && !("backed" in st), "5: stats carry one set, with no 'backed' half and no backed count");
const sd = me.stats.standing || {};
ok(Array.isArray(sd["all|all|days"]) && sd["all|all|days"][0] === 1, `5: standing on Days is keyed all|all|days (${JSON.stringify(sd["all|all|days"])})`);
ok(Array.isArray(sd["all|all|points"]) && sd["all|all|points"][1] === 2, `6: Send points ranks A and G (both backed), not the self-logged S (${JSON.stringify(sd["all|all|points"])})`);
ok(Array.isArray(sd["all|all|days"]) && sd["all|all|days"][1] === 3, `6: all three climbers are ranked on Days (${JSON.stringify(sd["all|all|days"])})`);
ok(!Object.keys(sd).some((k) => /\|(active|sendsLife)$/.test(k)), "5: Logged and Total sends are no longer ranked");

const br = await as(A, "select route_id, tier, sent, send_pts::float8 as sp, onsight_pts::float8 as op from rank_breakdown($1) where not hidden", [A]);
const tierOf = Object.fromEntries(br.map((r) => [r.route_id, r.tier]));
ok(tierOf.zz_r1 === "confirmed" && tierOf.zz_r2 === "gps" && tierOf.zz_r3 === "photo" && tierOf.zz_r4 === "self", `4: each climb names its backing (${JSON.stringify(tierOf)})`);
const sumSend = Math.round(br.reduce((s, r) => s + r.sp, 0)), sumOs = Math.round(br.reduce((s, r) => s + r.op, 0));
ok(sumSend === st.points.all, `4: the breakdown's Send lines add up to the row (${sumSend} = ${st.points.all})`);
ok(sumOs === st.onsightPts.sport, `4: the breakdown's Onsight lines add up to the row (${sumOs} = ${st.onsightPts.sport})`);
ok(br.filter((r) => r.sp > 0).length === 2, "4: only two climbs carry Send points in the breakdown");

const gb = await as(G, "select route_id, tier, send_pts::float8 as sp from rank_breakdown($1) where not hidden", [G]); // 0601: not the summary row
ok(gb.length === 1 && gb[0].tier === "gps" && gb[0].sp > 0, `7: photo log first, GPS log second: the GPS log is kept and scores (${JSON.stringify(gb)})`);
const gRow = (await as(G, "select stats from leaderboard('overall') where is_me")).at(0);
ok(gRow && gRow.stats.all.points.all === Math.round(send("zz_r1")), `7: ...and leaderboard() gives G ${Math.round(send("zz_r1"))} Send points (${gRow && gRow.stats.all.points.all})`);

// 8. 0565's people clause, handed to this redesign: a banned climber is on no board (Vouched included), and their
//    breakdown is closed to others (their logs already count nowhere through rankable_logs).
await db.exec(`insert into vouches (from_id, to_id) values ('${A}', '${S}');
  insert into account_standing (user_id, status, until, reason) values ('${S}', 'banned', null, 'probe');`);
const after = await as(A, "select user_id from leaderboard('overall')");
ok(!after.some((r) => r.user_id === S), `8: a banned climber (with a vouch) is on no board (${after.length} rows back)`);
let closed = false;
try {
  await db.exec("begin");
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', 'authenticated', true), set_config('request.jwt.claims', $2, true)", [A, JSON.stringify({ sub: A, role: "authenticated" })]);
  await db.exec("set local role authenticated");
  await db.query("select 1 from rank_breakdown($1)", [S]);
} catch (e) { closed = /not on the rankings/.test(e.message); }
await db.exec("rollback").catch(() => {});
ok(closed, "8: a banned climber's breakdown cannot be read by others");

// 9. 0599: a climber who keeps SOME logs private, read by a viewer who is not their friend. rank_breakdown() returns
//    only the logs the viewer may read; the sheet's private line is the board's number minus the visible lines. M logs:
//    r1 public AND private (a mixed route); r2 public and an ICE climb private on one day (a mixed-discipline day);
//    r4 public 400 days ago and private 10 days ago (an old open send, a recent private one); and a summit public 500
//    days ago and private 20 days ago. All GPS-backed. 0597's sheet added up to LESS than the board on Sends 1yr, Peaks
//    1yr and the Ice Days board for exactly these; here every board's private line is what the private logs really add.
{
  const M = "00000000-0000-4000-8000-00000000000e";
  await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${M}', 'm@example.test', '{"name":"Mia Mixed"}');
    insert into areas (id, name, path, parent_id, lat, lng, area_type) values ('zz_peak', 'Probe Peak', 'zz_state.zz_peak', 'zz_state', ${LAT}, ${LNG}, 'peak');
    insert into routes (id, area_id, name, discipline, grade, grade_system, grade_num, lat, lng) values
      ('zz_ice', 'zz_crag', 'Probe Ice', 'ice', 'WI3', 'wi', 3, ${LAT}, ${LNG}),
      ('zz_sum', 'zz_peak', 'Probe Summit', 'mountaineering', 'Class 2', 'class', 2, ${LAT}, ${LNG});`);
  const lg = (route, disc, days, vis, tick = "Redpoint") => db.query(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, gpx_track) values ($1, $2, $3, current_date - ${days}, $4, $5, $6::jsonb)`,
    [M, route, disc, tick, vis, JSON.stringify({ ...track, startedAt: new Date(Date.now() - days * 86400000).toISOString().slice(0, 10) + "T17:00:00Z" })]);
  await lg("zz_r1", "sport", 9, "public"); await lg("zz_r1", "sport", 7, "private");
  await lg("zz_r2", "sport", 5, "public"); await lg("zz_ice", "ice", 5, "private");
  await lg("zz_r4", "sport", 400, "public"); await lg("zz_r4", "sport", 10, "private");
  await lg("zz_sum", "mountaineering", 500, "public", "Summit"); await lg("zz_sum", "mountaineering", 20, "private", "Summit");
  const st = (await as(M, "select stats from leaderboard('overall') where is_me")).at(0).stats.all;
  const all = await as(A, "select hidden, disc, route_key, day_key, peak_key, sent, recent, classic, climb_ft::float8 as ft, send_pts::float8 as sp, onsight_pts::float8 as op, summary from rank_breakdown($1)", [M]);
  const bd = all.filter((x) => !x.hidden), sums = all.filter((x) => x.hidden);
  ok(bd.length === 4 && sums.length === 1 && sums[0].summary && sums.every((x) => x.route_key == null && x.disc == null), `9: the viewer is sent M's 4 public logs and ONE summary row, no private log (${bd.length} lines, ${sums.length} summary)`);
  const S = sums[0].summary;
  // 0601: the summary's TOTAL is the board's own number, for every board the sheet opens on
  const by = (k) => (k === "all" ? st : (st.by[k] || {}));
  const boardNum = {
    points: (k) => Number((st.points || {})[k] || 0), sendsYr: (k) => Number(((st.sends || {})[k] || {}).yr || 0),
    days: (k) => Number(by(k).daysYr || 0), peaksYr: (k) => Number((by(k).peaks || {}).yr || 0), peaksLife: (k) => Number((by(k).peaks || {}).life || 0),
    vert: (k) => Number(by(k).vertYr || 0), classics_b: (k) => Number(by(k).classics || 0),
  };
  const checks = [["points", "all"], ["points", "sport"], ["points", "ice"], ["sendsYr", "sport"], ["days", "all"], ["days", "ice"], ["peaksYr", "all"], ["peaksLife", "all"], ["vert", "all"], ["classics_b", "all"]];
  const wrong = checks.filter(([bo, k]) => Number(S[k][bo].total) !== boardNum[bo](k)).map(([bo, k]) => `${bo}/${k}: ${S[k][bo].total} vs board ${boardNum[bo](k)}`);
  ok(wrong.length === 0, `9: the summary's total is the board's own number on ${checks.length - wrong.length} of ${checks.length} board/type pairs${wrong.length ? " -- " + wrong.join("; ") : ""}`);
  // ...its VIS is what the sent lines add, and total - vis is what the private logs really add
  const best = new Map(); bd.filter((x) => x.sent && x.sp > 0).forEach((x) => { if (!best.has(x.route_key) || x.sp > best.get(x.route_key)) best.set(x.route_key, x.sp); });
  const visPts = [...best.values()].reduce((q, v) => q + v, 0);
  ok(Math.abs(Number(S.all.points.vis) - visPts) < 1e-6, `9: the summary's points vis equals the sent lines (${Number(S.all.points.vis).toFixed(2)} = ${visPts.toFixed(2)})`);
  const iceG = Number((await db.query("select rank_grade('wi', 3)::float8 as g")).rows[0].g), icePts = 8 + iceG * iceG * 0.35;
  ok(S.all.points.priv === true && Math.abs(Number(S.all.points.total) - Number(S.all.points.vis) - icePts) <= 0.5, `9: Send points' private line is total - vis = ${(S.all.points.total - S.all.points.vis).toFixed(2)}, the private ice climb's ${icePts.toFixed(2)} within the board's rounding`);
  ok(S.sport.sendsYr.priv && S.sport.sendsYr.total - S.sport.sendsYr.vis === 1, `9: Sends 1yr: private adds 1 (recent private send of r4, open send 400 days old): ${S.sport.sendsYr.total} - ${S.sport.sendsYr.vis}`);
  ok(S.all.peaksYr.priv && S.all.peaksYr.total - S.all.peaksYr.vis === 1, `9: Peaks 1yr: private adds 1 (recent private summit, open one 500 days old): ${S.all.peaksYr.total} - ${S.all.peaksYr.vis}`);
  ok(S.ice.days.priv && S.ice.days.total === 1 && S.ice.days.vis === 0, `9: Ice Days: private adds 1 (a private ice climb on an open sport day): ${S.ice.days.total} - ${S.ice.days.vis}`);
  ok(S.all.days.total - S.all.days.vis === 3, `9: Days: private adds the 3 dates only private logs hold: ${S.all.days.total} - ${S.all.days.vis}`);
  ok(S.all.peaksLife.priv === false && S.sport.points.priv === false, "9: priv is false where private logs add nothing (lifetime Peaks: the summit is already open; Sport points: private sport logs add nothing over the open ones)");
}

console.log(`\nprobe-ranks-0568: ${passes} ok, ${failures} failed.`);
process.exit(failures ? 1 : 0);
