#!/usr/bin/env node
// check:push-rules — who gets a PHONE NOTIFICATION, proved on the real migrations (0562, owner 2026-12-02).
//
// The owner's rollout rule: push stays on the allow-list until a guard proves that a BLOCK and the climber's own
// SWITCHES really silence it. This is that guard. It replays every migration into PGlite (as check:trip-reports does),
// then plays the climbers: each case writes the row a climber's action writes, and counts the push_outbox rows the
// triggers queued for each recipient. A push that should not have been queued is a buzz on a stranger's lock screen.
//
//   allow-list  — only the admin and the example accounts until push_open; push_open opens it to everyone
//   block       — either direction silences every kind
//   switches    — the bell's own category switch mutes that category, and only that one
//   devices     — no subscription, no push; held content, no push; never to the actor
//   crew chat   — once until the chat is opened; an @mention always pushes
//   each event  — DM, crew chat, friend request, crew invite + join request, a proposed day, group invite + join
//                 request, an objective logged (named only when the recipient could read the log)
//   discussion  — a reply pushes its parent's author, an @handle pushes the climber named, once each; the Discussion
//                 switch and a block silence it; a group post's thread reaches only its active members (0595); queued
//                 until screening has answered and dropped if held; a trip report's thread only its readers (0603)
//   access      — a climber cannot read the queue, call the gate, write a subscription directly, or read another's;
//                 push_subscribe refuses an address that is not a push service
//
// No network, no credentials: hand-run, and in CI on a PR that touches a migration (with check:profile-privacy).
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "supabase", "migrations");
let failures = 0, ran = 0;
const ok = (c, m) => { ran++; if (c) console.log("  ok    " + m); else { failures++; console.log("  FAIL  " + m); } };
const dead = (m) => { console.error(`check:push-rules FAILED — ${m}. Nothing below was checked.`); process.exit(1); };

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
if (!files.some((f) => /^0562_/.test(f))) dead("migration 0562 (phone notifications) is not in supabase/migrations");
for (const f of files) {
  try { await db.exec("begin"); await db.exec(fs.readFileSync(path.join(DIR, f), "utf8")); await db.exec("commit"); }
  catch (e) { await db.exec("rollback").catch(() => {}); dead(`${f} did not replay: ${e.message}`); }
}
console.log(`check:push-rules: ${files.length} migrations replayed.`);

// ── Climbers ──
const U = (c) => `00000000-0000-4000-8000-0000000000${c}`;
const O = U("01"), E = U("02"), S = U("03"), X = U("04"), F = U("05");   // admin, example, stranger, example w/o device, example
const q = async (sql, params) => (await db.query(sql, params)).rows;
await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${O}', 'owner@example.test', '{"name":"Owen"}'), ('${E}', 'avery@climbmatch-manual.invalid', '{"name":"Avery"}'),
    ('${S}', 'sam@example.test', '{"name":"Sam"}'),     ('${X}', 'blake@climbmatch-manual.invalid', '{"name":"Blake"}'),
    ('${F}', 'casey@climbmatch-manual.invalid', '{"name":"Casey"}');
  set session_replication_role = replica;  -- prevent_self_admin(): only an admin may make an admin
  update profiles set is_admin = true where id = '${O}';
  set session_replication_role = origin;
  update profiles set username = 'owen' where id = '${O}';
  update profiles set username = 'avery', name = 'Avery Example', show_name = true where id = '${E}';
  update profiles set username = 'sam' where id = '${S}';
  update profiles set username = 'casey' where id = '${F}';
