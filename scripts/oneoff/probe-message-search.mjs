// Probe for 0566 search_my_messages: replay every migration into PGlite (as check:trip-reports does), then search
// as each climber. Hand-run: `node scripts/oneoff/probe-message-search.mjs` (~40 s of WASM replay, no credential).
// What it proves: you find your own direct and crew messages by their WORDS; a stranger finds none; moderation's
// hold hides a message from its recipient; a conversation you deleted (cleared_before) stops matching for you and
// only you; %, _ are literal; a 1-character term asks nothing; a signed-out caller cannot call it.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "supabase", "migrations");
let failures = 0;
const ok = (m) => console.log("  ok    " + m);
const fail = (m) => { failures++; console.log("  FAIL  " + m); };
const check = (cond, m) => (cond ? ok(m) : fail(m));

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
await db.exec(`
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);
const files = fs.readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();
for (const f of files) {
  try { await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit"); }
  catch (e) { await db.exec("rollback").catch(() => {}); console.error(`${f} did not replay: ${e.message}`); process.exit(1); }
}
console.log(`probe-message-search: ${files.length} migrations replayed.`);

const U = (c) => `00000000-0000-4000-8000-0000000000${c}`;
const A = U("a1"), B = U("b2"), C = U("c3"), D = U("d4");
const CREW = "10000000-0000-4000-8000-000000000001";
// Fixtures go in with triggers off: the insert-time checks (stranger DMs, screening) are not what is under test.
await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${A}', 'a@example.test', '{"name":"Avery"}'), ('${B}', 'b@example.test', '{"name":"Blake"}'),
    ('${C}', 'c@example.test', '{"name":"Casey"}'), ('${D}', 'd@example.test', '{"name":"Drew"}');
  insert into crews (id, route_id, created_by) values ('${CREW}', 'r1', '${A}');
  insert into crew_members (crew_id, user_id, status, invited_by) values ('${CREW}', '${C}', 'confirmed', '${A}');
  set session_replication_role = replica;
  insert into messages (sender_id, recipient_id, body, created_at) values
    ('${A}', '${B}', 'Bringing the 60m rope and a light rack', now() - interval '3 days'),
    ('${B}', '${A}', 'Great, I have the 100% pure stove fuel', now() - interval '2 days');
  insert into messages (sender_id, recipient_id, body, moderation) values ('${A}', '${B}', 'held 60m secret', 'held');
  insert into crews_messages (crew_id, user_id, body) values ('${CREW}', '${A}', 'Meet at the pullout at five');
  set session_replication_role = origin;
`);
async function as(role, uid, sql, params = []) {
  try {
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true)", [uid || "", role]);
    await db.exec(`set local role ${role}`);
    const r = await db.query(sql, params);
    await db.exec("commit");
    return { rows: r.rows };
  } catch (e) { await db.exec("rollback").catch(() => {}); return { error: e.message }; }
}
const search = (uid, q, role = "authenticated") => as(role, uid, "select * from search_my_messages($1)", [q]);

let r = await search(B, "60M");
check(!r.error && r.rows.length === 1 && r.rows[0].kind === "dm" && r.rows[0].target_id === A, "B finds A's message by its words, case-insensitive, as a chat with A");
check(!r.error && !r.rows.some((x) => /held/.test(x.body)), "a HELD message stays hidden from its recipient");
r = await search(A, "60m");
check(!r.error && r.rows.length === 2, "A, the sender, finds both their own messages, the held one included");
r = await search(D, "60m");
check(!r.error && r.rows.length === 0, "D, a stranger, finds nothing");
r = await search(C, "pullout");
check(!r.error && r.rows.length === 1 && r.rows[0].kind === "crew" && r.rows[0].target_id === CREW, "C, a confirmed crewmate, finds the crew message as the crew's chat");
r = await search(D, "pullout");
check(!r.error && r.rows.length === 0, "D finds nothing in a crew they are not on");
r = await search(B, "%");
check(!r.error && r.rows.length === 0, "a 1-character term asks nothing");
r = await search(B, "0%");
check(!r.error && r.rows.length === 1 && /100%/.test(r.rows[0].body), "% is matched literally ('0%' finds '100%' only)");
r = await search(B, "r_pe");
check(!r.error && r.rows.length === 0, "_ is matched literally, not as any character");
await as("authenticated", B, `insert into conversation_state (user_id, kind, target_id, cleared_before) values ($1, 'dm', $2, now())`, [B, A]);
r = await search(B, "60m");
check(!r.error && r.rows.length === 0, "after B deletes the chat with A, B's search no longer finds it");
r = await search(A, "60m");
check(!r.error && r.rows.length === 2, "...and A still finds it: deleting is B's copy only");
r = await search(null, "60m", "anon");
check(!!r.error, "a signed-out caller cannot call it (" + (r.error || "no error").slice(0, 60) + ")");

console.log(failures ? `probe-message-search: ${failures} FAILED` : "probe-message-search: all checks passed");
process.exit(failures ? 1 : 0);
