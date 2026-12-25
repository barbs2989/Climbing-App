// check:profile-privacy — does the API itself keep what a climber chose to hide (0434)?
//
// Before 0434 every column of every profile was readable with the public anon key, signed out
// included: the real name whatever show_name said, photos whatever photos_public said, location,
// gender, availability, and account bookkeeping. The switches were honoured only by what the app
// rendered. 0434 moved that into column grants plus three generated "public_" columns.
//
// This replays every migration into PGlite (as check:migration-replay does) WITH Supabase's default
// grants — without them every query reads "permission denied" and nothing below would mean anything —
// then asks, as the real client roles:
//   1. signed out: the public card reads; no private column does; a hidden name and hidden photos
//      come back null / empty;
//   2. another signed-in climber: partner columns read; the hidden name does not; blocking still hides
//      the row;
//   3. the owner: my_profile() returns every column, the real name included;
//   4. EVERY select list the app sends for profiles (lib/profileCols.js, each profileCols("...")
//      literal, each embedded `profiles(...)`, each raw `.from("profiles").select("...")`) runs, as the
//      role(s) that send it, without "permission denied" — a missed reader is a broken screen;
//   5. what runs as the caller and reads profiles still works: the climber_resumes policy, an
//      is_admin()-gated policy signed out, and the climb_logs default-visibility trigger;
//   6. the SECURITY DEFINER readers that return a name read it through show_name (leaderboard run as
//      another climber; every definer returning a profile name scanned; the seven 0434 fixed pinned).
//
// Hand-run (~40s), like check:migration-replay: it needs @electric-sql/pglite.
//   npm run check:profile-privacy
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { readDbSource } from "./lib/guard-sources.mjs";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "supabase", "migrations");
let failures = 0;
const ok = (m) => console.log("  ok    " + m);
const fail = (m) => { console.log("  FAIL  " + m); failures++; };
const dead = (m) => { console.error(`check:profile-privacy FAILED — ${m}. Nothing below was checked.`); process.exit(1); };