`);
if ((await q(`select count(*)::int n from profiles where id in ('${O}','${E}','${S}','${X}','${F}')`))[0].n !== 5) dead("the fixture climbers have no profiles");
// Devices: everyone but X. Written directly, as the service role would: push_subscribe is tested separately.
let dev = 0;
const device = (uid) => db.query(`insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, $3, $4)`,
  [uid, "https://fcm.googleapis.com/fcm/send/dev" + (++dev), "B".padEnd(87, "x"), "a".padEnd(22, "b")]);
for (const u of [O, E, S, F]) await device(u);

const counts = async () => Object.fromEntries((await q(`select user_id, count(*)::int n from push_outbox group by user_id`)).map((r) => [r.user_id, r.n]));
// Runs `sql`, returns how many pushes each climber got from it, and the newest row for each.
async function pushes(sql, params, opts = {}) {
  const before = await counts();
  // A write the database itself refuses (a message across a block) queues nothing: counted as no push.
  // Any other refusal is a broken FIXTURE, not a pass: a case whose write never landed proves nothing.
  try { await db.query(sql, params); } catch (e) { if (!opts.mayRefuse) ok(false, "fixture write refused: " + e.message); }
  if (opts.then) await db.query(opts.then);   // e.g. flush the queued comment pushes (0603)
  const after = await counts();
  const got = {};
  for (const u of [O, E, S, X, F]) got[u] = (after[u] || 0) - (before[u] || 0);
  got.last = Object.fromEntries((await q(`select distinct on (user_id) user_id, title, body, url, tag from push_outbox order by user_id, created_at desc`)).map((r) => [r.user_id, r]));
  return got;
}
// Each case's message is a new one in a conversation the recipient has READ (0660: a DM pushes once until read), so
// earlier messages between the two are marked read first; the once-until-read cases insert directly instead.
const dm = async (from, to, body = "hi", extra = "", opts = {}) => { await db.query(`update messages set read = true where sender_id = $1 and recipient_id = $2`, [from, to]); return pushes(`insert into messages (sender_id, recipient_id, body${extra ? ", moderation" : ""}) values ($1, $2, $3${extra ? ", $4" : ""})`, extra ? [from, to, body, extra] : [from, to, body], opts); };

console.log("\nA direct message (a)");
let g = await dm(S, O, "Are you still up for Saturday? I can drive and leave at 5am from the park and ride near the highway exit");
ok(g[O] === 1, "a stranger's message reaches the allow-listed owner");
ok(g.last[O] && g.last[O].title === "@sam" && g.last[O].url === `?push=dm&id=${S}` && g.last[O].tag === `dm-${S}`, "titled with the sender's public name, opens that chat, one tag per chat");
ok(g.last[O] && g.last[O].body.length <= 80 && g.last[O].body.endsWith("…"), "a long message is a preview of at most 80 characters");
g = await dm(E, O);
ok(g[O] === 1 && g.last[O].title === "Avery Example", "a climber who shows their name is named by it");
await db.exec("set app.moderation_bypass = 'on'");  // 0263: how a screening hold lands
g = await dm(S, O, "held for review", "held");
await db.exec("set app.moderation_bypass = 'off'");
ok(g[O] === 0, "a HELD message pushes nothing");

// 0660's ceiling (10 an hour, 30 a day) would silence most cases here, which push the same few climbers over and over:
// it is lifted for them, and tested on its own in "Volume".
await db.exec(`insert into app_settings (key, value) values ('push_cap_hour', '100000'), ('push_cap_day', '100000')`);
console.log("\nThe allow-list");
g = await dm(O, S);
ok(g[S] === 0, "a climber off the allow-list gets nothing, though their device is subscribed");
await db.exec(`insert into app_settings (key, value) values ('push_open', 'true')`);
g = await dm(O, S);
ok(g[S] === 1, "push_open = 'true' opens it to everyone");
await db.exec(`delete from app_settings where key = 'push_open'`);
g = await dm(O, X);
ok(g[X] === 0, "an allow-listed climber with no device gets nothing queued");

console.log("\nA block, either way");
await db.exec(`insert into blocked_users (blocker, blocked) values ('${O}', '${S}')`);
g = await dm(S, O, 'hi', '', { mayRefuse: true });
ok(g[O] === 0, "someone the owner blocked cannot push to them");
g = await pushes(`insert into connections (requester, addressee) values ($1, $2)`, [S, O], { mayRefuse: true });
ok(g[O] === 0, "...not with a friend request either");
await db.exec(`delete from connections; delete from blocked_users; insert into blocked_users (blocker, blocked) values ('${S}', '${O}')`);
g = await dm(S, O, 'hi', '', { mayRefuse: true });
ok(g[O] === 0, "someone who blocked the owner cannot push to them");
await db.exec(`delete from blocked_users`);

console.log("\nThe category switches (notification_state.prefs, the bell's own)");
await db.exec(`insert into notification_state (user_id, prefs) values ('${O}', '{"crew": false}')`);
g = await dm(S, O);
ok(g[O] === 0, "Crew updates off: no message push");
g = await pushes(`insert into connections (requester, addressee) values ($1, $2)`, [S, O]);
ok(g[O] === 1 && g.last[O].body === "Sent you a friend request" && g.last[O].url === "?push=requests", "...but a friend request (Requests) still pushes, and opens Requests (c)");
await db.exec(`update notification_state set prefs = '{"crew": true, "requests": false}' where user_id = '${O}'`);
g = await dm(S, O);
ok(g[O] === 1, "Crew updates back on: messages push again");
g = await pushes(`insert into connections (requester, addressee) values ($1, $2)`, [F, O]);
ok(g[O] === 0, "Requests off: no friend-request push");
await db.exec(`delete from connections; delete from notification_state`);

console.log("\nA crew chat (b): once until opened, an @mention always");
const CREW = "10000000-0000-4000-8000-000000000001";
await db.exec(`
  insert into crews (id, route_id, created_by) values ('${CREW}', 'r_liberty', '${O}');
  insert into crew_members (crew_id, user_id, status, invited_by, confirmed_at) values
    ('${CREW}', '${O}', 'confirmed', '${O}', now() - interval '1 day'), ('${CREW}', '${E}', 'confirmed', '${O}', now() - interval '1 day'),
    ('${CREW}', '${S}', 'confirmed', '${O}', now() - interval '1 day')
    on conflict (crew_id, user_id) do update set status = 'confirmed', confirmed_at = excluded.confirmed_at, joined_at = now() - interval '1 day';  -- the organiser is added by the crew's own trigger
