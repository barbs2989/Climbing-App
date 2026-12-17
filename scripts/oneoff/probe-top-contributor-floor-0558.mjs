// One-off: does the ★ Top Contributor badge need 10 points (0558)?
//
// Replays every migration into PGlite (no network, no production), as probe-top-contributors-0486
// does, builds a state > crag where three climbers logged public climbs (A 6 pts, B 4, C 2; each a public trip report, 2 pts per route), then:
//   0. a public log with no write-up earns nothing (0559), so every fixture below is a trip report;
//   1. nobody is near 10 points: NOBODY holds the badge (before 0558, A did, on 3 points against 2);
//   2. A files ten more reports (26 pts): A holds it for the crag and the state, B and C do not;
//   3. B draws level at 26: both hold it (0495's ties still share first);
//   4. a crag where ONE climber has 24 points: no badge there (still needs a second contributor).
// The card's pill applies the same floor (TOP_CONTRIBUTOR_MIN_POINTS in src/components/TopContributors.tsx).
//   node scripts/oneoff/probe-top-contributor-floor-0558.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "supabase", "migrations");
let failures = 0, passes = 0;
const ok = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (c) passes++; else failures++; };
const dead = (m) => { console.error(`probe-top-contributor-floor-0558 FAILED: ${m}. Nothing below was checked.`); process.exit(1); };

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
console.log(`probe-top-contributor-floor-0558: ${files.length} migrations replayed${files.some((f) => f.startsWith("0558_")) ? "" : " (0558 is NOT among them: expect step 1 to fail)"}.`);

const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b", C = "00000000-0000-4000-8000-00000000000c";
const NAME = { [A]: "A", [B]: "B", [C]: "C" };
try {
  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${A}', 'a@example.test', '{"name":"Ada First"}'),
      ('${B}', 'b@example.test', '{"name":"Bo Second"}'),
      ('${C}', 'c@example.test', '{"name":"Cy Third"}');
    insert into areas (id, name, path) values ('zz_state', 'Probe State', 'zz_state');
    insert into areas (id, name, path, parent_id) values ('zz_crag', 'Probe Crag', 'zz_state.zz_crag', 'zz_state');
    insert into routes (id, area_id, name, discipline) values
      ('zz_r1', 'zz_crag', 'Probe One', 'sport'), ('zz_r2', 'zz_crag', 'Probe Two', 'sport'), ('zz_r3', 'zz_crag', 'Probe Three', 'sport');
    insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, notes) values
      ('${A}', 'zz_r1', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_r2', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_r3', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'),
      ('${B}', 'zz_r1', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_r2', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'),
      ('${C}', 'zz_r1', 'sport', current_date - 1, 'Redpoint', 'public', 'probe report');
  `);
} catch (e) { dead("fixtures did not insert: " + e.message); }

async function as(role, uid, sql, params = []) {
  try {
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true), set_config('request.jwt.claims', $3, true)", [uid || "", role, JSON.stringify(uid ? { sub: uid, role } : { role })]);
    await db.exec(`set local role ${role}`);
    const r = await db.query(sql, params);
    await db.exec("rollback");
    return { rows: r.rows };
  } catch (e) { await db.exec("rollback").catch(() => {}); return { error: e.message }; }
}
const READERS = [["signed out", "anon", null], ["A", "authenticated", A], ["B", "authenticated", B], ["C", "authenticated", C]];
const board = async (role, uid, aid) => { const r = await as(role, uid, "select contributor, n from area_top_contributors($1, 5)", [aid]); return r.error ? "ERROR " + r.error : r.rows.map((x) => (NAME[x.contributor] || x.contributor) + "=" + x.n).join(" "); };
const badge = async (role, uid, who) => { const r = await as(role, uid, "select area_id from user_top_contributor_areas($1) order by 1", [who]); return r.error ? "ERROR " + r.error : r.rows.map((x) => x.area_id).join(","); };
const ranks = async (uid, aid) => { const r = await as("authenticated", uid, "select user_id, contribs from leaderboard('area', $1) where contribs > 0 order by contribs desc, user_id", [aid]); return r.error ? "ERROR " + r.error : r.rows.map((x) => NAME[x.user_id] + "=" + x.contribs).join(" "); };
const expectBoards = async (step, want) => {
  for (const [who, role, uid] of READERS) for (const aid of ["zz_crag", "zz_state"]) {
    const got = await board(role, uid, aid);
    ok(got === want[who], `${step}: ${who} reads ${aid} as "${got}"${got === want[who] ? "" : ` (wanted "${want[who]}")`}`);
  }
};


await db.exec(`insert into routes (id, area_id, name, discipline) values ('zz_x1', 'zz_crag', 'Probe zz_x1', 'sport'), ('zz_x2', 'zz_crag', 'Probe zz_x2', 'sport'), ('zz_x3', 'zz_crag', 'Probe zz_x3', 'sport'), ('zz_x4', 'zz_crag', 'Probe zz_x4', 'sport'), ('zz_x5', 'zz_crag', 'Probe zz_x5', 'sport'), ('zz_x6', 'zz_crag', 'Probe zz_x6', 'sport'), ('zz_x7', 'zz_crag', 'Probe zz_x7', 'sport'), ('zz_x8', 'zz_crag', 'Probe zz_x8', 'sport'), ('zz_x9', 'zz_crag', 'Probe zz_x9', 'sport'), ('zz_x10', 'zz_crag', 'Probe zz_x10', 'sport');
  insert into areas (id, name, path, parent_id) values ('zz_solo', 'Probe Solo Crag', 'zz_state.zz_solo', 'zz_state');`);

// ── 0. a plain logged climb (no write-up) scores nothing (0559) ─────────────────────────────────────
await db.exec(`insert into areas (id, name, path, parent_id) values ('zz_plain', 'Probe Plain Crag', 'zz_state.zz_plain', 'zz_state');
  insert into routes (id, area_id, name, discipline) values ('zz_p1', 'zz_plain', 'Plain One', 'sport');
  insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility) values ('${C}', 'zz_p1', 'sport', current_date - 1, 'Redpoint', 'public')`);
ok((await board("anon", null, "zz_plain")) === "", "0: a public log with no write-up, tags or beta earns no points (before 0559 it earned 1)");

// ── 1. nobody near 10 points ─────────────────────────────────────────────────────────────────────────
ok((await board("anon", null, "zz_crag")) === "A=6 B=4 C=2", "1: the board is A=6 B=4 C=2");
ok((await badge("anon", null, A)) === "", "1: A, first on 6 points, holds NO badge (before 0558 it held the crag and the state)");
ok((await badge("anon", null, B)) === "" && (await badge("anon", null, C)) === "", "1: nor do B or C");

// ── 2. A reaches 13 points ───────────────────────────────────────────────────────────────────────────
await db.exec(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, notes) values ('${A}', 'zz_x1', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_x2', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_x3', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_x4', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_x5', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_x6', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_x7', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_x8', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_x9', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report'), ('${A}', 'zz_x10', 'sport', current_date - 3, 'Redpoint', 'public', 'probe report')`);
ok((await board("anon", null, "zz_crag")) === "A=26 B=4 C=2", "2: A has 26 points");
for (const [who, role, uid] of READERS) { const g = await badge(role, uid, A); ok(g === "zz_crag,zz_state", `2: ${who} sees A hold the badge for the crag and the state ("${g}")`); }
ok((await badge("anon", null, B)) === "", "2: B, second, holds none");