let PGlite, ltree, pg_trgm, pgcrypto, uuid_ossp;
try {
  ({ PGlite } = await import("@electric-sql/pglite"));
  ({ ltree } = await import("@electric-sql/pglite/contrib/ltree"));
  ({ pg_trgm } = await import("@electric-sql/pglite/contrib/pg_trgm"));
  ({ pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto"));
  ({ uuid_ossp } = await import("@electric-sql/pglite/contrib/uuid_ossp"));
} catch { dead("@electric-sql/pglite is not installed (npm install)"); }

const { profileCols, PARTNER_COLS, FULL_PROFILE_COLS, PROFILE_NAME_COLS } =
  await import(pathToFileURL(path.join(ROOT, "lib", "profileCols.js")).href);

// The pre-migration stand-ins are check:migration-replay's own, read from it so the two cannot drift.
const replaySrc = fs.readFileSync(path.join(ROOT, "scripts", "check-migration-replay.mjs"), "utf8");
const preStart = replaySrc.indexOf("await db.exec(`");
if (preStart < 0) dead("could not find check:migration-replay's setup block");
const pre = replaySrc.slice(preStart + 15, replaySrc.indexOf("`);", preStart));

const db = new PGlite({ extensions: { ltree, pg_trgm, pgcrypto, uuid_ossp } });
await db.exec(pre);
// Supabase's defaults: every table, function and sequence created in public is granted to the API roles.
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
console.log(`check:profile-privacy: ${files.length} migrations replayed with Supabase's default grants.`);
// 0435 is step 2 (the column grants). If the table-level grant is still there, the grants never landed.
if ((await db.query(`select has_table_privilege('anon', 'public.profiles', 'select') as t`)).rows[0].t) dead("anon still holds table-level SELECT on profiles: 0435's column grants are missing");

// ── fixtures: A hides name and photos; B and C are other climbers; C is blocked by A ─────────────────
const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b", C = "00000000-0000-4000-8000-00000000000c";
await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${A}', 'a@example.test', '{"name":"Alice Hidden"}'),
    ('${B}', 'b@example.test', '{"name":"Bob Shown"}'),
    ('${C}', 'c@example.test', '{"name":"Cara Blocked"}');
  update profiles set username = 'alice', show_name = false, photos = '{https://x.test/a.jpg}', photos_public = false,
    photo_alts = '{"https://x.test/a.jpg":"a photo"}', location = 'Bellingham, WA', gender = 'genderqueer', pronouns = '{she_her,they_them}',
    terms_accepted_version = 'v9', discoverable = true, resume_public = true where id = '${A}';
  update profiles set username = 'bob', show_name = true, photos = '{https://x.test/b.jpg}', photos_public = true where id = '${B}';
  update profiles set username = 'cara' where id = '${C}';
  insert into blocked_users (blocker, blocked) values ('${A}', '${C}');
`);

// Run `sql` as a client role with a JWT subject (null = signed out). Resolves { rows } or { error }.
async function as(role, uid, sql, params = []) {
  try {
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true)", [uid || "", role]);
    await db.exec(`set local role ${role}`);
    const r = await db.query(sql, params);
    await db.exec("rollback");
    return { rows: r.rows };
  } catch (e) {
    await db.exec("rollback").catch(() => {});
    return { error: e.message };
  }
}
// A PostgREST select list ("a,b:c") as SQL ("a, c as b").
const sqlCols = (list) => list.split(",").map((c) => c.trim()).filter(Boolean).map((c) => {
  const [alias, col] = c.includes(":") ? c.split(":") : [c, c];
  return col === alias ? `"${col}"` : `"${col}" as "${alias}"`;
}).join(", ");

// ── 1. signed out ────────────────────────────────────────────────────────────────────────────────────
{
  const card = await as("anon", null, `select ${sqlCols(profileCols(FULL_PROFILE_COLS, false))} from profiles where id = $1`, [A]);
  if (card.error) fail(`signed out, the public card does not read: ${card.error}`);
  else if (card.rows[0]?.name !== null) fail(`signed out, a hidden name came back: ${JSON.stringify(card.rows[0]?.name)}`);
  else if ((card.rows[0]?.photos || []).length) fail("signed out, hidden photos came back");
  else ok("signed out: the public card reads, with a hidden name null and hidden photos empty");
  const shown = await as("anon", null, `select public_name, public_photos from profiles where id = $1`, [B]);
  if (shown.rows?.[0]?.public_name !== "Bob Shown" || !(shown.rows?.[0]?.public_photos || []).length) fail(`signed out, a SHOWN name/photos did not come back: ${JSON.stringify(shown)}`);
  else ok("signed out: a name and photos the climber shows do come back");
  for (const col of ["name", "photos", "photo_alts", "location", "gender", "pronouns", "availability", "avail_week", "free_until", "climb_grades",
    "hiking_speed_ft_hr", "discoverable", "account_type", "primary_account_id", "terms_accepted_version", "terms_accepted_at",
    "pinned_states", "requests_from", "crew_invites_from", "mutuals_visible", "trip_reports_default", "cert_expiry", "certifications"]) {
    const r = await as("anon", null, `select "${col}" from profiles limit 1`);
    if (!r.error) fail(`signed out can read profiles.${col}`);
  }
  ok("signed out: none of the 22 private / signed-in-only columns is readable");
  const star = await as("anon", null, `select * from profiles limit 1`);
  if (!star.error) fail("signed out, select * on profiles still works"); else ok("signed out: select * is refused");
  const filt = await as("anon", null, `select id from profiles where name ilike '%Alice%'`);
  if (!filt.error) fail("signed out can FILTER on the hidden name"); else ok("signed out: filtering on the raw name is refused too");
  const rpc = await as("anon", null, `select * from my_profile()`);
  if (!rpc.error) fail("signed out can call my_profile()"); else ok("signed out: my_profile() is not callable");
}

// ── 2. another signed-in climber ─────────────────────────────────────────────────────────────────────
{
  const r = await as("authenticated", B, `select ${sqlCols(profileCols(FULL_PROFILE_COLS, true))} from profiles where id = $1`, [A]);
  if (r.error) fail(`B cannot read A's profile card: ${r.error}`);
  else {
    const p = r.rows[0];
    if (p.name !== null) fail(`B reads A's hidden name: ${p.name}`);
    else if ((p.photos || []).length || p.photo_alts !== null) fail("B reads A's hidden photos");
    else if (p.location !== "Bellingham, WA" || p.gender !== "genderqueer" || (p.pronouns || []).join() !== "she_her,they_them") fail("B cannot read A's partner-matching columns");
    else ok("B (signed in): A's hidden name and photos are null/empty; partner columns (location, gender, pronouns) read");
  }
  for (const col of ["name", "photos", "photo_alts", "terms_accepted_version", "pinned_states", "requests_from", "crew_invites_from", "mutuals_visible", "trip_reports_default", "account_type", "primary_account_id"]) {
    const x = await as("authenticated", B, `select "${col}" from profiles where id = $1`, [A]);
    if (!x.error) fail(`B can read A's ${col}`);
  }
  ok("B (signed in): none of the 11 owner-only columns is readable");
  const blocked = await as("authenticated", C, `select id from profiles where id = $1`, [A]);
  if (blocked.error || blocked.rows.length) fail(`C, blocked by A, still reads A's row: ${JSON.stringify(blocked)}`);
  else ok("C (blocked by A): A's row is still hidden");
}

// ── 3. the owner ─────────────────────────────────────────────────────────────────────────────────────
{
  const r = await as("authenticated", A, `select * from my_profile()`);
  const p = r.rows?.[0];
  if (r.error || !p) fail(`A cannot read their own row through my_profile(): ${r.error || "no row"}`);
  else if (p.name !== "Alice Hidden" || p.terms_accepted_version !== "v9" || !(p.photos || []).length || p.photo_alts === null || p.requests_from == null)
    fail(`my_profile() is missing A's own private columns: ${JSON.stringify(p).slice(0, 300)}`);
  else ok(`A: my_profile() returns the full own row (${Object.keys(p).length} columns, the real name included)`);
  const onlyMine = await as("authenticated", A, `select count(*)::int n from my_profile()`);
  if (onlyMine.rows?.[0]?.n !== 1) fail("my_profile() returned more than the caller's row");
  const upd = await as("authenticated", A, `update profiles set photo_alts = '{}'::jsonb, terms_accepted_version = 'v10' where id = $1 returning id`, [A]);
  if (upd.error || upd.rows.length !== 1) fail(`A cannot update their own row returning id: ${upd.error}`);
  else ok("A: updating the own row (returning id) works");
  const upd2 = await as("authenticated", A, `update profiles set discoverable = true where id = $1 returning id, discoverable`, [A]);
  if (upd2.error) fail(`setDiscoverable's returning list is refused: ${upd2.error}`); else ok("A: setDiscoverable / setPhotosPublic returning lists work");
  const other = await as("authenticated", B, `update profiles set bio = 'x' where id = $1 returning id`, [A]);
  if (!other.error && other.rows.length) fail("B can update A's row");
}

// ── 4. every select list the app sends ───────────────────────────────────────────────────────────────
{
  const srcFiles = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!["node_modules", "dist", ".git"].includes(e.name)) walk(path.join(d, e.name)); }
    else if (/\.(jsx?|tsx?)$/.test(e.name)) srcFiles.push(path.join(d, e.name));
  } };
  walk(path.join(ROOT, "lib")); walk(path.join(ROOT, "src"));
  for (const f of fs.readdirSync(ROOT)) if (/\.jsx$/.test(f)) srcFiles.push(path.join(ROOT, f));

  const lists = new Map(); // list -> { anonToo, where }
  const add = (list, anonToo, where) => { const k = list.replace(/\s+/g, ""); if (!lists.has(k)) lists.set(k, { anonToo, where }); else if (anonToo) lists.get(k).anonToo = true; };
  add(profileCols(PARTNER_COLS, true), false, "PARTNER_COLS signed in");
  add(profileCols(PARTNER_COLS, false), true, "PARTNER_COLS signed out");
  add(profileCols(FULL_PROFILE_COLS, true), false, "FULL_PROFILE_COLS signed in");
  add(profileCols(FULL_PROFILE_COLS, false), true, "FULL_PROFILE_COLS signed out");
  add(PROFILE_NAME_COLS, true, "PROFILE_NAME_COLS");
  let rawStar = 0;
  for (const f of srcFiles) {
    const s = fs.readFileSync(f, "utf8"), rel = path.relative(ROOT, f);
    for (const m of s.matchAll(/profileCols\("([^"]+)"/g)) { add(profileCols(m[1], true), false, rel); add(profileCols(m[1], false), true, rel); }
    // embeds: `profiles(...)` inside a select string, from any table (guide listings, reviews and comments are public)
    for (const m of s.matchAll(/[^_a-z]profiles\(([a-z_:, ]+)\)/g)) add(m[1], true, rel + " (embed)");
    // raw selects on the table itself: own-row reads by a signed-in climber
    for (const m of s.matchAll(/from\("profiles"\)\s*\.select\("([^"]*)"/g)) {
      if (m[1].trim() === "*" || m[1].trim() === "") { rawStar++; fail(`${rel}: .from("profiles").select("${m[1]}") — select * is refused for every client role since 0434`); }
      else add(m[1], false, rel + " (raw)");
    }
  }
  let n = 0; const before = failures;
  for (const [list, { anonToo, where }] of lists) {
    for (const [role, uid] of anonToo ? [["authenticated", B], ["anon", null]] : [["authenticated", B]]) {
      const r = await as(role, uid, `select ${sqlCols(list)} from profiles limit 1`);
      n++;
      if (r.error) fail(`${where}: "${list}" as ${role}: ${r.error}`);
    }
  }
  if (!rawStar) ok(`no client reads profiles with select *`);
  if (failures === before) ok(`${lists.size} distinct app select lists, ${n} role runs: none is refused`);
  // the two search filters
  const s1 = await as("authenticated", B, `select id from profiles where public_name ilike '%Bob%' or username ilike '%ali%'`);
  const s2 = await as("authenticated", B, `select id from profiles where discoverable = true`);
  if (s1.error || s2.error) fail(`a search filter is refused: ${s1.error || s2.error}`);
  else if (s1.rows.length !== 2) fail(`name/handle search found ${s1.rows.length} of 2`);
  else ok("the search filters (public_name / username ilike, discoverable = true) work");
  const hiddenSearch = await as("authenticated", B, `select id from profiles where public_name ilike '%Alice%'`);
  if (hiddenSearch.error || hiddenSearch.rows.length) fail("a hidden real name is still searchable"); else ok("a hidden real name does not match a name search");
}