`);
// A REAL CLOCK, WITH A GAP. Since 0598 the rule compares crew_reads.last_read_at with when the last push was QUEUED
// (push_outbox.created_at, the database's clock), strictly. On a fast runner a read and the next push can land on the
// same clock tick (CI, 2026-12-09: "an @mention pushes…" failed on Linux, passed on Windows), and a fake clock for the
// messages no longer helps because the outbox stamps the real one. So every step waits 10 ms (more than the coarsest
// tick measured) and the read is stamped clock_timestamp(), the same clock the queue uses.
const gap = () => new Promise((r) => setTimeout(r, 10));
const say = async (who, body) => { await gap(); const r = await pushes(`insert into crews_messages (crew_id, user_id, body) values ($1, $2, $3)`, [CREW, who, body]); await gap(); return r; };
const readNow = async (...uids) => { await gap(); await db.exec(`insert into crew_reads (crew_id, user_id, last_read_at) values ${uids.map((u) => `('${CREW}', '${u}', clock_timestamp())`).join(", ")}
  on conflict (crew_id, user_id) do update set last_read_at = excluded.last_read_at`); await gap(); };
g = await say(S, "leaving at 5");
ok(g[O] === 1 && g[E] === 1 && g[S] === 0, "the first message pushes every other confirmed member, never the sender");
ok(g.last[O] && /^@sam in /.test(g.last[O].title) && g.last[O].url === `?push=crewchat&id=${CREW}`, "titled '<who> in <crew>', opens the crew chat");
g = await say(S, "bring the rope");
ok(g[O] === 0 && g[E] === 0, "a second message before they open the chat does not buzz again");
await readNow(O);
g = await say(S, "and the rack");
ok(g[O] === 1 && g[E] === 0, "once the owner opens the chat, the next message pushes them again (and only them)");
g = await say(S, "@avery can you bring the stove?");
ok(g[E] === 1 && g[O] === 0, "an @mention pushes the climber named, even with the chat unread");
g = await say(O, "@sammy is not sam");
ok(g[S] === 0, "an @mention of a longer name is not a mention of 'sam'");
// The database refuses a DM across a block, but two climbers who blocked each other can still share a crew: this
// is where push_enqueue's own block clause is the only thing between a blocked climber and a lock screen.
await readNow(E, O);
await db.exec(`insert into blocked_users (blocker, blocked) values ('${E}', '${S}')`);
g = await say(S, "anyone want the tent?");
ok(g[E] === 0 && g[O] === 1, "in a crew chat, a climber who blocked the sender is not pushed; the others are");
await db.exec(`delete from blocked_users`);

// 0598 — what the 2026-12-09 review found. Each case failed on 0562's code.
console.log("\nThe review fixes (0598)");
// "Once until opened" counts what was PUSHED, not what is unread: the blocked sender's message above reached E as no
// push, so it must not silence the next message from someone else.
g = await say(O, "who has the stove?");
ok(g[E] === 1, "a blocked sender's unpushed message does not silence the next one (once-per-chat counts PUSHES)");
await readNow(E, O, S);
// 0422: a muted chat sends no alert.
await db.exec(`insert into conversation_state (user_id, kind, target_id, muted_until) values ('${E}', 'crew', '${CREW}', now() + interval '1 day')`);
g = await say(S, "leaving at 6 now");
ok(g[E] === 0 && g[O] === 1, "a crew chat E muted does not push E; O still hears");
await db.exec(`delete from conversation_state`);
await readNow(E, O, S);
// One member's malformed switch value no longer costs everyone else their push.
await db.exec(`insert into notification_state (user_id, prefs) values ('${O}', '{"crew": "x"}')`);
g = await say(S, "parking is full");
ok(g[E] === 1, "one member's malformed switch value (\"x\") does not silence the rest of the crew");
ok(g[O] === 1, "...and reads as the default, on, for that member");
await db.exec(`delete from notification_state`);
await readNow(E, O, S);

// 0600 — only a push the phone SHOWED counts as the chat's one push (owner, 2026-12-09). The service worker hides a
// push about the chat already on screen, and a new device can lose its first one; neither may silence the chat.
console.log("\nOnly a SHOWN push silences a crew chat (0600), an unshown one for 5 minutes (0610)");
// A clean start: E's earlier pushes about this chat are cleared, and E last read it an hour ago, so pushes moved
// minutes into the past still fall after that read.
const ageE = (by, shown) => db.exec(`update push_outbox set created_at = created_at - interval '${by}'${shown ? ", shown_at = now()" : ""} where user_id = '${E}' and tag = 'crewchat-${CREW}'`);
await db.exec(`delete from push_outbox where user_id = '${E}' and tag = 'crewchat-${CREW}'; update crew_reads set last_read_at = now() - interval '1 hour' where user_id = '${E}'`);
g = await say(S, "first, never shown");
ok(g[E] === 1, "(control) the first message pushes E");
g = await say(S, "second, a moment later");
ok(g[E] === 0, "a second message moments later, while the first one's answer may be on its way, does not buzz again");
await ageE("2 minutes");
g = await say(S, "third, two minutes on, nothing shown");
ok(g[E] === 0, "an unshown push still holds the chat 2 minutes on (0610: a phone out of signal is not sent one per message)");
await ageE("150 seconds");
g = await say(S, "fourth, four and a half minutes on, nothing shown");
ok(g[E] === 0, "...and still at 4.5 minutes: the grace is 5, not 3 (pins the number from below)");
await ageE("90 seconds");
g = await say(S, "fifth, six minutes on, nothing shown");
ok(g[E] === 1, "a push the phone never showed stops silencing the chat after 5 minutes");
await ageE("10 minutes", true);
g = await say(S, "fifth, one was shown");
ok(g[E] === 0, "a push that was SHOWN silences the chat until it is opened, however long ago");
await readNow(E);
g = await say(S, "sixth, after E read the chat");
ok(g[E] === 1, "...and once E reads the chat, a push shown BEFORE that read no longer counts");
const acks = await db.query("select count(distinct ack)::int d, count(*)::int n from push_outbox");
ok(acks.rows[0].d === acks.rows[0].n, "no two queued pushes share an ack token");
await readNow(E, O, S);
g = await dm(S, O, "muted thread test");
ok(g[O] === 1, "(control) an unmuted DM pushes");
await db.exec(`insert into conversation_state (user_id, kind, target_id, muted_until) values ('${O}', 'dm', '${S}', 'infinity')`);
g = await dm(S, O, "muted thread test 2");
ok(g[O] === 0, "a DM thread muted until turned back on does not push");
await db.exec(`update conversation_state set muted_until = now() - interval '1 minute' where user_id = '${O}'`);
g = await dm(S, O, "muted thread test 3");
ok(g[O] === 1, "a mute that has run out pushes again");
await db.exec(`delete from conversation_state`);
// 0270: a restricted climber reaches you quietly.
await db.exec(`insert into restricted_users (restrictor, restricted) values ('${O}', '${S}')`);
g = await dm(S, O, "restricted test");
ok(g[O] === 0, "a DM from a climber O restricted does not push O");
g = await say(S, "restricted in the crew too");
ok(g[O] === 0 && g[E] === 1, "...nor their crew chat message; the rest of the crew still hears");
await db.exec(`delete from restricted_users`);
await readNow(E, O, S);

console.log("\nA crew invite and a join request (d)");
const C2 = "10000000-0000-4000-8000-000000000002";
await db.exec(`insert into crews (id, route_id, created_by) values ('${C2}', 'r_liberty', '${O}')`);
g = await pushes(`insert into crew_members (crew_id, user_id, status, invited_by) values ($1, $2, 'invited', $3)`, [C2, E, O]);
ok(g[E] === 1 && g.last[E].title === "@owen" && /^Invited you to the .* crew$/.test(g.last[E].body) && g.last[E].url === "?push=requests", "an invite pushes the climber invited, and opens Requests");
g = await pushes(`insert into crew_members (crew_id, user_id, status, invited_by) values ($1, $2, 'pending', $2)`, [C2, F]);
ok(g[O] === 1 && /^Asked to join your .* crew$/.test(g.last[O].body) && g.last[O].url === `?push=crew&id=${C2}`, "a join request pushes the organiser, and opens the crew");
g = await pushes(`update crew_members set status = 'confirmed' where crew_id = $1 and user_id = $2`, [C2, F]);
ok(g[O] === 0 && g[F] === 0, "accepting it pushes nothing");
// 0635: a join request taken back and sent again buzzes the organiser once a day, not every time. (A friend request
// cannot be re-sent at all: the database refuses asking again for 30 days.)
const C3 = "10000000-0000-4000-8000-000000000003";
await db.exec(`insert into crews (id, route_id, created_by) values ('${C3}', 'r_liberty', '${O}')`);
g = await pushes(`insert into crew_members (crew_id, user_id, status, invited_by) values ($1, $2, 'pending', $2)`, [C3, E]);
ok(g[O] === 1, "(control) a request to join pushes the organiser");
await db.exec(`delete from crew_members where crew_id = '${C3}' and user_id = '${E}'`);
g = await pushes(`insert into crew_members (crew_id, user_id, status, invited_by) values ($1, $2, 'pending', $2)`, [C3, E]);
ok(g[O] === 0, "taken back and asked again, it does not push again the same day (0635)");

console.log("\nA proposed day (e)");
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
g = await pushes(`update crews set dates = dates || to_jsonb($2::text), date_proposers = date_proposers || jsonb_build_object($2::text, $3::text) where id = $1`, [CREW, day(10), S]);
ok(g[O] === 1 && g[E] === 1 && g[S] === 0, "every member and the organiser hear of it, never the climber who proposed it");
ok(g.last[E] && /^Proposed .+ for the .* crew\. Can you make it\?$/.test(g.last[E].body) && g.last[E].url === `?push=crew&id=${CREW}`, "says the day and asks, opens the crew");
g = await pushes(`update crews set dates = dates || to_jsonb($2::text), date_proposers = date_proposers || jsonb_build_object($2::text, $3::text) where id = $1`, [CREW, day(11), S]);
ok(g[O] === 0 && g[E] === 0, "a second date put forward the same day pushes nobody again (0660: once a day per crew)");
g = await pushes(`update crews set meet_place = 'the park and ride' where id = $1`, [CREW]);
ok(g[O] === 0 && g[E] === 0, "any other change to the crew pushes nothing");
g = await pushes(`update crews set agreed_date = $2, dates = dates || to_jsonb($3::text) where id = $1`, [CREW, day(10), day(11)]);
ok(g[O] === 0 && g[E] === 0, "once the crew has its day, another proposal pushes nothing");
// 0635: the push names whoever WROTE the day, not whoever date_proposers claims. The organiser writing the crew
// directly, naming another member as proposer, must not get past a block of the organiser.
// push_open for this case only: S, the climber named as proposer, is off the allow-list, and is the one who can say
// whose name the push carries.
await db.exec(`update crews set agreed_date = null where id = '${CREW}'; insert into blocked_users (blocker, blocked) values ('${E}', '${O}'); insert into app_settings (key, value) values ('push_open', 'true')`);
await db.query("select set_config('request.jwt.claim.sub', $1, false)", [O]);
g = await pushes(`update crews set dates = dates || to_jsonb($2::text), date_proposers = date_proposers || jsonb_build_object($2::text, $3::text) where id = $1`, [CREW, day(12), S]);
await db.query("select set_config('request.jwt.claim.sub', '', false)");
await db.exec(`delete from blocked_users; delete from app_settings where key = 'push_open'`);
ok(g[E] === 0, "an organiser who names someone else as proposer cannot reach a member who blocked the organiser (0635)");
ok(g[S] === 1 && g.last[S] && g.last[S].title === "@owen", "...and the push is named for the organiser who wrote it (" + (g.last[S] && g.last[S].title) + ", " + g[S] + " push)");

console.log("\nA group invite and a join request (f)");
const G = "20000000-0000-4000-8000-000000000001";
await db.exec(`insert into groups (id, name, created_by) values ('${G}', 'Cascade Alpine Club', '${O}')`);
if (!(await q(`select 1 from group_members where group_id = '${G}' and user_id = '${O}'`)).length)
  await db.exec(`insert into group_members (group_id, user_id, role, status) values ('${G}', '${O}', 'owner', 'active')`);
g = await pushes(`insert into group_members (group_id, user_id, status, invited_by) values ($1, $2, 'invited', $3)`, [G, E, O]);
ok(g[E] === 1 && g.last[E].body === "Invited you to join Cascade Alpine Club", "a group invite pushes the climber invited");
g = await pushes(`insert into group_members (group_id, user_id, status) values ($1, $2, 'pending')`, [G, F]);
ok(g[O] === 1 && g.last[O].body === "Asked to join Cascade Alpine Club", "a join request pushes the group's owner");

console.log("\nA climb on your objectives (g)");
const R = "wa_push_rules_test_route";
// 0660 pushes a logged objective once a day per climb; these cases log the same climb many times, so each one starts
// without the earlier cases' pushes about it. The once-a-day rule has its own case in "Fewer pushes".
const freshLog = async (sql, params, opts) => { await db.exec(`delete from push_outbox where tag like 'objlog-%'`); return pushes(sql, params, opts); };
const area = (await q(`select id from areas limit 1`))[0];
try { await db.query(`insert into routes (id, name${area ? ", area_id" : ""}) values ($1, 'Liberty Ridge'${area ? ", $2" : ""})`, area ? [R, area.id] : [R]); }
catch (e) { dead("could not insert a fixture route: " + e.message); }
await db.exec(`insert into objectives (user_id, route_id) values ('${O}', '${R}'), ('${E}', '${R}')`);
g = await freshLog(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ($1, $2, 'alpine', current_date, 'public')`, [S, R]);
ok(g[O] === 1 && g.last[O].title === "Liberty Ridge" && g.last[O].body.startsWith("@sam logged it") && g.last[O].url === `?route=${R}`, "a public log names the climber, and opens the climb");
g = await freshLog(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ($1, $2, 'alpine', current_date, 'private')`, [S, R]);
ok(g[O] === 1 && g.last[O].body.startsWith("A climber logged it"), "a private log is anonymous (as 0368 puts it in the bell)");
await db.exec(`insert into connections (requester, addressee, status) values ('${S}', '${E}', 'accepted')`);
g = await freshLog(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ($1, $2, 'alpine', current_date, 'friends')`, [S, R]);
ok(g[E] === 1 && g.last[E].body.startsWith("@sam logged it") && g[O] === 1 && g.last[O].body.startsWith("A climber logged it"), "a friends-only log names the climber to a friend, and to nobody else");
g = await freshLog(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ($1, $2, 'alpine', current_date - 40, 'public')`, [S, R]);
ok(g[O] === 0, "an old climb logged late is not news");
g = await freshLog(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ($1, $2, 'alpine', current_date + 5, 'public')`, [S, R], { mayRefuse: true });
ok(g[O] === 0, "a climb dated in the future is not news either (0598)");
await db.exec(`insert into notification_state (user_id, prefs) values ('${O}', '{"objectives": false}')`);
g = await freshLog(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ($1, $2, 'alpine', current_date, 'public')`, [S, R]);
ok(g[O] === 0 && g[E] === 1, "Your objectives off: muted for that climber only");
await db.exec(`delete from notification_state`);
// LOGGED MEANS DONE (0644). An objective its owner has climbed is over: no "somebody climbed it" push and no
// fire push for it, until Still want it stamps it live again. Each is asked both ways, and E (who has not
// climbed it) is the control that the push still goes out at all.
await db.exec(`insert into climb_logs (user_id, route_id, discipline, date_climbed, tick_type, trip_report_visibility, created_at) values ('${O}', '${R}', 'alpine', current_date, 'Summit', 'private', now() + interval '1 minute')`);
g = await freshLog(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ($1, $2, 'alpine', current_date, 'public')`, [S, R]);
ok(g[O] === 0 && g[E] === 1, "a climber who has climbed the objective is not pushed when somebody else logs it; one who has not still is (0644)");
if (area) {
  await db.query(`update areas set lat = 47.0, lng = -121.0 where id = $1`, [area.id]);
  if (!(await q(`select 1 from push_subscriptions where user_id = '${O}'`)).length) await device(O);
  if (!(await q(`select 1 from push_subscriptions where user_id = '${E}'`)).length) await device(E);
  let ft = (await q(`select user_id from push_fire_targets() where route_id = '${R}'`)).map((x) => x.user_id);
  ok(ft.includes(E) && !ft.includes(O), "fire pushes leave out an objective its owner has climbed, and keep one still wanted (0644)");
  await db.exec(`update objectives set revived_at = now() + interval '2 minutes' where user_id = '${O}' and route_id = '${R}'`);
  ft = (await q(`select user_id from push_fire_targets() where route_id = '${R}'`)).map((x) => x.user_id);
  ok(ft.includes(O), "Still want it puts the objective back among the fire targets");
} else {
  await db.exec(`update objectives set revived_at = now() + interval '2 minutes' where user_id = '${O}' and route_id = '${R}'`);
}
g = await freshLog(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ($1, $2, 'alpine', current_date, 'public')`, [S, R]);
ok(g[O] === 1, "Still want it: the climber is pushed about that objective again");
await db.exec(`delete from climb_logs where user_id = '${O}' and route_id = '${R}'; update objectives set revived_at = null where route_id = '${R}'`);

console.log("\nA reply and an @mention in a discussion (h, i — 0595; queued until screening has answered, 0603)");
const FLUSH = "select push_comment_flush('0 seconds')";
let cmtN = 0;
const CM = (n) => `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const comment = (who, target, text, parent = null, moderation = null, flush = true) => {
  const id = CM(++cmtN);
  return pushes(`insert into comments (id, target_id, user_id, text, parent_id${moderation ? ", moderation" : ""}) values ($1, $2, $3, $4, $5${moderation ? ", $6" : ""})`,
    moderation ? [id, target, who, text, parent, moderation] : [id, target, who, text, parent], flush ? { then: FLUSH } : {}).then((g) => Object.assign(g, { id }));
};
g = await comment(E, R, "Is the bergschrund still passable?");
const Q = g.id;
ok(g[O] === 0 && g[E] === 0 && g[F] === 0, "a top-level comment nobody is named in pushes nobody");
g = await comment(F, R, "Went **Saturday** — left side, see [the topo](https://example.test/t). Easy.", Q);
ok(g[E] === 1 && g[F] === 0, "a reply pushes the author of the comment answered, never the replier");
ok(g.last[E] && g.last[E].title === "@casey replied to you" && g.last[E].url === `?push=comment&id=${g.id}` && g.last[E].tag === `comment-${R}`, "titled '<who> replied to you', opens that comment, one tag per thread");
ok(g.last[E] && g.last[E].body.startsWith("On Liberty Ridge: Went Saturday — left side, see the topo.") && !/[*\[\]]/.test(g.last[E].body), "the body names the climb and quotes the words without the format bar's marks");
g = await comment(E, R, "thanks, following up", Q);
ok(g[E] === 0, "replying in your own thread does not push you");
g = await comment(O, R + "__planner", "@casey. and @averyx — who has a rope?");
ok(g[F] === 1 && g.last[F].title === "@owen mentioned you" && g.last[F].body.startsWith("On Liberty Ridge: "), "an @mention pushes the climber named (a trailing full stop is not part of the handle; an old per-tab thread is the climb's)");
ok(g[E] === 0, "an @mention of a longer handle is not a mention of 'avery'");
g = await comment(F, R, "@avery yes, it goes", Q);
ok(g[E] === 1, "a reply that also @names its author pushes them once, not twice");
await db.exec(`insert into notification_state (user_id, prefs) values ('${E}', '{"discussion": false}')`);
g = await comment(F, R, "one more thing", Q);
ok(g[E] === 0, "Discussion off: no reply push");
g = await dm(F, E);
ok(g[E] === 1, "...and only that switch: a message still pushes");
await db.exec(`delete from notification_state`);
await db.exec(`insert into blocked_users (blocker, blocked) values ('${E}', '${F}')`);
g = await comment(F, R, "are you ignoring me", Q);
ok(g[E] === 0, "a reply from a climber you blocked pushes nothing");
await db.exec(`delete from blocked_users`);
await db.exec("set app.moderation_bypass = 'on'");
g = await comment(F, R, "held reply", Q, "held");
await db.exec("set app.moderation_bypass = 'off'");
ok(g[E] === 0, "a HELD comment pushes nothing");
const GP = "40000000-0000-4000-8000-000000000001";
await db.exec(`insert into group_posts (id, group_id, author, body) values ('${GP}', '${G}', '${O}', 'Meetup Saturday?')`);
g = await comment(O, "gp_" + GP, "@avery @casey are you in?");
ok(g[E] === 0 && g[F] === 0, "a group post's thread does not reach climbers who are not active members (invited, pending)");
await db.exec(`update group_members set status = 'active' where group_id = '${G}' and user_id = '${F}'`);
g = await comment(O, "gp_" + GP, "@casey you in?");
ok(g[F] === 1 && g.last[F].body.startsWith("On Cascade Alpine Club: "), "...an active member is reached, and the body names the group");
// 0635: an EVENT thread (0621, ge_<event id>) reaches only who can read the event: an active member or an invitee.
const GE = "41000000-0000-4000-8000-000000000001";
await db.exec(`insert into group_events (id, group_id, host, title, event_date) values ('${GE}', '${G}', '${O}', 'Crag day', current_date + 7)`);
g = await comment(O, "ge_" + GE, "@avery carpool from the north lot?");
ok(g[E] === 0, "an event thread in a group the climber is not an active member of does not reach their lock screen (0635)");
g = await comment(O, "ge_" + GE, "@casey carpool from the north lot?");
ok(g[F] === 1, "...an active member of the group is reached");
g = await comment(F, R, "queued reply", Q, null, false);
ok(g[E] === 0, "a reply is NOT pushed at insert: it waits in the queue for screening (0603)");
g = await pushes(FLUSH, []);
ok(g[E] === 1 && g.last[E].title === "@casey replied to you", "...and the flush sends it");
g = await comment(F, R, "this one screening will hold", Q, null, false);
await db.exec("set app.moderation_bypass = 'on'");
await db.query("update comments set moderation = 'held' where id = $1", [g.id]);
await db.exec("set app.moderation_bypass = 'off'");
g = await pushes(FLUSH, []);
ok(g[E] === 0, "a comment the screening MODEL holds after the insert is never pushed");
ok((await q(`select count(*)::int n from push_comment_pending`))[0].n === 0, "...and leaves nothing queued");
const TRL = (await q(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ('${E}', '${R}', 'alpine', current_date - 60, 'friends') returning id`))[0].id;
g = await comment(O, "tr_" + TRL, "@casey were you on this one?");
ok(g[F] === 0, "a mention on a FRIENDS-ONLY trip report does not push a climber who cannot open it");
await db.exec(`insert into connections (requester, addressee, status) values ('${E}', '${F}', 'accepted') on conflict do nothing`);
g = await comment(O, "tr_" + TRL, "@casey and now?");
ok(g[F] === 1 && g.last[F].body.startsWith("On a trip report: "), "...a friend of its author is pushed");
await db.query(`update climb_logs set trip_report_visibility = 'public' where id = $1`, [TRL]);
g = await comment(F, "tr_" + TRL, "@owen public now");
ok(g[O] === 1, "a mention on a PUBLIC trip report pushes whoever is named");
// j (0645): the report's AUTHOR hears every comment on it that is not their own.
ok(g[E] === 1 && g.last[E].title === "@casey commented on your trip report" && g.last[E].body.startsWith("On Liberty Ridge: ") && g.last[E].url === `?push=comment&id=${g.id}`, "a comment on YOUR trip report pushes you, names the climb, and opens that comment (0645)");
g = await comment(E, "tr_" + TRL, "thanks both");
ok(g[E] === 0, "...your own comment on your own report pushes nobody (0645)");
g = await comment(O, "tr_" + TRL, "@avery what rack did you take?");
ok(g[E] === 1 && g.last[E].title === "@owen mentioned you", "...a comment there that also names you is ONE push, the mention (0645)");
await db.exec("set app.moderation_bypass = 'on'");
g = await comment(O, "tr_" + TRL, "held words", null, "held");
await db.exec("set app.moderation_bypass = 'off'");
ok(g[E] === 0, "...a HELD comment on your report pushes nothing (0645)");
g = await comment(F, R, "see you there @avery", null, null, false);
await db.query("update comments set text = 'EDITED: see you there @avery', edited = true where id = $1", [g.id]);
g = await pushes(FLUSH, []);
ok(g[E] === 0, "an edit inside the wait is not pushed on the old words: it is queued again for its own wait (0624)");
g = await pushes(FLUSH, []);
ok(g[E] === 1 && g.last[E].body.includes("EDITED") , "...and the next flush pushes the words now on the comment (0624)");
g = await comment(F, R, "lunch at the col @avery?", null, null, false);
await db.query("update comments set text = 'lunch at the col?', edited = true where id = $1", [g.id]);
let g1 = await pushes(FLUSH, []);
g = await pushes(FLUSH, []);
ok(g1[E] === 0 && g[E] === 0, "an edit that takes the @mention out pushes nothing, on either flush (0624)");
g = await comment(F, R, "typo fest @avery", null, null, false);
let total = 0;
for (let i = 1; i <= 5; i++) {
  await db.query("update comments set text = $2, edited = true where id = $1", [g.id, "typo fest @avery v" + i]);
  total += (await pushes(FLUSH, []))[E];
}
total += (await pushes(FLUSH, []))[E];
ok(total === 0 && (await q(`select count(*)::int n from push_comment_pending where comment_id = '${g.id}'`))[0].n === 0, "a comment edited out from under every flush is dropped after three re-queues, not put off forever (0634)");
await db.exec("set app.moderation_bypass = 'on'");
await db.query("update climb_logs set moderation = 'removed' where id = $1", [TRL]);
await db.exec("set app.moderation_bypass = 'off'");
g = await comment(O, "tr_" + TRL, "@casey still there?");
ok(g[F] === 0, "a mention on a TAKEN-DOWN trip report pushes nobody (0608)");
await db.exec("set app.moderation_bypass = 'on'");
await db.query("update group_posts set moderation = 'held' where id = $1", [GP]);
await db.exec("set app.moderation_bypass = 'off'");
g = await comment(O, "gp_" + GP, "@casey held post?");
ok(g[F] === 0, "a mention on a HELD group post pushes no member (0608)");
g = await comment(F, "gp_" + GP, "@owen your post is held?");
ok(g[O] === 1, "...but its AUTHOR, who can still open it, is pushed (0624)");
const GP2 = "40000000-0000-4000-8000-000000000002";
await db.exec(`insert into group_posts (id, group_id, author, body) values ('${GP2}', '${G}', '${F}', 'Gear swap?')`);
await db.exec(`delete from group_members where group_id = '${G}' and user_id = '${F}'`);
g = await comment(O, "gp_" + GP2, "@casey still selling the rack?");
ok(g[F] === 0, "a post's author who has LEFT the group is not pushed from it (0634)");

console.log("\nVolume");
// 0660: the ceiling in force, 10 an hour and 30 a day, whatever the pushes are about; a fire alert is exempt.
await db.exec(`delete from push_outbox where user_id = '${O}'; delete from app_settings where key in ('push_cap_hour', 'push_cap_day')`);
const enq = (tag) => db.query(`select push_enqueue($1, null, null, 't', 'b', '?', $2) as ok`, [O, tag]).then((r) => r.rows[0].ok);
for (let i = 0; i < 15; i++) await enq("cap-" + i);
const nO = async () => (await q(`select count(*)::int n from push_outbox where user_id = '${O}'`))[0].n;
ok((await nO()) === 10, "at most 10 pushes an hour per climber (0660; it was 60)");
await db.exec(`update push_outbox set created_at = created_at - interval '2 hours' where user_id = '${O}'`);
for (let i = 0; i < 25; i++) await enq("cap2-" + i);
ok((await nO()) === 20, "...the next hour another 10");
await db.exec(`update push_outbox set created_at = created_at - interval '2 hours' where user_id = '${O}'`);
for (let i = 0; i < 25; i++) await enq("cap3-" + i);
ok((await nO()) === 30, "...and no more than 30 in a day");
ok((await enq("fire-test-alert")) === true, "...but a fire alert still goes out past the ceiling");
await db.exec(`insert into app_settings (key, value) values ('push_cap_hour', '100000'), ('push_cap_day', '100000'); delete from push_outbox where user_id = '${O}'`);

console.log("\nFewer pushes (0660)");
// A direct conversation pushes once until it is read.
await db.exec(`update messages set read = true where sender_id = '${F}' and recipient_id = '${E}'`);
g = await pushes(`insert into messages (sender_id, recipient_id, body) values ($1, $2, 'one')`, [F, E]);
ok(g[E] === 1, "(control) a message pushes");
g = await pushes(`insert into messages (sender_id, recipient_id, body) values ($1, $2, 'two')`, [F, E]);
ok(g[E] === 0, "a second message before the first is read does not push again");
await db.exec(`update messages set read = true where sender_id = '${F}' and recipient_id = '${E}'`);
g = await pushes(`insert into messages (sender_id, recipient_id, body) values ($1, $2, 'three')`, [F, E]);
ok(g[E] === 1, "...once the conversation is read, the next message pushes");
// A logged objective: once a day per climb.
await db.exec(`delete from push_outbox where tag like 'objlog-%'`);
g = await pushes(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ($1, $2, 'alpine', current_date, 'public')`, [S, R]);
const objE = g[E];
g = await pushes(`insert into climb_logs (user_id, route_id, discipline, date_climbed, trip_report_visibility) values ($1, $2, 'alpine', current_date, 'public')`, [S, R]);
ok(objE === 1 && g[E] === 0, "a climb on your objectives logged twice in a day pushes once (" + objE + ", then " + g[E] + ")");

// 0655: queuing a push no longer purges the queue; a daily job does.
await db.exec(`insert into push_outbox (user_id, title, body, url, tag, created_at) values ('${E}', 'old', 'old', '?', 'old-row', now() - interval '3 days'), ('${E}', 'new', 'new', '?', 'new-row', now() - interval '1 day')`);
await dm(F, E, "after the old rows");
ok((await q(`select count(*)::int n from push_outbox where tag = 'old-row'`))[0].n === 1, "queuing a push leaves the queue's old rows to the daily purge (0655)");
await db.exec(`select push_outbox_purge()`);
ok((await q(`select count(*)::int n from push_outbox where tag = 'old-row'`))[0].n === 0 && (await q(`select count(*)::int n from push_outbox where tag = 'new-row'`))[0].n === 1,
  "...which removes rows older than two days and keeps the rest");

console.log("\nWhat a climber can and cannot touch");
async function as(uid, sql, params = []) {
  try {
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', 'authenticated', true)", [uid]);
    await db.exec("set local role authenticated");
    const r = await db.query(sql, params);
    await db.exec("commit");
    return { rows: r.rows };
  } catch (e) { await db.exec("rollback").catch(() => {}); return { error: e.message }; }
}
let r = await as(O, `select * from push_outbox`);
ok(!!r.error, "the queue is unreadable to a signed-in climber");
// 0632: a climber's read mark is the database's time, whatever the phone's clock says.
r = await as(E, `insert into crew_reads (crew_id, user_id, last_read_at) values ($1, $2, now() + interval '1 day')
  on conflict (crew_id, user_id) do update set last_read_at = excluded.last_read_at returning last_read_at <= now() + interval '1 second' as fair`, [CREW, E]);
ok(!r.error && r.rows[0] && r.rows[0].fair === true, "a phone clock a day ahead cannot put a crew read in the future (0632)" + (r.error ? ": " + r.error : ""));
r = await as(E, `update crew_reads set last_read_at = now() - interval '1 day' where crew_id = $1 and user_id = $2 returning last_read_at > now() - interval '1 minute' as fair`, [CREW, E]);
ok(!r.error && r.rows[0] && r.rows[0].fair === true, "...nor a day behind, into the past" + (r.error ? ": " + r.error : ""));
r = await as(O, `select push_enqueue($1, 'crew', $2, 't', 'b', '?', 't')`, [E, O]);
ok(!!r.error, "a signed-in climber cannot call the gate to push someone");
r = await as(O, `insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, 'https://fcm.googleapis.com/x', 'k', 'a')`, [E]);
ok(!!r.error, "a subscription cannot be written directly, for anyone");
r = await as(E, `select user_id from push_subscriptions`);
ok(!r.error && r.rows.length === 1 && r.rows[0].user_id === E, "a climber reads their own devices and nobody else's");
const KEY = "B".padEnd(87, "y"), AUTH = "c".padEnd(22, "d");
r = await as(S, `select push_subscribe('https://fcm.googleapis.com/fcm/send/s2', $1, $2)`, [KEY, AUTH]);
ok(!!r.error && /not open yet/.test(r.error), "push_subscribe refuses a climber off the allow-list");
for (const bad of ["https://evil.example/collect", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.example/x", "https://169.254.169.254/"]) {
  r = await as(F, `select push_subscribe($1, $2, $3)`, [bad, KEY, AUTH]);
  ok(!!r.error, "push_subscribe refuses " + bad);
}
r = await as(F, `select push_subscribe('https://web.push.apple.com/QF2', $1, $2, 'iPhone')`, [KEY, AUTH]);
ok(!r.error && (await q(`select count(*)::int n from push_subscriptions where user_id = '${F}'`))[0].n === 2, "an allow-listed climber can add an Apple device");
r = await as(E, `select push_subscribe('https://web.push.apple.com/QF2', $1, $2, 'iPhone')`, [KEY, AUTH]);
ok(!r.error && (await q(`select user_id from push_subscriptions where endpoint = 'https://web.push.apple.com/QF2'`))[0].user_id === E, "a device signed in as someone else is handed to whoever subscribes on it now");
r = await as(F, `select push_unsubscribe('https://fcm.googleapis.com/fcm/send/dev2')`);
ok(!r.error && (await q(`select count(*)::int n from push_subscriptions where endpoint = 'https://fcm.googleapis.com/fcm/send/dev2'`))[0].n === 1, "push_unsubscribe cannot remove another climber's device");
r = await as(E, `select push_unsubscribe('https://web.push.apple.com/QF2')`);
ok(!r.error && (await q(`select count(*)::int n from push_subscriptions where endpoint = 'https://web.push.apple.com/QF2'`))[0].n === 0, "...and removes your own");
r = await as(S, `select push_config() as c`);
ok(!r.error && r.rows[0].c.allowed === false, "push_config tells a climber off the allow-list it is not theirs yet");
r = await as(O, `select push_config() as c`);
ok(!r.error && r.rows[0].c.allowed === true, "...and tells the admin it is");

console.log(failures ? `\ncheck:push-rules FAILED: ${failures} of ${ran}` : `\ncheck:push-rules passed: ${ran} checks`);
process.exit(failures ? 1 : 0);
