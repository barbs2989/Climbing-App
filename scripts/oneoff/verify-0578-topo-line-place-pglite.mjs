// One-off: is a line on a topo photo held to a climb AT THE PLACE the photo was posted from (0578)?
//
// Replays every migration into PGlite with Supabase's default grants (no network, no production),
// then acts as two real client roles, A (posts the photo) and B (draws a neighbour's line on it):
//   1. A draws the photo's own route;
//   2. B draws ANOTHER route filed in the same area on A's photo (the shared wall topo);
//   3. B cannot draw a route filed in a different area on it;
//   4. B cannot move their line to a route filed in a different area by an update;
//   5. the route page's read finds A's photo from B's route, through B's line (useRouteTopos's 2nd read);
//   6. a photo posted on an AREA page (area_photo, no route) takes a line for a route filed in that area.
// Run it WITHOUT 0578 and 3-4 fail; WITHOUT 0583 (keeping 0578) and 12-13 fail.
//   node scripts/oneoff/verify-0578-topo-line-place-pglite.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "supabase", "migrations");
let failures = 0, passes = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (c) passes++; else failures++; };
const dead = (m) => { console.error(`verify-0578 FAILED: ${m}. Nothing below was checked.`); process.exit(1); };

let PGlite, ltree, pg_trgm, pgcrypto, uuid_ossp;
try {
  ({ PGlite } = await import("@electric-sql/pglite"));
  ({ ltree } = await import("@electric-sql/pglite/contrib/ltree"));
  ({ pg_trgm } = await import("@electric-sql/pglite/contrib/pg_trgm"));
  ({ pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto"));
  ({ uuid_ossp } = await import("@electric-sql/pglite/contrib/uuid_ossp"));
} catch { dead("@electric-sql/pglite is not installed (npm install)"); }

// The pre-migration stand-ins are check:migration-replay's own, read from it so the two cannot drift.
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
if (files.length < 200) dead(`only ${files.length} migrations found`);
for (const f of files) {
  try { await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit"); }
  catch (e) { await db.exec("rollback").catch(() => {}); dead(`${f} did not replay: ${e.message}`); }
}
console.log(`verify-0578: ${files.length} migrations replayed${files.some((f) => f.startsWith("0578_")) ? "" : " (0578 is NOT among them: expect 3-4 to fail)"}.`);

const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b";
try {
  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values ('${A}', 'a@example.test', '{"name":"Ada First"}'), ('${B}', 'b@example.test', '{"name":"Bo Second"}');
    insert into areas (id, name, path) values ('zz_wall', 'Probe Wall', 'zz_wall'), ('zz_far', 'Far Crag', 'zz_far');
    insert into routes (id, area_id, name, discipline) values ('zz_r1', 'zz_wall', 'Probe One', 'trad'), ('zz_r2', 'zz_wall', 'Probe Two', 'trad'), ('zz_r3', 'zz_far', 'Far Away', 'trad');
  `);
} catch (e) { dead("fixtures did not insert: " + e.message); }

// One statement as a client role; committed, so a later reader sees it.
async function as(uid, sql, params = []) {
  const role = uid ? "authenticated" : "anon";
  try {
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true), set_config('request.jwt.claims', $3, true)", [uid || "", role, JSON.stringify({ sub: uid || undefined, role })]);
    await db.exec(`set local role ${role}`);
    const r = await db.query(sql, params);
    await db.exec("commit");
    return { rows: r.rows };
  } catch (e) { await db.exec("rollback").catch(() => {}); return { error: e.message, rows: [] }; }
}
const pts = JSON.stringify([{ x: 10, y: 80 }, { x: 40, y: 20 }]);
const draw = (uid, topoId, routeId) => as(uid, "insert into topo_lines (topo_id, route_id, points) values ($1, $2, $3::jsonb) returning id", [topoId, routeId, pts]);

const topo = await as(A, "insert into topos (area_id, route_id, storage_path) values ('zz_wall', 'zz_r1', $1) returning id", [A + "/x-wall.jpg"]);
if (topo.error) dead("A could not post a topo photo: " + topo.error);
const T = topo.rows[0].id;

// 1
const own = await draw(A, T, "zz_r1");
ok(!own.error, "1: the photo's own route can be drawn on it" + (own.error ? " — " + own.error : ""));
// 2
const nb = await draw(B, T, "zz_r2");
ok(!nb.error, "2: another climber draws a NEIGHBOURING route (same area) on it" + (nb.error ? " — " + nb.error : ""));
// 3
const far = await draw(B, T, "zz_r3");
ok(!!far.error && /same place/.test(far.error), "3: a route filed in another area is refused" + (far.error ? " (" + far.error.slice(0, 70) + ")" : " — it was STORED"));
// 4
const mv = nb.rows[0] ? await as(B, "update topo_lines set route_id = 'zz_r3' where id = $1 returning id", [nb.rows[0].id]) : { error: "no line" };
ok(!!mv.error && /same place/.test(mv.error), "4: moving a line to a route in another area is refused" + (mv.error ? " (" + mv.error.slice(0, 70) + ")" : " — it MOVED"));
// 5
const read = await as(null, "select t.id from topos t where t.id in (select topo_id from topo_lines where route_id = 'zz_r2')");
ok(read.rows.length === 1 && read.rows[0].id === T, "5: a signed-out reader of Probe Two's page finds the photo through its line");
// 6
const ap = (await db.query("insert into topos (area_id, route_id, area_photo, storage_path, created_by) values ('zz_wall', null, true, $1, $2) returning id", [A + "/x-area.jpg", A])).rows[0].id;
const apLine = await draw(B, ap, "zz_r2");
ok(!apLine.error, "6: an area page's photo takes a line for a route filed in that area" + (apLine.error ? " — " + apLine.error : ""));
const apFar = await draw(B, ap, "zz_r3");
ok(!!apFar.error, "6: ...and refuses one filed elsewhere");
// 7 (code review of #4174): a HELD photo is invisible to another climber, and the check must not pass it unread
await db.exec(`begin; set local session_replication_role = replica; update topos set moderation = 'held' where id = '${T}'; commit;`); // fixture only: moderation is written by ClimbMatch Safety alone
const held = await draw(B, T, "zz_r3");
ok(!!held.error, "7: a line for a far route on another climber's HELD photo is refused too" + (held.error ? " (" + held.error.slice(0, 60) + ")" : " — it was STORED"));
await db.exec(`begin; set local session_replication_role = replica; update topos set moderation = 'visible' where id = '${T}'; commit;`);
// 8: the uploader cannot move the photo away from the climbs drawn on it
const mvT = await as(A, "update topos set area_id = 'zz_far' where id = $1 returning id", [T]);
ok(!!mvT.error && /cannot move/.test(mvT.error), "8: the uploader cannot move a photo with lines on it to another area" + (mvT.error ? "" : " — it MOVED"));
// 9: deleting the photo's own route (a fold) still works: route_id goes null, its lines go with it
const del = await db.query("delete from routes where id = 'zz_r1' returning id").then(() => null, (e) => e.message);
const after = (await db.query("select route_id from topos where id = $1", [T])).rows[0];
ok(!del && after && after.route_id === null, "9: deleting the photo's own route is not blocked (route_id -> null)" + (del ? " — " + del : ""));
// 10: a catalog fold (postgres, not a climber) still moves a photo with its area
const fold = await db.query("update topos set area_id = 'zz_far' where id = $1 returning id", [ap]).then(() => null, (e) => e.message);
ok(!fold, "10: a catalog fold run as postgres can move a photo with lines on it" + (fold ? " — " + fold : ""));
// 11: a line for a climb that does not exist says so
const ghost = await draw(B, T, "zz_no_such_route");
ok(!!ghost.error && /does not exist/.test(ghost.error), "11: a line for a missing climb is refused as missing, not as the wrong place" + (ghost.error ? " (" + ghost.error.slice(0, 50) + ")" : ""));
const nbId = nb.rows[0] && nb.rows[0].id;
// 12 (0583): a fold run as postgres re-points a line at the route it keeps, filed in another area: let through.
// Before 0583 only the PHOTO trigger skipped catalog jobs, and this rolled the fold back.
const refold = await db.query("update topo_lines set route_id = 'zz_r3' where id = $1 returning id", [nbId]).then(() => null, (e) => e.message);
ok(!refold, "12: a catalog fold run as postgres can re-point a line at a route in another area" + (refold ? " — " + refold : ""));
await db.exec(`begin; set local session_replication_role = replica; update topo_lines set route_id = 'zz_r2' where id = '${nbId}'; commit;`); // put it back
// 13 (0583): another climber's HELD line still holds the photo in place. Before 0583 the photo trigger read
// topo_lines as the uploader, 0492's policy hid B's held line, and the move went through.
await db.exec(`begin; set local session_replication_role = replica; update topo_lines set moderation = 'held' where id = '${nbId}'; commit;`); // fixture only
const mvHeld = await as(A, "update topos set area_id = 'zz_far' where id = $1 returning id", [T]);
ok(!!mvHeld.error && /cannot move/.test(mvHeld.error), "13: the uploader cannot move the photo out from under another climber's HELD line" + (mvHeld.error ? "" : " — it MOVED"));
await db.exec(`begin; set local session_replication_role = replica; update topo_lines set moderation = 'visible' where id = '${nbId}'; commit;`);
// 14: ...and a climber is still refused a line for a route filed elsewhere
const back = await draw(B, T, "zz_r3");
ok(!!back.error, "14: a climber is still refused a line for a route filed elsewhere" + (back.error ? "" : " — it was STORED"));

console.log(`\nverify-0578: ${passes} passed, ${failures} failed.`);
process.exit(failures ? 1 : 0);