// ── 5. what runs as the caller and reads profiles ────────────────────────────────────────────────────
{
  const res = await as("anon", null, `select count(*) from climber_resumes`);
  if (res.error) fail(`the climber_resumes policy fails signed out: ${res.error}`); else ok("climber_resumes policy (reads resume_public) works signed out");
  const adm = await as("anon", null, `select count(*) from app_feedback`);
  if (adm.error) fail(`an is_admin()-gated read fails signed out: ${adm.error}`); else ok("is_admin()-gated policies still evaluate signed out");
  // climb_logs_default_visibility reads trip_reports_default, which no client may read any more.
  await db.exec(`update profiles set trip_reports_default = 'friends' where id = '${A}'`);
  const cols = (await db.query(`select column_name, is_nullable, column_default from information_schema.columns
     where table_schema = 'public' and table_name = 'climb_logs'`)).rows;
  const needs = cols.filter((c) => c.is_nullable === "NO" && c.column_default == null && !["user_id", "id"].includes(c.column_name));
  const vals = { user_id: `'${A}'` };
  for (const c of needs) vals[c.column_name] = c.column_name === "route_id" ? "'r1'" : c.column_name === "date_climbed" ? "current_date" : "'x'";
  const ins = await as("authenticated", A, `insert into climb_logs (${Object.keys(vals).join(", ")}) values (${Object.values(vals).join(", ")}) returning trip_report_visibility`);
  if (ins.error && /permission denied for table profiles|column .* of relation profiles/.test(ins.error)) fail(`logging a climb now fails on profiles: ${ins.error}`);
  else if (ins.error) console.log(`  note  the climb_logs insert could not be staged here (${ins.error.split("\n")[0]}); the trigger is checked directly below`);
  else if (ins.rows[0].trip_report_visibility !== "friends") fail(`a new log got ${ins.rows[0].trip_report_visibility}, not the climber's default`);
  else ok("logging a climb as the climber takes their trip_reports_default (the trigger reads it as definer)");
  const def = (await db.query(`select prosecdef from pg_proc where proname = 'climb_logs_default_visibility'`)).rows[0];
  if (!def?.prosecdef) fail("climb_logs_default_visibility is not SECURITY DEFINER, so it cannot read trip_reports_default as the caller");
}

// ── 6. SECURITY DEFINER readers that return another climber's name ───────────────────────────────────
{
  const lb = await as("authenticated", B, `select user_id, name from leaderboard('overall')`);
  if (lb.error) fail(`leaderboard('overall') fails: ${lb.error}`);
  else {
    const a = lb.rows.find((r) => r.user_id === A), b = lb.rows.find((r) => r.user_id === B);
    if (a && a.name !== null) fail(`leaderboard hands B A's hidden name: ${a.name}`);
    else if (b && b.name !== "Bob Shown") fail("leaderboard no longer returns the caller's own name");
    else ok(`leaderboard: ${a ? "A's hidden name is null" : "A is not on the board here"}${b ? ", the caller's own name is returned" : ""}`);
  }
  // Every definer function that returns a name-like column and reads profiles must read it through the switch.
  const fns = (await db.query(`select p.proname, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef and p.prosrc ~* '\\mprofiles\\M'
       and pg_get_function_result(p.oid) ~* '\\m(name|author_name)\\M text'`)).rows;
  const ADMIN_ONLY = new Set(["accessibility_report_queue", "app_feedback_queue"]);
  let bad = 0;
  for (const f of fns) {
    if (ADMIN_ONLY.has(f.proname)) continue;
    // a raw `<alias>.name` read from a profiles alias, not guarded by show_name in the same expression
    const aliases = [...f.prosrc.matchAll(/\bprofiles\s+(?:as\s+)?([a-z]+)\b/gi)].map((m) => m[1]).filter((x) => !/^(on|where|join|left|using)$/i.test(x));
    for (const al of new Set(aliases)) {
      for (const m of f.prosrc.matchAll(new RegExp(`(.{0,40})\\b${al}\\.name\\b`, "g"))) {
        if (!/show_name/.test(m[1])) { bad++; fail(`${f.proname} returns ${al}.name without show_name`); }
      }
    }
  }
  // The partner functions return a CTE built from `p.*`, which the alias rule above cannot follow, so
  // the seven 0434 re-created are pinned by name: each must still read the name through the switch.
  const FIXED = ["log_tags_for_me", "partners_near", "partners_by_objective", "partners_for_my_areas", "partners_in_area", "crag_regular", "leaderboard"];
  for (const name of FIXED) {
    const f = fns.find((x) => x.proname === name);
    if (!f) { bad++; fail(`${name} no longer exists or no longer returns a name — re-check what replaced it`); continue; }
    if (!/\.public_name\b|show_name or p\.id = me then p\.name/.test(f.prosrc)) { bad++; fail(`${name} returns the raw name again (0434 read it through show_name)`); }
  }
  if (!bad) ok(`${fns.length} definer functions return a name from profiles; none reads the raw name without show_name`);
}