// ── 3. B draws level ─────────────────────────────────────────────────────────────────────────────────
await db.exec(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, notes) values ('${B}', 'zz_r3', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_x1', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_x2', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_x3', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_x4', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_x5', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_x6', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_x7', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_x8', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_x9', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report'), ('${B}', 'zz_x10', 'sport', current_date - 2, 'Redpoint', 'public', 'probe report')`);
ok((await board("anon", null, "zz_crag")) === "A=26 B=26 C=2", "3: A and B level on 26");
ok((await badge("anon", null, A)) === "zz_crag,zz_state" && (await badge("anon", null, B)) === "zz_crag,zz_state", "3: both hold the badge (0495 ties)");
ok((await badge("anon", null, C)) === "", "3: C holds none");

// ── 4. a lone contributor with 12 points ─────────────────────────────────────────────────────────────
const S = [...Array(12)].map((_, i) => "zz_s" + (i + 1));
await db.exec(`insert into routes (id, area_id, name, discipline) values ${S.map((i) => `('${i}', 'zz_solo', 'Solo ${i}', 'sport')`).join(", ")};
  insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, notes) values ${S.map((i) => `('${C}', '${i}', 'sport', current_date - 1, 'Redpoint', 'public', 'probe report')`).join(", ")}`);
ok((await board("anon", null, "zz_solo")) === "C=24", "4: C alone on the solo crag with 24 points");
{ const g = await badge("anon", null, C); ok(!g.split(",").includes("zz_solo"), `4: C holds no badge for a crag nobody else contributed to ("${g}")`); }

console.log(`
probe-top-contributor-floor-0558: ${passes} ok, ${failures} failed.`);
process.exit(failures ? 1 : 0);
