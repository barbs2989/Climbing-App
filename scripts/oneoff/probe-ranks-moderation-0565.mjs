// Probe for 0565 (hand-run, ~40s, needs @electric-sql/pglite): replays every migration into PGlite,
// then shows that Ranks leave out a log the team took down and every log of a banned or currently
// suspended climber, that an ended suspension counts again, and that area_top_contributors leaves a
// banned or suspended contributor off the card. Setup is check:migration-replay's own block, as check:profile-privacy reads it.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "supabase", "migrations");
const { PGlite } = await import("@electric-sql/pglite");
const { ltree } = await import("@electric-sql/pglite/contrib/ltree");
const { pg_trgm } = await import("@electric-sql/pglite/contrib/pg_trgm");
const { pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto");
const { uuid_ossp } = await import("@electric-sql/pglite/contrib/uuid_ossp");

const replaySrc = fs.readFileSync(path.join(ROOT, "scripts", "check-migration-replay.mjs"), "utf8");
const preStart = replaySrc.indexOf("await db.exec(`");
const pre = replaySrc.slice(preStart + 15, replaySrc.indexOf("`);", preStart));
const db = new PGlite({ extensions: { ltree, pg_trgm, pgcrypto, uuid_ossp } });
await db.exec(pre);
for (const f of fs.readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()) {
  try { await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit"); }
  catch (e) { await db.exec("rollback").catch(() => {}); console.error(`${f} did not replay: ${e.message}`); process.exit(1); }
}

let failures = 0;
const run = async (sql) => { try { await db.exec(sql); } catch (e) { console.error("fixture failed: " + e.message); process.exit(1); } };
const check = (cond, m) => { console.log((cond ? "  ok    " : "  FAIL  ") + m); if (!cond) failures++; };
const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b";
const S = "00000000-0000-4000-8000-00000000000c", E = "00000000-0000-4000-8000-00000000000e";
await run(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${A}', 'a@example.test', '{"name":"Active"}'), ('${B}', 'b@example.test', '{"name":"Banned"}'),
    ('${S}', 's@example.test', '{"name":"Suspended"}'), ('${E}', 'e@example.test', '{"name":"Ended"}');
  insert into areas (id, name, path, lat, lng) values ('probe_area', 'Probe Crag', 'probe_area', 48.5, -121.5);
  insert into routes (id, name, area_id, discipline, grade, lat, lng) values
    ('probe_r1', 'Probe One', 'probe_area', 'sport', '5.10a', 48.5, -121.5),
    ('probe_r2', 'Probe Two', 'probe_area', 'sport', '5.9', 48.5, -121.5);
  insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type) values
    ('${A}', 'probe_r1', 'sport', current_date - 3, 'Redpoint'), ('${A}', 'probe_r2', 'sport', current_date - 2, 'Redpoint'),
    ('${B}', 'probe_r1', 'sport', current_date - 3, 'Redpoint'), ('${S}', 'probe_r1', 'sport', current_date - 3, 'Redpoint'),
    ('${E}', 'probe_r1', 'sport', current_date - 3, 'Redpoint');
  set app.moderation_bypass = 'on';
  update climb_logs set moderation = 'removed' where user_id = '${A}' and route_id = 'probe_r2';
  reset app.moderation_bypass;
  insert into account_standing (user_id, status, until, reason) values
    ('${B}', 'banned', null, 'probe'), ('${S}', 'suspended', now() + interval '5 days', 'probe'),
    ('${E}', 'suspended', now() - interval '1 day', 'probe');
`);
const rows = (await db.query(`select user_id, route_id from rankable_logs(array['${A}','${B}','${S}','${E}']::uuid[])`)).rows;
const has = (u, r) => rows.some((x) => x.user_id === u && x.route_id === r);
check(has(A, "probe_r1"), "an active climber's visible log counts");
check(!has(A, "probe_r2"), "a log the team took down counts nowhere");
check(!rows.some((x) => x.user_id === B), "a banned climber's logs count nowhere");
check(!rows.some((x) => x.user_id === S), "a climber inside a suspension counts nowhere");
check(has(E, "probe_r1"), "a suspension that has ended counts again");

// area_top_contributors: a public TRIP REPORT earns contribution points (0338; since 0559 a bare log earns
// none, so each log gets a write-up). B's ban did not remove their content, so the ledger still holds B's
// points; the card must not show B.
await run(`
  set app.moderation_bypass = 'on';
  update climb_logs set trip_report_visibility = 'public', notes = 'Probe write-up.' where route_id = 'probe_r1';
  reset app.moderation_bypass;
`);
const ledger = (await db.query(`select distinct contributor from contribution_points()`)).rows.map((r) => r.contributor);
check(ledger.includes(B), "(setup) the ledger still holds the banned climber's point");
const board = (await db.query(`select contributor from area_top_contributors('probe_area', 10)`)).rows.map((r) => r.contributor);
check(board.includes(A), "an active contributor is on the area's card");
check(!board.includes(B), "a banned contributor is off the area's card");
check(!board.includes(S), "a suspended contributor is off the area's card");
check(board.includes(E), "a contributor whose suspension ended is back on the card");

console.log(failures ? `probe-ranks-moderation-0565: ${failures} FAILED` : "probe-ranks-moderation-0565: all ok");
process.exit(failures ? 1 : 0);