// ── 7. climb_logs signed out: every column but WHO they climbed with (0501) ─────────────────────────
// 0501 revoked anon's table-level SELECT on climb_logs and granted back every column except
// `partners` by name. So a column ADDED later is unreadable signed out until its migration grants it,
// and the app's trip-report reads (route page, a shared ?report= link) name it -- a guest would get an
// error instead of the reports. This section fails on that, and on partners becoming readable again.
{
  const logCols = (await db.query(`select column_name from information_schema.columns
     where table_schema = 'public' and table_name = 'climb_logs' order by ordinal_position`)).rows.map((r) => r.column_name);
  if (!logCols.includes("partners")) fail("climb_logs has no partners column any more: re-read 0501 and this section");
  const ungranted = [];
  for (const c of logCols) {
    const p = (await db.query(`select has_column_privilege('anon', 'public.climb_logs', $1, 'select') as p`, [c])).rows[0].p;
    if (c === "partners" ? p : !p) ungranted.push(c);
  }
  if (ungranted.includes("partners")) fail("signed out can read climb_logs.partners (who a climber climbed with) — 0501 is undone");
  const missing = ungranted.filter((c) => c !== "partners");
  if (missing.length) fail(`climb_logs column(s) not granted to anon: ${missing.join(", ")} — a migration adding a climb_logs column must \`grant select (<col>) on public.climb_logs to anon\` (0501), or guests' trip reports fail`);
  if (!ungranted.length) ok(`signed out: all ${logCols.length - 1} climb_logs columns but partners are readable, partners is not`);
  const star = await as("anon", null, `select * from climb_logs limit 1`);
  if (!star.error) fail("signed out, select * on climb_logs works — partners comes with it"); else ok("signed out: select * on climb_logs is refused");

  const db_js = readDbSource(ROOT);
  const base = (db_js.match(/const TRIP_REPORT_COLS = "([^"]+)"/) || [])[1];
  const extra = (db_js.match(/TRIP_REPORT_COLS \+ "([^"]+)"/) || [])[1];
  if (!base) fail("lib/db.js: TRIP_REPORT_COLS not found — this section can no longer test the trip-report reads");
  const lists = new Map(), ownLists = new Map();
  if (base) { lists.set("route_id, " + base, "TRIP_REPORT_COLS"); if (extra) lists.set("route_id, " + base + extra, "TRIP_REPORT_COLS + 0121 columns"); }
  const srcFiles = [path.join(ROOT, "lib", "db.js")];
  for (const f of fs.readdirSync(ROOT)) if (/\.jsx$/.test(f)) srcFiles.push(path.join(ROOT, f));
  for (const f of srcFiles) {
    // lib/db.js is a re-export list since 2026-11-25: its code is read as one text (lib/db-*.js joined).
    const rel = path.relative(ROOT, f), s = rel === path.join("lib", "db.js") ? readDbSource(ROOT) : fs.readFileSync(f, "utf8");
    for (const m of s.matchAll(/from\("climb_logs"\)\s*\.select\("([^"]*)"/g)) {
      if (/^\s*\*?\s*$/.test(m[1])) { fail(`${rel}: .from("climb_logs").select("${m[1]}") — select * is refused signed out since 0501; name the columns`); continue; }
      // `partners` is the author's own: ONE reader may name it, useMyLogs (your own logs, keyed on
      // your id, enabled only signed in), which App hydrates `logs` from and the edit form fills
      // from. Anywhere else, naming it is a list a guest would be refused. That one list is run
      // signed in below, as its author would; anon is still proven refused partners above.
      const cols = m[1].split(",").map((x) => x.trim());
      if (cols.includes("partners")) {
        const fnAt = s.lastIndexOf("export function ", m.index);
        const fn = (s.slice(fnAt, fnAt + 60).match(/export function (\w+)/) || [])[1];
        if (rel !== path.join("lib", "db.js") || fn !== "useMyLogs") fail(`${rel}: a climb_logs select naming partners outside useMyLogs (${fn || "?"}) — partners is refused signed out since 0501`);
        else if (!/\.eq\("user_id", userId\)/.test(s.slice(m.index, m.index + m[0].length + 200))) fail("useMyLogs names partners but no longer reads only .eq(\"user_id\", userId) — it must stay the climber's OWN logs");
        else ownLists.set(m[1], rel + " useMyLogs (own logs, signed in)");
        continue;
      }
      if (!lists.has(m[1])) lists.set(m[1], rel);
    }
  }
  const before = failures;
  for (const [list, where] of lists) {
    const r = await as("anon", null, `select ${sqlCols(list)} from climb_logs limit 1`);
    if (r.error) fail(`${where}: "${list.slice(0, 80)}…" signed out: ${r.error}`);
  }
  for (const [list, where] of ownLists) {
    const r = await as("authenticated", A, `select ${sqlCols(list)} from climb_logs where user_id = auth.uid() limit 1`);
    if (r.error) fail(`${where}: "${list.slice(0, 80)}…" signed in as the author: ${r.error}`);
    else ok(`${where} runs signed in (it names partners, the author's own)`);
  }
  if (failures === before) ok(`${lists.size} app climb_logs select lists run signed out`);
}

// ── 8. every function a GUEST can call that reads climb_logs AS THE CALLER still runs (0540) ────────
// 0501 took climb_logs.partners from anon. state_trip_reports was SECURITY INVOKER and read `l.*`, so
// every signed-out call was refused, and the nightly offline state files (built with the anon key)
// published 0 of 61 states for three nights before anyone saw it. Each SECURITY INVOKER read-only
// function anon may execute whose body names climb_logs is called here as anon with NULL arguments:
// nothing matches, but Postgres checks column privileges before it reads a row, so a whole-row or
// a hidden-column read fails exactly as it does in production.
{
  const fns = (await db.query(`select p.oid::regprocedure::text as sig, p.proname, p.pronargs,
       coalesce((select string_agg(format_type(t, null), ',') from unnest(p.proargtypes) t), '') as args
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and not p.prosecdef and p.prokind = 'f' and p.provolatile in ('s', 'i')
      and p.prosrc ~* 'climb_logs' and has_function_privilege('anon', p.oid, 'execute')`)).rows;
  const before = failures;
  for (const f of fns) {
    const nulls = f.args ? f.args.split(",").map((t) => `null::${t}`).join(", ") : "";
    const r = await as("anon", null, `select * from public.${f.proname}(${nulls}) limit 1`);
    if (r.error && /permission denied/i.test(r.error)) fail(`${f.sig} signed out: ${r.error} — a SECURITY INVOKER reader must name only columns anon holds (0540 did this for state_trip_reports)`);
  }
  if (!fns.some((f) => f.proname === "state_trip_reports")) fail("state_trip_reports is no longer an invoker read-only function anon can call — the nightly offline build calls it with the anon key; re-read 0540");
  if (failures === before) ok(`${fns.length} invoker function(s) a guest can call that read climb_logs run signed out`);
}

// ── 9. objectives: readable by their owner alone; everybody else gets a COUNT (0615) ──────────────
// 0031 let every reader, signed out included, list who wants which climb, past the Discoverable
// switch and a block. 0615 dropped that policy and put the "N want this" figure behind
// objective_counts(). A stored function that reads objectives as the CALLER would now see only the
// caller's rows and report everyone else as wanting nothing, so none may be SECURITY INVOKER.
{
  await db.exec(`insert into objectives (user_id, route_id) values ('${A}', 'priv_r1'), ('${B}', 'priv_r1'), ('${B}', 'priv_r2')`);
  const anon = await as("anon", null, `select user_id from objectives`);
  if (anon.error || anon.rows.length) fail(`signed out can list objectives: ${anon.error || anon.rows.length + " row(s)"} — 0615 is undone`);
  else ok("signed out: no objective row is readable");
  const other = await as("authenticated", A, `select user_id, route_id from objectives order by route_id`);
  if (other.error || other.rows.length !== 1 || other.rows[0].user_id !== A) fail(`signed in, a climber reads objectives that are not their own: ${JSON.stringify(other.error || other.rows)}`);
  else ok("signed in: a climber reads their own objectives and nobody else's");
  const blocked = await as("authenticated", C, `select 1 from objectives where user_id = '${A}'`);
  if (blocked.error || blocked.rows.length) fail("a climber A blocked can still read A's objectives from the table");
  else ok("a blocked climber cannot read the blocker's objectives from the table");
  const beforeCounts = failures;
  for (const [role, uid] of [["anon", null], ["authenticated", C]]) {
    const n = await as(role, uid, `select route_id, n from objective_counts(array['priv_r1', 'priv_r2', 'priv_none']) order by route_id`);
    if (n.error || JSON.stringify(n.rows) !== JSON.stringify([{ route_id: "priv_r1", n: 2 }, { route_id: "priv_r2", n: 1 }])) fail(`objective_counts as ${role} did not count every climber: ${JSON.stringify(n.error || n.rows)}`);
  }
  if (failures === beforeCounts) ok("objective_counts returns the whole count, signed in and signed out, and names nobody");
  const write = await as("authenticated", C, `insert into objectives (user_id, route_id) values ('${A}', 'priv_r3')`);
  if (!write.error) fail("a climber can save an objective onto ANOTHER climber's account");
  else ok("a climber cannot save an objective for somebody else");
  const inv = (await db.query(`select p.oid::regprocedure::text as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and not p.prosecdef and p.prokind = 'f' and p.prosrc ~* '\\mobjectives\\M'`)).rows;
  if (inv.length) fail(`SECURITY INVOKER function(s) read objectives and so see only the caller's rows: ${inv.map((r) => r.sig).join(", ")}`);
  else ok("no stored function reads objectives as the caller");
  // A PROFILE's Objectives tab (second audit, 2026-12-09). FullProfile read the table directly for the
  // climber being viewed, and 0615 as first written would have emptied that tab for everybody as a 200
  // with no rows. objectives_of_user() is its door. Here A (discoverable, has blocked C) and B hold
  // objectives: priv_r1 for A, priv_r1 + priv_r2 for B.
  {
    const beforeProfile = failures;
    const of = async (role, uid, who) => { const r = await as(role, uid, `select route_id from objectives_of_user($1) order by 1`, [who]); return r.error ? "ERROR " + r.error.split("\n")[0] : r.rows.map((x) => x.route_id).join(","); };
    await db.exec(`update profiles set discoverable = true where id = '${A}'; update profiles set discoverable = false where id = '${B}'`);
    if ((await of("authenticated", B, A)) !== "priv_r1") fail(`a discoverable climber's profile does not list their objectives to another climber: "${await of("authenticated", B, A)}"`);
    // The Privacy Policy says SIGNED-IN climbers see them, so a guest is refused (0685), not handed an empty list.
    if (!(await of("anon", null, A)).startsWith("ERROR")) fail(`signed out, a climber's objectives are readable: "${await of("anon", null, A)}"`);
    if ((await of("authenticated", C, A)) !== "") fail(`a climber A blocked reads A's objectives through objectives_of_user: "${await of("authenticated", C, A)}"`);
    if ((await of("authenticated", A, B)) !== "") fail(`a NON-discoverable stranger's objectives are listed: "${await of("authenticated", A, B)}"`);
    if ((await of("authenticated", B, B)) !== "priv_r1,priv_r2") fail(`a climber does not get their own objectives from objectives_of_user: "${await of("authenticated", B, B)}"`);
    await db.exec(`insert into connections (requester, addressee, status) values ('${A}', '${B}', 'accepted')`);
    if ((await of("authenticated", A, B)) !== "priv_r1,priv_r2") fail(`a FRIEND who is not discoverable does not list their objectives to their friend: "${await of("authenticated", A, B)}"`);
    await db.exec(`delete from connections where requester = '${A}' and addressee = '${B}'`);
    // ...and no screen reads the table for somebody else again: useMyObjectives is the OWNER's read.
    const others = [];
    const walk = (dir) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); if (f.isDirectory()) { if (!/node_modules|dist|\.git/.test(f.name)) walk(p); } else if (/\.(jsx?|tsx?)$/.test(f.name)) { const s = fs.readFileSync(p, "utf8"); for (const m of s.matchAll(/useMy(?:Objectives|ObjectiveSavedAt)\(([^)]*)\)/g)) if (!/^\s*(uid|userId)\s*$/.test(m[1])) others.push(`${path.relative(ROOT, p)}: ${m[0]}`); } } };
    for (const d of ["src", "lib"]) walk(path.join(ROOT, d));
    for (const f of ["ClimbMatch.jsx", "ClimbMatchCore.jsx", "RouteDetail.jsx", "EnrichmentPanels.jsx"]) { const s = fs.readFileSync(path.join(ROOT, f), "utf8"); for (const m of s.matchAll(/useMy(?:Objectives|ObjectiveSavedAt)\(([^)]*)\)/g)) if (!/^\s*(uid|userId)\s*$/.test(m[1])) others.push(`${f}: ${m[0]}`); }
    if (others.length) fail(`the OWNER's objectives read is called for somebody else, which RLS answers with nothing: ${others.join("; ")} — use useObjectivesOfUser`);
    if (failures === beforeProfile) ok("a profile lists another climber's objectives only when they are discoverable or a friend and have not blocked the reader; no screen reads the table for somebody else");
  }
  await db.exec(`delete from objectives where route_id like 'priv_%'`);
}

// ── 10. a LOGGED objective is done: nobody is told its owner still wants it (0644) ────────────────
// An objective acts for its owner (partner search, counts, alerts) until they log a COMPLETED climb
// of it; a bail keeps it live, Still want it revives it, and a log older than the save never ends
// it. private.objective_live() is the one test, and every stored function that reads objectives for
// somebody other than their owner must call it, or that surface goes on saying a climber wants a
// route they finished.
{
  const before = failures;
  const cols = (await db.query(`select column_name, is_nullable, column_default from information_schema.columns
     where table_schema = 'public' and table_name = 'climb_logs'`)).rows;
  const needs = cols.filter((c) => c.is_nullable === "NO" && c.column_default == null && !["user_id", "id", "route_id", "date_climbed"].includes(c.column_name));
  const log = async (who, route, tick, at) => db.exec(`insert into climb_logs (user_id, route_id, date_climbed, tick_type, created_at${needs.map((c) => ", " + c.column_name).join("")})
     values ('${who}', '${route}', current_date, ${tick ? `'${tick}'` : "null"}, ${at}${needs.map(() => ", 'x'").join("")})`);
  const count = async (route) => { const r = await as("anon", null, `select n from objective_counts(array['${route}'])`); return r.error ? r.error : (r.rows[0]?.n ?? 0); };
  const done = async (who) => { const r = await as("authenticated", who, `select d from my_done_objectives() d order by 1`); return r.error ? r.error : r.rows.map((x) => x.d).join(","); };
  await db.exec(`insert into objectives (user_id, route_id, created_at) values
    ('${A}', 'done_r1', now() - interval '10 days'), ('${B}', 'done_r1', now() - interval '10 days'),
    ('${A}', 'done_r2', now() - interval '10 days'), ('${A}', 'done_r3', now() - interval '10 days')`);
  if ((await count("done_r1")) !== 2) fail(`before any log, done_r1 should count 2 climbers: ${await count("done_r1")}`);
  await log(A, "done_r1", "Summit", "now() - interval '2 days'");
  await log(A, "done_r2", "Turned around", "now() - interval '2 days'");
  await log(A, "done_r3", "Summit", "now() - interval '30 days'");
  if ((await count("done_r1")) !== 1) fail(`A summited done_r1 and still counts as wanting it: ${await count("done_r1")}`);
  if ((await count("done_r2")) !== 1) fail(`A turned around on done_r2 and no longer counts as wanting it: ${await count("done_r2")}`);
  if ((await count("done_r3")) !== 1) fail(`a log OLDER than the save ended done_r3: ${await count("done_r3")}`);
  if ((await done(A)) !== "done_r1") fail(`my_done_objectives for A should be done_r1 alone: ${await done(A)}`);
  if ((await done(B)) !== "") fail(`B logged nothing and has done objectives: ${await done(B)}`);
  const anonDone = await as("anon", null, `select * from my_done_objectives()`);
  if (!anonDone.error) fail("signed out can call my_done_objectives()");
  // THE READERS THEMSELVES, RUN (second audit, 2026-12-09). The census further down proves each one
  // CONTAINS the test; that is presence, not behaviour. Here done_r1 is a real alpine route, A and B
  // are discoverable, and B (who still wants it) asks each surface about A, done and then revived.
  // A check that could pass with A absent for some other reason is useless, so every one is asked
  // twice: A must be MISSING while done and PRESENT once Still want it is tapped.
  const stageArea = (await db.query(`select id from areas limit 1`)).rows[0];
  let staged = false;
  try {
    await db.query(`insert into routes (id, name, discipline${stageArea ? ", area_id" : ""}) values ('done_r1', 'Done Route', 'alpine'${stageArea ? ", $1" : ""})`, stageArea ? [stageArea.id] : []);
    await db.exec(`update profiles set discoverable = true where id in ('${A}', '${B}')`);
    await db.exec(`insert into climb_logs (user_id, route_id, date_climbed, tick_type, trip_report_visibility, created_at${needs.map((c) => ", " + c.column_name).join("")})
      values ('${B}', 'done_r1', current_date, 'Attempt', 'private', now() - interval '1 day'${needs.map(() => ", 'x'").join("")})`);
    staged = !!stageArea;
  } catch (e) { fail(`the reader checks could not be staged (a real route for done_r1): ${e.message.split("\n")[0]}`); }
  const readersSay = async (when, wantA) => {
    if (!staged) return;
    const has = (r, col = "user_id") => !r.error && r.rows.some((x) => x[col] === A);
    const mo = await as("authenticated", B, `select user_id, route_id from match_objectives_of_users(array['${A}']::uuid[]) where route_id = 'done_r1'`);
    if (mo.error) fail(`match_objectives_of_users (${when}): ${mo.error}`);
    else if (has(mo) !== wantA) fail(`match_objectives_of_users ${when}: A's done_r1 is ${has(mo) ? "returned" : "missing"}, expected ${wantA ? "returned" : "missing"} — the match % reads this`);
    const pb = await as("authenticated", B, `select id from partners_by_objective(p_route_ids => array['done_r1'])`);
    if (pb.error) fail(`partners_by_objective (${when}): ${pb.error.split("\n")[0]}`);
    else if (has(pb, "id") !== wantA) fail(`partners_by_objective ${when}: A is ${has(pb, "id") ? "offered" : "not offered"} as wanting done_r1, expected ${wantA ? "offered" : "not offered"}`);
    const prof = await as("authenticated", B, `select route_id from objectives_of_user('${A}') where route_id = 'done_r1'`);
    if (prof.error) fail(`objectives_of_user (${when}): ${prof.error.split("\n")[0]}`);
    else if ((prof.rows.length > 0) !== wantA) fail(`objectives_of_user ${when}: A's profile ${prof.rows.length ? "lists" : "does not list"} done_r1 to another climber, expected ${wantA ? "listed" : "not listed"}`);
    const own = await as("authenticated", A, `select route_id from objectives_of_user('${A}') where route_id = 'done_r1'`);
    if (own.error || own.rows.length !== 1) fail(`objectives_of_user ${when}: A's OWN list lost done_r1 (${own.error || own.rows.length + " rows"}) — a done objective stays in its owner's list`);
    const rs = await db.query(`select (route_stats('done_r1') ->> 'objectives')::int as n`);
    if (rs.rows[0].n !== (wantA ? 2 : 1)) fail(`route_stats ${when}: 'objectives' is ${rs.rows[0].n}, expected ${wantA ? 2 : 1}`);
    const pl = await as("authenticated", A, `select route_id from objective_private_logs(30) where route_id = 'done_r1'`);
    if (pl.error) fail(`objective_private_logs (${when}): ${pl.error.split("\n")[0]}`);
    else if ((pl.rows.length > 0) !== wantA) fail(`objective_private_logs ${when}: A ${pl.rows.length ? "is" : "is not"} told somebody climbed done_r1, expected ${wantA ? "told" : "not told"}`);
  };
  await readersSay("while A's objective is done", false);
  // Still want it: only your own objective, and it comes back to life.
  try {
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', 'authenticated', true)", [B]);
    await db.exec("set local role authenticated");
    const r = await db.query(`select revive_objective('done_r2') as ok`);
    if (r.rows[0].ok !== false) fail("revive_objective answered true for a climb that is not the caller's objective");
    await db.exec("reset role"); await db.exec("commit");
    await db.exec("begin");
    await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', 'authenticated', true)", [A]);
    await db.exec("set local role authenticated");
    const r2 = await db.query(`select revive_objective('done_r1') as ok`);
    if (r2.rows[0].ok !== true) fail("revive_objective did not revive the caller's own objective");
    await db.exec("reset role"); await db.exec("commit");
  } catch (e) { await db.exec("rollback").catch(() => {}); fail(`revive_objective could not be driven: ${e.message}`); }
  if ((await count("done_r1")) !== 2) fail(`after Still want it, A should count for done_r1 again: ${await count("done_r1")}`);
  if ((await done(A)) !== "") fail(`after Still want it, A has a done objective: ${await done(A)}`);
  await readersSay("after Still want it", true);
  await log(A, "done_r1", "Summit", "now() + interval '1 minute'");
  if ((await done(A)) !== "done_r1") fail(`a completed log made AFTER Still want it did not end the objective again: ${await done(A)}`);
  // A SCOUT report is not a climb (code review, 2026-12-09): no tick and no stars is an older
  // conditions-only report (lib/tripReportRow.js isScoutRow). It must not end an objective; the same
  // row WITH stars is a starred climb whose tick was never picked, and does.
  {
    const scout = async (route, stars) => db.exec(`insert into climb_logs (user_id, route_id, date_climbed, tick_type, stars, created_at${needs.map((c) => ", " + c.column_name).join("")})
       values ('${A}', '${route}', current_date, null, ${stars}, now() - interval '1 day'${needs.map(() => ", 'x'").join("")})`);
    await db.exec(`insert into objectives (user_id, route_id, created_at) values ('${A}', 'done_r4', now() - interval '10 days'), ('${A}', 'done_r5', now() - interval '10 days')`);
    await scout("done_r4", "null");
    await scout("done_r5", "4");
    if ((await count("done_r4")) !== 1) fail(`a scout report (no tick, no stars) ended the objective done_r4: counted ${await count("done_r4")}`);
    if ((await count("done_r5")) !== 0) fail(`a starred log with no tick did not end the objective done_r5: counted ${await count("done_r5")}`);
  }
  // Structural: every function that reads objectives for others asks the one test.
  const OWN_LIST = ["objective_live", "my_done_objectives", "revive_objective", "push_fire_alert"]; // the test itself, its two callers on the owner's own rows, and a function that only names the 'objectives' switch
  const readers = (await db.query(`select p.proname, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prokind = 'f' and p.prosrc ~* '(from|join)\\s+(public\\.)?objectives\\M'`)).rows;
  const blind = readers.filter((f) => !OWN_LIST.includes(f.proname) && !/private\.objective_live\(/.test(f.prosrc));
  if (blind.length) fail(`function(s) read objectives without private.objective_live(), so a climbed objective still counts there: ${blind.map((f) => f.proname).join(", ")}`);
  if (readers.length < 7) fail(`only ${readers.length} function(s) read objectives; 0644 rewrote 7 — re-read this section's census`);
  if (failures === before) ok(`a logged objective is done, a bail or an older log is not, Still want it revives it; all ${readers.length} readers ask objective_live()`);
  await db.exec(`delete from climb_logs where route_id like 'done_%'; delete from objectives where route_id like 'done_%'; delete from routes where id = 'done_r1'`);
}

// ── 11. a hazard vote and a difficulty read never name the voter (0685) ─────────────────────────────
// Both tables were readable by anyone, voter id and time included, while the screen drew only counts.
{
  const before = failures;
  await db.exec(`insert into routes (id, name, discipline, area_id) select 'vote_r1', 'Vote Route', 'trad', min(a.id) from areas a where not exists (select 1 from areas c where c.parent_id = a.id);
    insert into hazard_votes (route_id, hazard_label, user_id, vote) values ('vote_r1', 'Loose rock', '${A}', 'still'), ('vote_r1', 'Loose rock', '${B}', 'still'), ('vote_r1', 'Loose rock', '${C}', 'gone');
    insert into route_difficulty_ratings (route_id, axis, user_id, rating) values ('vote_r1', 'technical', '${A}', 4), ('vote_r1', 'technical', '${B}', 4), ('vote_r1', 'technical', '${C}', 2);`);
  for (const t of ["hazard_votes", "route_difficulty_ratings"]) {
    const guest = await as("anon", null, `select user_id from ${t} where route_id = 'vote_r1'`);
    if (!guest.error && guest.rows.length) fail(`signed out, ${t} names ${guest.rows.length} voter(s)`);
    const other = await as("authenticated", B, `select user_id from ${t} where route_id = 'vote_r1'`);
    if (other.error || other.rows.length !== 1 || other.rows[0].user_id !== B) fail(`${t}: B should read only their own vote, got ${JSON.stringify(other)}`);
  }
  const hz = async (role, uid) => { const r = await as(role, uid, `select * from route_hazard_votes('vote_r1')`); return r.error || JSON.stringify(r.rows); };
  if ((await hz("anon", null)) !== '[{"hazard_label":"Loose rock","still":2,"gone":1,"mine":null}]') fail(`route_hazard_votes signed out: ${await hz("anon", null)}`);
  if ((await hz("authenticated", C)) !== '[{"hazard_label":"Loose rock","still":2,"gone":1,"mine":"gone"}]') fail(`route_hazard_votes as C: ${await hz("authenticated", C)}`);
  const df = async (role, uid) => { const r = await as(role, uid, `select axis, rating, n, mine from route_difficulty_votes('vote_r1') order by rating, mine`); return r.error || r.rows.map((x) => [x.axis, x.rating, x.n, x.mine].join(":")).join(" "); };
  if ((await df("anon", null)) !== "technical:2:1:false technical:4:2:false") fail(`route_difficulty_votes signed out: ${await df("anon", null)}`);
  if ((await df("authenticated", A)) !== "technical:2:1:false technical:4:1:false technical:4:1:true") fail(`route_difficulty_votes as A: ${await df("authenticated", A)}`);
  for (const [role, uid] of [["anon", null], ["authenticated", B]]) if (!(await as(role, uid, `select * from data_request_queue('open')`)).error) fail(`${role} can read every climber's data requests through data_request_queue()`);
  if (failures === before) ok("hazard votes and difficulty reads give counts to everyone, a voter's id to nobody; the data request queue refuses a non-admin");
  await db.exec(`delete from hazard_votes where route_id = 'vote_r1'; delete from route_difficulty_ratings where route_id = 'vote_r1'; delete from routes where id = 'vote_r1'`);
}

// ── 11b. who may invite you to a crew (0687): the setting and a block hold for both ways an invite arrives ──
{
  const before = failures;
  await db.exec(`insert into routes (id, name, discipline, area_id) select 'inv_r1', 'Invite Route', 'trad', min(a.id) from areas a where not exists (select 1 from areas c where c.parent_id = a.id)`);
  const mk = async (by) => (await db.query(`insert into crews (route_id, created_by) values ('inv_r1', $1) returning id`, [by])).rows[0].id;
  const byA = await mk(A), byC = await mk(C);
  const setTo = (v) => db.query(`update profiles set crew_invites_from = $1 where id = $2`, [v, B]);
  const invite = async () => { const r = await as("authenticated", A, `insert into crew_members (crew_id, user_id, status) values ($1, $2, 'invited')`, [byA, B]); return r.error || "sent"; };
  const claim = async () => { const r = await as("authenticated", B, `select claim_my_crew_email_invites() as n`); return r.error || r.rows[0].n; };
  await db.query(`insert into crew_email_invites (crew_id, email, invited_by) values ($1, 'B@example.test', $2)`, [byA, A]);
  await db.exec(`update auth.users set email_confirmed_at = now() where id = '${B}'`);
  const say = async (when, dm, n) => { const i = await invite(), c = await claim(); if (!i.includes(dm)) fail(`crew invite, ${when}: "${i}", expected "${dm}"`); if (c !== n) fail(`email crew invite, ${when}: ${c} claimed, expected ${n}`); };
  await say("set to everyone", "sent", 1);
  await setTo("friends"); await say("friends only, a stranger", "only takes crew invites from friends", 0);
  await db.exec(`insert into connections (requester, addressee, status) values ('${A}', '${B}', 'accepted')`);
  await say("friends only, a friend", "sent", 1);
  await setTo("nobody"); await say("nobody, a friend", "taking crew invites", 0);
  const ask = await as("authenticated", B, `insert into crew_members (crew_id, user_id, status) values ($1, $2, 'pending')`, [byC, B]);
  if (ask.error) fail(`a climber who takes no invites can no longer ask to join a crew: ${ask.error}`);
  await db.exec(`delete from connections where requester = '${A}' and addressee = '${B}'`);
  await setTo("everyone"); await db.exec(`insert into blocked_users (blocker, blocked) values ('${B}', '${A}')`);
  await say("a blocked climber", "cannot be added to your crew", 0);
  if (!(await as("authenticated", A, `select private.crew_invite_allowed($1, $2)`, [A, B])).error) fail("a climber can ask private.crew_invite_allowed() about anybody");
  if (failures === before) ok("crew invites: everyone / friends / nobody and a block hold for an invite in the app and by email; asking to join is untouched");
  await db.exec(`delete from blocked_users where blocker = '${B}'; delete from crews where route_id = 'inv_r1'; delete from routes where id = 'inv_r1'`);
}

// ── 11c. a photo file is only called unused when nothing points at it (0688) ────────────────────────
// The app DELETES what this answers, so a place it forgets to look is a live photo destroyed.
{
  const before = failures;
  const k = (n) => `${A}/${n}.jpg`, url = (n) => `https://x.supabase.co/storage/v1/object/public/topo-photos/${k(n)}`;
  await db.exec(`insert into routes (id, name, discipline, area_id) select 'unused_r1', 'Unused Route', 'trad', min(a.id) from areas a where not exists (select 1 from areas c where c.parent_id = a.id)`);
  const PLACES = {
    avatar: `update profiles set avatar = '${url("avatar")}' where id = '${A}'`,
    strip: `update profiles set photos = array['${url("strip")}'] where id = '${A}'`,
    log: `insert into climb_logs (user_id, route_id, discipline, date_climbed, photos) values ('${A}', 'unused_r1', 'trad', current_date, '[{"url":"${url("log")}"}]')`,
    route_photo: `insert into contributions (route_id, kind, contributor, value) values ('unused_r1', 'photo', '${A}', '{"url":"${url("route_photo")}"}')`,
    topo: `insert into topos (route_id, area_id, storage_path, created_by) select 'unused_r1', area_id, '${k("topo")}', '${A}' from routes where id = 'unused_r1'`,
    group_avatar: `insert into groups (id, name, created_by, avatar_url) values ('00000000-0000-4000-8000-0000000000e1', 'Unused G', '${B}', '${url("group_avatar")}')`,
    group_cover: `update groups set cover_url = '${url("group_cover")}' where id = '00000000-0000-4000-8000-0000000000e1'`,
    group_post: `insert into group_posts (group_id, author, body, photos) values ('00000000-0000-4000-8000-0000000000e1', '${A}', 'hi', '["${url("group_post")}"]')`,
    evidence: `insert into user_reports (reporter, reported_id, reported_name, reason, snapshot_media) values ('${B}', '${A}', 'A', 'other', '["${k("evidence")}"]')`,
  };
  await db.exec("begin; set local session_replication_role = replica");
  for (const [n, sql] of Object.entries(PLACES)) { try { await db.exec(sql); } catch (e) { fail(`could not put a photo in ${n}: ${e.message}`); break; } }
  await db.exec("commit").catch(() => {});
  const asked = [...Object.keys(PLACES).map(k), k("loose"), `${B}/theirs.jpg`, `${A}/odd%20name.jpg`];
  const ask = async (role, uid) => { const r = await as(role, uid, `select my_unused_photos(array[${asked.map((x) => `'${x}'`).join(",")}]) as k`); return r.error || r.rows.map((x) => x.k).join(" "); };
  if ((await ask("authenticated", A)) !== k("loose")) fail(`my_unused_photos should answer only the loose file, got: ${await ask("authenticated", A)}`);
  if (!/permission denied/.test(await ask("anon", null))) fail(`my_unused_photos answers a signed-out caller: ${await ask("anon", null)}`);
  await db.exec(`delete from user_reports where reported_name = 'A' and snapshot_media::text like '%evidence.jpg%'; delete from group_posts where group_id = '00000000-0000-4000-8000-0000000000e1'; delete from groups where id = '00000000-0000-4000-8000-0000000000e1'; delete from topos where route_id = 'unused_r1'; delete from contributions where route_id = 'unused_r1'; delete from climb_logs where route_id = 'unused_r1'; delete from routes where id = 'unused_r1'; update profiles set avatar = null, photos = '{}' where id = '${A}'`);
  if (failures === before) ok(`a photo file is called unused only when none of ${Object.keys(PLACES).length} places points at it, and only to its owner`);
}

// ── 12. "Download my data" reads every table that holds a climber's rows (2026-12-25) ────────────────
{
  const before = failures;
  const { EXPORT_TABLES, EXPORT_FUNCTIONS, EXPORT_LEFT_OUT } = await import(pathToFileURL(path.join(ROOT, "lib", "dataExportTables.js")).href);
  for (const [t, owner, sort, cols] of EXPORT_TABLES) {
    const r = await as("authenticated", A, `select ${cols || "*"} from "${t}" where ${owner.map((c) => `"${c}" = $1`).join(" or ")} order by ${sort.map((c) => `"${c}"`).join(", ")} limit 1`, [A]);
    if (r.error) fail(`the export cannot read ${t}: ${r.error}`);
  }
  for (const [, fn, arg] of EXPORT_FUNCTIONS) {
    const r = await as("authenticated", A, `select * from "${fn}"(${arg ? `"${arg}" => $1::uuid` : ""})`, arg ? [A] : []);
    if (r.error) fail(`the export cannot call ${fn}: ${r.error}`);
  }
  // A table holds a climber's rows when a column points at an account, or is one of the three that do so by name.
  const holds = (await db.query(`select distinct c.relname as t from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and k.contype = 'f' and k.confrelid in ('public.profiles'::regclass, 'auth.users'::regclass)
    union select table_name from information_schema.columns where table_schema = 'public' and column_name in ('user_id', 'contributor', 'climber_email')
      and table_name in (select relname from pg_class where relkind = 'r')`)).rows.map((x) => x.t);
  if (holds.length < 50) fail(`only ${holds.length} table(s) read as holding a climber's rows — the census broke`);
  const listed = new Set(EXPORT_TABLES.map((x) => x[0]));
  for (const t of holds) if (t !== "profiles" && !listed.has(t) && !EXPORT_LEFT_OUT[t]) fail(`${t} holds climbers' rows and "Download my data" does not read it — add it to EXPORT_TABLES, or to EXPORT_LEFT_OUT with the reason`);
  for (const t of Object.keys(EXPORT_LEFT_OUT)) if (listed.has(t) || !holds.includes(t)) fail(`EXPORT_LEFT_OUT.${t} is stale`);
  if (failures === before) ok(`"Download my data" reads ${listed.size} tables as the climber; ${Object.keys(EXPORT_LEFT_OUT).length} more are left out with a reason`);
}

if (failures) { console.error(`\ncheck:profile-privacy FAILED — ${failures} problem(s).`); process.exit(1); }
console.log("\ncheck:profile-privacy: every check passed.");
